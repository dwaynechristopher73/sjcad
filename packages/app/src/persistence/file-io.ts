export interface FileTypeFilter {
  readonly description: string;
  readonly accept: Readonly<Record<string, readonly string[]>>;
}

export interface FileSystemWritableLike {
  write(data: string | Uint8Array | ArrayBuffer): Promise<void>;
  close(): Promise<void>;
}

export interface FileSystemFileHandleLike {
  readonly name: string;
  getFile(): Promise<{ readonly name: string; text(): Promise<string> }>;
  createWritable(): Promise<FileSystemWritableLike>;
}

export interface FileSystemDirectoryHandleLike {
  readonly name: string;
  getFileHandle(
    name: string,
    options?: { readonly create?: boolean },
  ): Promise<FileSystemFileHandleLike>;
  queryPermission?(descriptor?: {
    readonly mode?: 'read' | 'readwrite';
  }): Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?(descriptor?: {
    readonly mode?: 'read' | 'readwrite';
  }): Promise<'granted' | 'denied' | 'prompt'>;
}

export interface LaunchQueueLike {
  setConsumer(
    consumer: (params: { readonly files?: readonly FileSystemFileHandleLike[] }) => void,
  ): void;
}

export interface FileIoWindowLike {
  showOpenFilePicker?(options?: {
    readonly multiple?: boolean;
    readonly types?: readonly FileTypeFilter[];
  }): Promise<readonly FileSystemFileHandleLike[]>;
  showSaveFilePicker?(options?: {
    readonly suggestedName?: string;
    readonly types?: readonly FileTypeFilter[];
  }): Promise<FileSystemFileHandleLike>;
  showDirectoryPicker?(options?: {
    readonly mode?: 'read' | 'readwrite';
  }): Promise<FileSystemDirectoryHandleLike>;
  readonly launchQueue?: LaunchQueueLike;
}

export interface FileIoDeps {
  readonly win?: FileIoWindowLike | null;
  readonly nav?: { readonly webdriver?: boolean } | null;
  readonly blobDownload?: (
    filename: string,
    payload: string | Uint8Array,
    mimeType: string,
  ) => void;
}

export interface OpenedDocumentFile {
  readonly name: string;
  readonly text: string;
  /** Remembered Chromium FileSystemFileHandle enabling in-place Ctrl+S overwrite; null on fallback browsers. */
  readonly handle: FileSystemFileHandleLike | null;
}

export interface FileIoResult {
  readonly method: 'fsa-handle' | 'fsa-directory' | 'fsa-picker' | 'blob-download' | 'cancelled';
  readonly filename: string;
}

export interface LocalFileIoController {
  readonly supportsFsaFilePickers: boolean;
  readonly supportsFsaDirectoryPicker: boolean;
  getActiveFileName(): string | null;
  getShopOutputFolderName(): string | null;
  setActiveFileHandle(handle: FileSystemFileHandleLike | null): void;
  clearActiveFileHandle(): void;
  openDocument(): Promise<OpenedDocumentFile | null>;
  saveDocument(suggestedName: string, jsonText: string, saveAs?: boolean): Promise<FileIoResult>;
  selectShopOutputFolder(): Promise<string | null>;
  writeExportArtifact(
    filename: string,
    payload: string | Uint8Array,
    mimeType: string,
    filter?: FileTypeFilter,
  ): Promise<FileIoResult>;
}

export interface DocumentDropHandlers {
  readonly onFile: (file: OpenedDocumentFile) => void | Promise<void>;
  readonly onInvalidFile?: (filename: string, reason: string) => void;
}

export const SJCAD_DOCUMENT_FILTER: FileTypeFilter = {
  description: 'SJ Cad Document',
  accept: { 'application/json': ['.sjcad.json', '.json'] },
};

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { readonly name?: unknown }).name === 'AbortError'
  );
}

