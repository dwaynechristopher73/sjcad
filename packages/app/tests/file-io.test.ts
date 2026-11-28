import { describe, expect, it, vi } from 'vitest';
import {
  attachDocumentDropZone,
  attachLaunchQueueConsumer,
  createLocalFileIoController,
  SJCAD_DOCUMENT_FILTER,
  type FileSystemDirectoryHandleLike,
  type FileSystemFileHandleLike,
  type FileIoWindowLike,
  type OpenedDocumentFile,
} from '../src/persistence/file-io.js';

function createAbortError(message = 'The user aborted a request.'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

function createMockFileHandle(name: string, initialText = ''): {
  handle: FileSystemFileHandleLike;
  writes: Array<string | Uint8Array | ArrayBuffer>;
  closeSpy: ReturnType<typeof vi.fn>;
} {
  let storedText = initialText;
  const writes: Array<string | Uint8Array | ArrayBuffer> = [];
  const closeSpy = vi.fn().mockResolvedValue(undefined);

  const handle: FileSystemFileHandleLike = {
    name,
    async getFile() {
      return {
        name,
        async text() {
          return storedText;
        },
      };
    },
    async createWritable() {
      return {
        async write(data) {
          writes.push(data);
          if (typeof data === 'string') {
            storedText = data;
          }
        },
        close: closeSpy,
      };
    },
  };

  return { handle, writes, closeSpy };
}

describe('createLocalFileIoController', () => {
  it('opens a document via showOpenFilePicker, remembers handle for in-place Ctrl+S overwrite, and resets on clearActiveFileHandle', async () => {
    const initialJson = '{"schemaVersion":1,"name":"BeltBuckle"}';
    const updatedJson = '{"schemaVersion":1,"name":"BeltBuckle","v":2}';
    const saveAsJson = '{"schemaVersion":1,"name":"BeltBuckleCopy"}';
    const opened = createMockFileHandle('belt-buckle.sjcad.json', initialJson);
    const savedAs = createMockFileHandle('belt-buckle-copy.sjcad.json');

    const showOpenFilePicker = vi.fn().mockResolvedValue([opened.handle]);
    const showSaveFilePicker = vi.fn().mockResolvedValue(savedAs.handle);
    const blobDownload = vi.fn();

    const controller = createLocalFileIoController({
      win: { showOpenFilePicker, showSaveFilePicker },
      nav: { webdriver: false },
      blobDownload,
    });

    expect(controller.supportsFsaFilePickers).toBe(true);
    expect(controller.getActiveFileName()).toBeNull();

    const doc = await controller.openDocument();
    expect(doc).toEqual({
      name: 'belt-buckle.sjcad.json',
      text: initialJson,
      handle: opened.handle,
    });
    expect(controller.getActiveFileName()).toBe('belt-buckle.sjcad.json');
    expect(showOpenFilePicker).toHaveBeenCalledWith({
      multiple: false,
      types: [SJCAD_DOCUMENT_FILTER],
    });

    // In-place overwrite uses remembered handle without prompting save picker
    const inPlace = await controller.saveDocument('fallback.sjcad.json', updatedJson);
    expect(inPlace).toEqual({
      method: 'fsa-handle',
      filename: 'belt-buckle.sjcad.json',
    });
    expect(opened.writes).toEqual([updatedJson]);
    expect(opened.closeSpy).toHaveBeenCalledTimes(1);
    expect(showSaveFilePicker).not.toHaveBeenCalled();

    // Explicit Save As prompts save picker and updates active handle
    const saveAsResult = await controller.saveDocument('copy.sjcad.json', saveAsJson, true);
    expect(saveAsResult).toEqual({
      method: 'fsa-picker',
      filename: 'belt-buckle-copy.sjcad.json',
    });
    expect(savedAs.writes).toEqual([saveAsJson]);
    expect(controller.getActiveFileName()).toBe('belt-buckle-copy.sjcad.json');

    // Clearing active handle (New Document) clears active file name
    controller.clearActiveFileHandle();
    expect(controller.getActiveFileName()).toBeNull();
    expect(blobDownload).not.toHaveBeenCalled();
  });

  it('writes export artifacts directly into Shop Output Folder with byte-exact Uint8Array & string parity, and falls back to Blob when permission is denied', async () => {
    const fileWrites = new Map<string, Array<string | Uint8Array | ArrayBuffer>>();
    let permissionState: 'granted' | 'denied' | 'prompt' = 'granted';

    const dirHandle: FileSystemDirectoryHandleLike = {
      name: 'lightburn-exports',
      async queryPermission() {
        return permissionState;
      },
      async requestPermission() {
        return permissionState;
      },
      async getFileHandle(filename) {
        const mock = createMockFileHandle(filename);
        fileWrites.set(filename, mock.writes);
        return mock.handle;
      },
    };

    const blobCalls: Array<{ filename: string; payload: string | Uint8Array; mimeType: string }> = [];
    const controller = createLocalFileIoController({
      win: {
        showOpenFilePicker: vi.fn(),
        showSaveFilePicker: vi.fn(),
        showDirectoryPicker: vi.fn().mockResolvedValue(dirHandle),
      },
      nav: { webdriver: false },
      blobDownload: (filename, payload, mimeType) => {
        blobCalls.push({ filename, payload, mimeType });
      },
    });

    expect(controller.supportsFsaDirectoryPicker).toBe(true);
    const folderName = await controller.selectShopOutputFolder();
    expect(folderName).toBe('lightburn-exports');
    expect(controller.getShopOutputFolderName()).toBe('lightburn-exports');

    // 1. Byte-exact string export (e.g. deterministic STEP / SVG)
    const stepPayload = 'ISO-10303-21;\nHEADER;\nENDSEC;\nEND-ISO-10303-21;\n';
    const stepRes = await controller.writeExportArtifact(
      'part.step',
      stepPayload,
      'application/step;charset=utf-8',
    );
    expect(stepRes).toEqual({ method: 'fsa-directory', filename: 'part.step' });
    expect(fileWrites.get('part.step')).toEqual([stepPayload]);

    // 2. Byte-exact binary Uint8Array export (e.g. STL / 3MF)
    const binaryPayload = new Uint8Array([0x00, 0x50, 0x4b, 0x03, 0x04, 0x7f, 0x80, 0xfe, 0xff]);
    const binRes = await controller.writeExportArtifact(
      'buckle.3mf',
      binaryPayload,
      'model/3mf',
    );
    expect(binRes).toEqual({ method: 'fsa-directory', filename: 'buckle.3mf' });
    const writtenBin = fileWrites.get('buckle.3mf')?.[0];
    expect(writtenBin).toBeInstanceOf(Uint8Array);
    expect(Array.from(writtenBin as Uint8Array)).toEqual(Array.from(binaryPayload));

    // 3. Permission revoked/denied -> clean automatic fallback to Blob download with identical bytes
    permissionState = 'denied';
    const fallbackRes = await controller.writeExportArtifact(
      'belt.svg',
      '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="50mm"/>',
      'image/svg+xml;charset=utf-8',
    );
    expect(fallbackRes).toEqual({ method: 'blob-download', filename: 'belt.svg' });
    expect(blobCalls).toHaveLength(1);
    expect(blobCalls[0]).toEqual({
      filename: 'belt.svg',
      payload: '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="50mm"/>',
      mimeType: 'image/svg+xml;charset=utf-8',
    });
  });

  it('handles AbortError cleanly across open, save, directory pick, and filtered export without throwing', async () => {
    const controller = createLocalFileIoController({
      win: {
        showOpenFilePicker: vi.fn().mockRejectedValue(createAbortError()),
        showSaveFilePicker: vi.fn().mockRejectedValue(createAbortError()),
        showDirectoryPicker: vi.fn().mockRejectedValue(createAbortError()),
      },
      nav: { webdriver: false },
      blobDownload: vi.fn(),
    });

    await expect(controller.openDocument()).resolves.toBeNull();
    await expect(controller.selectShopOutputFolder()).resolves.toBeNull();
    await expect(controller.saveDocument('part.sjcad.json', '{}')).resolves.toEqual({
      method: 'cancelled',
      filename: 'part.sjcad.json',
    });
    await expect(
      controller.writeExportArtifact('part.dxf', '0\nEOF\n', 'application/dxf', {
        description: 'DXF Drawing',
        accept: { 'application/dxf': ['.dxf'] },
      }),
    ).resolves.toEqual({
      method: 'cancelled',
      filename: 'part.dxf',
    });
  });

  it('deterministically routes navigator.webdriver === true and non-FSA browsers to Blob download', async () => {
    const showOpenFilePicker = vi.fn();
    const showSaveFilePicker = vi.fn();
    const showDirectoryPicker = vi.fn();
    const blobCalls: Array<{ filename: string; payload: string | Uint8Array; mimeType: string }> = [];

    const webdriverController = createLocalFileIoController({
      win: { showOpenFilePicker, showSaveFilePicker, showDirectoryPicker },
      nav: { webdriver: true },
      blobDownload: (filename, payload, mimeType) => {
        blobCalls.push({ filename, payload, mimeType });
      },
    });

    expect(webdriverController.supportsFsaFilePickers).toBe(false);
    expect(webdriverController.supportsFsaDirectoryPicker).toBe(false);
    await expect(webdriverController.openDocument()).resolves.toBeNull();
    await expect(webdriverController.selectShopOutputFolder()).resolves.toBeNull();

    const saveRes = await webdriverController.saveDocument('doc.sjcad.json', '{"v":1}');
    expect(saveRes).toEqual({ method: 'blob-download', filename: 'doc.sjcad.json' });

    const binary = new Uint8Array([1, 2, 3, 254, 255]);
    const expRes = await webdriverController.writeExportArtifact(
      'mesh.stl',
      binary,
      'model/stl',
      { description: 'STL', accept: { 'model/stl': ['.stl'] } },
    );
    expect(expRes).toEqual({ method: 'blob-download', filename: 'mesh.stl' });
    expect(showOpenFilePicker).not.toHaveBeenCalled();
    expect(showSaveFilePicker).not.toHaveBeenCalled();
    expect(showDirectoryPicker).not.toHaveBeenCalled();
    expect(blobCalls).toHaveLength(2);
    expect(Array.from(blobCalls[1]!.payload as Uint8Array)).toEqual([1, 2, 3, 254, 255]);

    // Missing FSA APIs (Firefox / Safari)
    const nonFsaController = createLocalFileIoController({
      win: {},
      nav: { webdriver: false },
      blobDownload: (filename, payload, mimeType) => {
        blobCalls.push({ filename, payload, mimeType });
      },
    });
    expect(nonFsaController.supportsFsaFilePickers).toBe(false);
    expect(nonFsaController.supportsFsaDirectoryPicker).toBe(false);
    await expect(nonFsaController.saveDocument('part.sjcad.json', '{}')).resolves.toEqual({
      method: 'blob-download',
      filename: 'part.sjcad.json',
    });
  });
});

describe('attachDocumentDropZone & attachLaunchQueueConsumer', () => {
  it('accepts dropped .sjcad.json files, rejects non-JSON drops via onInvalidFile, and detaches on dispose', async () => {
    const target = new EventTarget();
    const received: OpenedDocumentFile[] = [];
    const invalid: Array<{ filename: string; reason: string }> = [];

    const dispose = attachDocumentDropZone(target, {
      onFile: (file) => {
        received.push(file);
      },
      onInvalidFile: (filename, reason) => {
        invalid.push({ filename, reason });
      },
    });

    // Valid drop
    const validDrop = new Event('drop', { cancelable: true });
    Object.defineProperty(validDrop, 'dataTransfer', {
      value: {
        files: [
          {
            name: 'watch-case.sjcad.json',
            text: async () => '{"schemaVersion":1,"name":"WatchCase"}',
          },
        ],
      },
    });
    target.dispatchEvent(validDrop);
    expect(validDrop.defaultPrevented).toBe(true);

    // Wait microtask queue for file.text() resolution
    await Promise.resolve();
    await Promise.resolve();
    expect(received).toEqual([
      {
        name: 'watch-case.sjcad.json',
        text: '{"schemaVersion":1,"name":"WatchCase"}',
        handle: null,
      },
    ]);

    // Non-JSON drop
    const badDrop = new Event('drop', { cancelable: true });
    Object.defineProperty(badDrop, 'dataTransfer', {
      value: {
        files: [{ name: 'notes.txt', text: async () => 'hello' }],
      },
    });
    target.dispatchEvent(badDrop);
    expect(invalid).toHaveLength(1);
    expect(invalid[0]!.filename).toBe('notes.txt');

    // Dispose detaches listeners cleanly
    dispose();
    const afterDispose = new Event('drop', { cancelable: true });
    Object.defineProperty(afterDispose, 'dataTransfer', {
      value: {
        files: [{ name: 'ignored.sjcad.json', text: async () => '{}' }],
      },
    });
    target.dispatchEvent(afterDispose);
    expect(afterDispose.defaultPrevented).toBe(false);
    expect(received).toHaveLength(1);
  });

  it('attaches launchQueue consumer when supported and returns false when absent', async () => {
    expect(attachLaunchQueueConsumer(() => {}, { win: {} })).toBe(false);

    let capturedConsumer:
      | ((params: { readonly files?: readonly FileSystemFileHandleLike[] }) => void)
      | null = null;
    const mockWin: FileIoWindowLike = {
      launchQueue: {
        setConsumer(cb) {
          capturedConsumer = cb;
        },
      },
    };

    const openedFiles: OpenedDocumentFile[] = [];
    const attached = attachLaunchQueueConsumer(
      (file) => {
        openedFiles.push(file);
      },
      { win: mockWin },
    );
    expect(attached).toBe(true);
    expect(capturedConsumer).not.toBeNull();

    const launched = createMockFileHandle('strap.sjcad.json', '{"schemaVersion":1}');
    capturedConsumer!({ files: [launched.handle] });

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(openedFiles).toEqual([
      {
        name: 'strap.sjcad.json',
        text: '{"schemaVersion":1}',
        handle: launched.handle,
      },
    ]);
  });
});
