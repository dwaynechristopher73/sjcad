/** Single file entry to embed into a deterministic stored ZIP archive. */
export interface ZipEntryInput {
  readonly path: string;
  readonly data: Uint8Array | string;
}

/** Extracted entry from a stored ZIP archive. */
export interface ZipEntryOutput {
  readonly path: string;
  readonly data: Uint8Array;
  readonly crc32: number;
}

// Fixed DOS date/time (1980-01-01 00:00:00) for 100% byte-deterministic ZIP archives (ADR 011 K-08).
const FIXED_DOS_TIME = 0x0000;
const FIXED_DOS_DATE = 0x0021; // Year 1980 (0), Month 1, Day 1

const LOCAL_FILE_HEADER_SIG = 0x04034b50;
const CENTRAL_DIR_HEADER_SIG = 0x02014b50;
const END_OF_CENTRAL_DIR_SIG = 0x06054b50;

let crcTableCache: Uint32Array | null = null;

function getCrc32Table(): Uint32Array {
  if (crcTableCache !== null) {
    return crcTableCache;
  }
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  crcTableCache = table;
  return table;
}

/** Compute standard IEEE 802.3 CRC-32 checksum over a byte buffer. */
export function computeCrc32(bytes: Uint8Array): number {
  const table = getCrc32Table();
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = table[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Pure-TS UTF-8 encoder (zero DOM/Node TextEncoder dependency for strict ES2023 headless packages). */
export function encodeUtf8(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    let codePoint = text.charCodeAt(i);
    if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < text.length) {
      const low = text.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (low - 0xdc00);
        i += 1;
      }
    }
    if (codePoint <= 0x7f) {
      out.push(codePoint);
    } else if (codePoint <= 0x7ff) {
      out.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint <= 0xffff) {
      out.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      out.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }
  return new Uint8Array(out);
}

/** Pure-TS UTF-8 decoder (zero DOM/Node TextDecoder dependency). */
export function decodeUtf8(bytes: Uint8Array): string {
  const chunks: string[] = [];
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i]!;
    if (b0 <= 0x7f) {
      chunks.push(String.fromCharCode(b0));
      i += 1;
    } else if ((b0 & 0xe0) === 0xc0 && i + 1 < bytes.length) {
      const b1 = bytes[i + 1]!;
      const cp = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
      chunks.push(String.fromCharCode(cp));
      i += 2;
    } else if ((b0 & 0xf0) === 0xe0 && i + 2 < bytes.length) {
      const b1 = bytes[i + 1]!;
      const b2 = bytes[i + 2]!;
      const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
      chunks.push(String.fromCharCode(cp));
      i += 3;
    } else if ((b0 & 0xf8) === 0xf0 && i + 3 < bytes.length) {
      const b1 = bytes[i + 1]!;
      const b2 = bytes[i + 2]!;
      const b3 = bytes[i + 3]!;
      const cp =
        (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) - 0x10000;
      chunks.push(String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)));
      i += 4;
    } else {
      chunks.push('\uFFFD');
      i += 1;
    }
  }
  return chunks.join('');
}

/**
 * Create a byte-deterministic, spec-compliant stored (method 0) ZIP archive with IEEE CRC-32
 * checksums and fixed DOS timestamp (1980-01-01 00:00:00).
 */