function defaultBlobDownload(
  filename: string,
  payload: string | Uint8Array,
  mimeType: string,
): void {
  const part =
    typeof payload === 'string'
      ? payload
      : payload.slice().buffer;
  const blob = new Blob([part], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function writeToHandle(
  handle: FileSystemFileHandleLike,
  payload: string | Uint8Array,
): Promise<void> {
  const writable = await handle.createWritable();
  try {
    await writable.write(payload);
  } finally {
    await writable.close();
  }
}

async function ensureReadWritePermission(
  handle: FileSystemDirectoryHandleLike,
): Promise<boolean> {
  const opts = { mode: 'readwrite' as const };
  if (typeof handle.queryPermission === 'function') {
    const state = await handle.queryPermission(opts);
    if (state === 'granted') return true;
    if (state === 'denied') return false;
  }
  if (typeof handle.requestPermission === 'function') {
    return (await handle.requestPermission(opts)) === 'granted';
  }
  return true;
}

function resolveDefaultWindow(): FileIoWindowLike | null {
  return typeof window === 'undefined' ? null : (window as unknown as FileIoWindowLike);
}

function resolveDefaultNavigator(): { readonly webdriver?: boolean } | null {
  return typeof navigator === 'undefined' ? null : navigator;
}

export function createLocalFileIoController(deps: FileIoDeps = {}): LocalFileIoController {
  const win = deps.win === undefined ? resolveDefaultWindow() : deps.win;
  const nav = deps.nav === undefined ? resolveDefaultNavigator() : deps.nav;
  const blobDownload = deps.blobDownload ?? defaultBlobDownload;
  const isWebdriver = nav?.webdriver === true;

  const supportsFsaFilePickers =
    !isWebdriver &&
    typeof win?.showOpenFilePicker === 'function' &&
    typeof win?.showSaveFilePicker === 'function';
  const supportsFsaDirectoryPicker =
    !isWebdriver && typeof win?.showDirectoryPicker === 'function';

  let activeFileHandle: FileSystemFileHandleLike | null = null;
  let shopDirHandle: FileSystemDirectoryHandleLike | null = null;

  return {
    supportsFsaFilePickers,
    supportsFsaDirectoryPicker,
    getActiveFileName: () => activeFileHandle?.name ?? null,
    getShopOutputFolderName: () => shopDirHandle?.name ?? null,
    setActiveFileHandle(handle) {
      activeFileHandle = handle;
    },
    clearActiveFileHandle() {
      activeFileHandle = null;
    },

    async openDocument(): Promise<OpenedDocumentFile | null> {
      if (!supportsFsaFilePickers || typeof win?.showOpenFilePicker !== 'function') {
        return null;
      }
      try {
        const handles = await win.showOpenFilePicker({
          multiple: false,
          types: [SJCAD_DOCUMENT_FILTER],
        });
        const handle = handles[0];
        if (handle === undefined) return null;
        const file = await handle.getFile();
        const text = await file.text();
        activeFileHandle = handle;
        return { name: file.name, text, handle };
      } catch (error: unknown) {
        if (isAbortError(error)) return null;
        throw error;
      }
    },

    async saveDocument(
      suggestedName: string,
      jsonText: string,
      saveAs = false,
    ): Promise<FileIoResult> {
      const mimeType = 'application/json;charset=utf-8';
      if (!saveAs && !isWebdriver && activeFileHandle !== null) {
        try {
          await writeToHandle(activeFileHandle, jsonText);
          return { method: 'fsa-handle', filename: activeFileHandle.name || suggestedName };
        } catch (error: unknown) {
          if (isAbortError(error)) return { method: 'cancelled', filename: suggestedName };
          blobDownload(suggestedName, jsonText, mimeType);
          return { method: 'blob-download', filename: suggestedName };
        }
      }

      if (supportsFsaFilePickers && typeof win?.showSaveFilePicker === 'function') {
        try {
          const handle = await win.showSaveFilePicker({
            suggestedName,
            types: [SJCAD_DOCUMENT_FILTER],
          });
          await writeToHandle(handle, jsonText);
          activeFileHandle = handle;
          return { method: 'fsa-picker', filename: handle.name || suggestedName };
        } catch (error: unknown) {
          if (isAbortError(error)) return { method: 'cancelled', filename: suggestedName };
          throw error;
        }
      }

      blobDownload(suggestedName, jsonText, mimeType);
      return { method: 'blob-download', filename: suggestedName };
    },

    async selectShopOutputFolder(): Promise<string | null> {
      if (!supportsFsaDirectoryPicker || typeof win?.showDirectoryPicker !== 'function') {
        return null;
      }
      try {
        const dir = await win.showDirectoryPicker({ mode: 'readwrite' });
        if (!(await ensureReadWritePermission(dir))) {
          return null;
        }
        shopDirHandle = dir;
        return dir.name;
      } catch (error: unknown) {
        if (isAbortError(error)) return null;
        throw error;
      }
    },

    async writeExportArtifact(
      filename: string,
      payload: string | Uint8Array,
      mimeType: string,
      filter?: FileTypeFilter,
    ): Promise<FileIoResult> {
      if (!isWebdriver && shopDirHandle !== null) {
        try {
          if (await ensureReadWritePermission(shopDirHandle)) {
            const fileHandle = await shopDirHandle.getFileHandle(filename, { create: true });
            await writeToHandle(fileHandle, payload);
            return { method: 'fsa-directory', filename };
          }
        } catch (error: unknown) {
          if (isAbortError(error)) return { method: 'cancelled', filename };
        }
        blobDownload(filename, payload, mimeType);
        return { method: 'blob-download', filename };
      }

      if (
        filter !== undefined &&
        supportsFsaFilePickers &&
        typeof win?.showSaveFilePicker === 'function'
      ) {
        try {
          const handle = await win.showSaveFilePicker({
            suggestedName: filename,
            types: [filter],
          });
          await writeToHandle(handle, payload);
          return { method: 'fsa-picker', filename: handle.name || filename };
        } catch (error: unknown) {
          if (isAbortError(error)) return { method: 'cancelled', filename };
          throw error;
        }
      }

      blobDownload(filename, payload, mimeType);
      return { method: 'blob-download', filename };
    },
  };
}

export function attachDocumentDropZone(
  target: EventTarget,
  handlers: DocumentDropHandlers,
): () => void {
  const onDragOver = (event: Event): void => {
    event.preventDefault();
    const dt = (event as { readonly dataTransfer?: { dropEffect?: string } | null }).dataTransfer;
    if (dt != null) dt.dropEffect = 'copy';
  };

  const onDrop = (event: Event): void => {
    event.preventDefault();
    const dt = (
      event as {
        readonly dataTransfer?: {
          readonly files?: ArrayLike<{ readonly name: string; text(): Promise<string> }>;
        } | null;
      }
    ).dataTransfer;
    const file = dt?.files?.[0];
    if (file === undefined) return;
    if (!/\.json$/i.test(file.name)) {
      handlers.onInvalidFile?.(
        file.name,
        `Unsupported file "${file.name}". Drop a .sjcad.json document to open it.`,
      );
      return;
    }
    void file
      .text()
      .then((text) => handlers.onFile({ name: file.name, text, handle: null }))
      .catch((error: unknown) => {
        const msg = error instanceof Error ? error.message : String(error);
        handlers.onInvalidFile?.(file.name, `Could not read "${file.name}": ${msg}`);
      });
  };

  target.addEventListener('dragover', onDragOver);
  target.addEventListener('drop', onDrop);
  return () => {
    target.removeEventListener('dragover', onDragOver);
    target.removeEventListener('drop', onDrop);
  };
}

export function attachLaunchQueueConsumer(
  onFile: (file: OpenedDocumentFile) => void | Promise<void>,
  deps?: { readonly win?: FileIoWindowLike | null },
): boolean {
  const win = deps?.win === undefined ? resolveDefaultWindow() : deps.win;
  const queue = win?.launchQueue;
  if (typeof queue?.setConsumer !== 'function') {
    return false;
  }
  queue.setConsumer((params) => {
    const handle = params.files?.[0];
    if (handle === undefined) return;
    void handle
      .getFile()
      .then(async (file) => {
        const text = await file.text();
        await onFile({ name: file.name, text, handle });
      })
      .catch(() => {
        // Ignore launch queue read failures without crashing boot
      });
  });
  return true;
}