export function createDeterministicZip(entries: readonly ZipEntryInput[]): Uint8Array {
  const prepared = entries.map((entry) => {
    const normalizedPath = entry.path.replaceAll('\\', '/').replace(/^\/+/, '');
    if (normalizedPath.length === 0) {
      throw new RangeError('ZIP entry path must be non-empty');
    }
    const nameBytes = encodeUtf8(normalizedPath);
    const dataBytes = typeof entry.data === 'string' ? encodeUtf8(entry.data) : entry.data;
    const crc = computeCrc32(dataBytes);
    return { nameBytes, dataBytes, crc, localHeaderOffset: 0 };
  });

  let localTotalSize = 0;
  let centralDirSize = 0;
  for (const item of prepared) {
    item.localHeaderOffset = localTotalSize;
    localTotalSize += 30 + item.nameBytes.length + item.dataBytes.length;
    centralDirSize += 46 + item.nameBytes.length;
  }

  const totalSize = localTotalSize + centralDirSize + 22;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);

  // 1. Local file headers + stored payloads
  let offset = 0;
  for (const item of prepared) {
    view.setUint32(offset, LOCAL_FILE_HEADER_SIG, true);
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, 0x0800, true); // UTF-8 filename flag
    view.setUint16(offset + 8, 0, true); // Compression method 0 (stored)
    view.setUint16(offset + 10, FIXED_DOS_TIME, true);
    view.setUint16(offset + 12, FIXED_DOS_DATE, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.dataBytes.length, true);
    view.setUint32(offset + 22, item.dataBytes.length, true);
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true); // Extra field length
    output.set(item.nameBytes, offset + 30);
    output.set(item.dataBytes, offset + 30 + item.nameBytes.length);
    offset += 30 + item.nameBytes.length + item.dataBytes.length;
  }

  // 2. Central directory records
  const centralDirOffset = offset;
  for (const item of prepared) {
    view.setUint32(offset, CENTRAL_DIR_HEADER_SIG, true);
    view.setUint16(offset + 4, 20, true); // Version made by
    view.setUint16(offset + 6, 20, true); // Version needed
    view.setUint16(offset + 8, 0x0800, true); // UTF-8 filename flag
    view.setUint16(offset + 10, 0, true); // Compression method 0 (stored)
    view.setUint16(offset + 12, FIXED_DOS_TIME, true);
    view.setUint16(offset + 14, FIXED_DOS_DATE, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.dataBytes.length, true);
    view.setUint32(offset + 24, item.dataBytes.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true); // Extra field length
    view.setUint16(offset + 32, 0, true); // File comment length
    view.setUint16(offset + 34, 0, true); // Disk number start
    view.setUint16(offset + 36, 0, true); // Internal file attributes
    view.setUint32(offset + 38, 0, true); // External file attributes
    view.setUint32(offset + 42, item.localHeaderOffset, true);
    output.set(item.nameBytes, offset + 46);
    offset += 46 + item.nameBytes.length;
  }

  // 3. End of central directory record
  view.setUint32(offset, END_OF_CENTRAL_DIR_SIG, true);
  view.setUint16(offset + 4, 0, true); // Number of this disk
  view.setUint16(offset + 6, 0, true); // Disk with central dir
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralDirSize, true);
  view.setUint32(offset + 16, centralDirOffset, true);
  view.setUint16(offset + 20, 0, true); // Archive comment length

  return output;
}

/** Read and verify CRC-32 checksums of all entries in a stored ZIP archive. */
export function readStoredZip(archive: Uint8Array): readonly ZipEntryOutput[] {
  if (archive.byteLength < 22) {
    throw new Error('Invalid ZIP archive: shorter than 22 bytes');
  }
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);

  let eocdOffset = -1;
  for (let i = archive.byteLength - 22; i >= Math.max(0, archive.byteLength - 65557); i -= 1) {
    if (view.getUint32(i, true) === END_OF_CENTRAL_DIR_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP archive: missing End of Central Directory record');
  }

  const entryCount = view.getUint16(eocdOffset + 10, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  const entries: ZipEntryOutput[] = [];

  let cdPos = centralDirOffset;
  for (let i = 0; i < entryCount; i += 1) {
    if (view.getUint32(cdPos, true) !== CENTRAL_DIR_HEADER_SIG) {
      throw new Error(`Invalid ZIP central directory signature at offset ${String(cdPos)}`);
    }
    const method = view.getUint16(cdPos + 10, true);
    if (method !== 0) {
      throw new Error(`Unsupported ZIP compression method ${String(method)} (expected stored=0)`);
    }
    const expectedCrc = view.getUint32(cdPos + 16, true);
    const size = view.getUint32(cdPos + 24, true);
    const nameLen = view.getUint16(cdPos + 28, true);
    const extraLen = view.getUint16(cdPos + 30, true);
    const commentLen = view.getUint16(cdPos + 32, true);
    const localOffset = view.getUint32(cdPos + 42, true);

    const path = decodeUtf8(archive.subarray(cdPos + 46, cdPos + 46 + nameLen));

    if (view.getUint32(localOffset, true) !== LOCAL_FILE_HEADER_SIG) {
      throw new Error(`Invalid ZIP local file header signature for "${path}"`);
    }
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const data = archive.slice(dataStart, dataStart + size);
    const actualCrc = computeCrc32(data);
    if (actualCrc !== expectedCrc) {
      throw new Error(
        `CRC-32 mismatch for ZIP entry "${path}": expected 0x${expectedCrc.toString(16)}, got 0x${actualCrc.toString(16)}`,
      );
    }

    entries.push({ path, data, crc32: actualCrc });
    cdPos += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}
