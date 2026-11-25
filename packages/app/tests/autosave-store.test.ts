import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUTOSAVE_DB_NAME,
  AUTOSAVE_RECORD_KEY,
  AUTOSAVE_SHADOW_KEY,
  AUTOSAVE_STORE_NAME,
  createAutosaveStore,
} from '../src/persistence/autosave-store.js';

interface MockStorageOptions {
  readonly throwOnGet?: boolean;
  readonly throwOnSet?: boolean;
  readonly throwOnRemove?: boolean;
}

function createMockLocalStorage(opts: MockStorageOptions = {}) {
  const data = new Map<string, string>();
  const setItem = vi.fn((key: string, value: string) => {
    if (opts.throwOnSet) {
      throw new DOMException('QuotaExceededError', 'QuotaExceededError');
    }
    data.set(key, value);
  });
  const getItem = vi.fn((key: string): string | null => {
    if (opts.throwOnGet) {
      throw new Error('SecurityError');
    }
    return data.get(key) ?? null;
  });
  const removeItem = vi.fn((key: string) => {
    if (opts.throwOnRemove) {
      throw new Error('SecurityError');
    }
    data.delete(key);
  });

  return { data, storage: { getItem, setItem, removeItem }, getItem, setItem, removeItem };
}

interface FakeIdbOptions {
  readonly failOpenWith?: 'error' | 'blocked' | 'throw';
  readonly throwInUpgrade?: boolean;
  readonly alreadyHasStore?: boolean;
  readonly deferWrite?: boolean;
  readonly txFailure?: 'error' | 'abort' | 'throw';
  readonly readFailure?: 'error' | 'abort' | 'throw';
  readonly deleteFailure?: 'error' | 'abort' | 'throw';
}

interface FakeDbHandle {
  readonly factory: IDBFactory;
  readonly openSpy: ReturnType<typeof vi.fn>;
  readonly closeSpy: ReturnType<typeof vi.fn>;
  readonly createStoreSpy: ReturnType<typeof vi.fn>;
  readonly records: Map<string, unknown>;
  readonly flushDeferredWrites: () => void;
  readonly triggerVersionChange: () => void;
  readonly triggerClose: () => void;
}

function createFakeIndexedDb(initialOpts: FakeIdbOptions = {}): FakeDbHandle {
  const opts = { ...initialOpts };
  const records = new Map<string, unknown>();
  const stores = new Set<string>(opts.alreadyHasStore ? [AUTOSAVE_STORE_NAME] : []);
  const deferredWriteResolvers: (() => void)[] = [];
  const openDbs: {
    onversionchange: ((ev: Event) => void) | null;
    onclose: ((ev: Event) => void) | null;
  }[] = [];

  const closeSpy = vi.fn();
  const createStoreSpy = vi.fn((name: string) => {
    if (opts.throwInUpgrade) {
      throw new Error('Upgrade failed');
    }
    stores.add(name);
    return {};
  });

  const openSpy = vi.fn((name: string, version?: number) => {
    expect(name).toBe(AUTOSAVE_DB_NAME);
    expect(version).toBe(1);

    if (opts.failOpenWith === 'throw') {
      throw new Error('IDB open threw synchronously');
    }

    const db = {
      objectStoreNames: {
        contains: (storeName: string) => stores.has(storeName),
      },
      createObjectStore: createStoreSpy,
      close: closeSpy,
      onversionchange: null as ((ev: Event) => void) | null,
      onclose: null as ((ev: Event) => void) | null,
      transaction: (_storeName: string, mode: IDBTransactionMode) => {
        if (mode === 'readonly' && opts.readFailure === 'throw') {
          throw new Error('Read transaction threw');
        }
        if (mode === 'readwrite' && (opts.txFailure === 'throw' || opts.deleteFailure === 'throw')) {
          throw new Error('Write/delete transaction threw');
        }

        const tx = {
          oncomplete: null as ((ev: Event) => void) | null,
          onerror: null as ((ev: Event) => void) | null,
          onabort: null as ((ev: Event) => void) | null,
          objectStore: (storeName: string) => {
            expect(storeName).toBe(AUTOSAVE_STORE_NAME);
            return {
              put: (value: unknown, key: string) => {
                const finish = () => {
                  if (opts.txFailure === 'error') {
                    tx.onerror?.(new Event('error'));
                  } else if (opts.txFailure === 'abort') {
                    tx.onabort?.(new Event('abort'));
                  } else {
                    records.set(key, value);
                    tx.oncomplete?.(new Event('complete'));
                  }
                };
                if (opts.deferWrite) {
                  deferredWriteResolvers.push(finish);
                } else {
                  queueMicrotask(finish);
                }
              },
              get: (key: string) => {
                const req = {
                  result: undefined as unknown,
                  onsuccess: null as ((ev: Event) => void) | null,
                  onerror: null as ((ev: Event) => void) | null,
                };
                queueMicrotask(() => {
                  if (opts.readFailure === 'error') {
                    req.onerror?.(new Event('error'));
                  } else if (opts.readFailure === 'abort') {
                    tx.onabort?.(new Event('abort'));
                  } else {
                    req.result = records.get(key);
                    req.onsuccess?.(new Event('success'));
                  }
                });
                return req;
              },
              delete: (key: string) => {
                queueMicrotask(() => {
                  if (opts.deleteFailure === 'error') {
                    tx.onerror?.(new Event('error'));
                  } else if (opts.deleteFailure === 'abort') {
                    tx.onabort?.(new Event('abort'));
                  } else {
                    records.delete(key);
                    tx.oncomplete?.(new Event('complete'));
                  }
                });
              },
            };
          },
        };
        return tx;
      },
    };

    const request = {
      result: db,
      onupgradeneeded: null as ((ev: Event) => void) | null,
      onsuccess: null as ((ev: Event) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
      onblocked: null as ((ev: Event) => void) | null,
    };

    queueMicrotask(() => {
      if (opts.failOpenWith === 'error') {
        request.onerror?.(new Event('error'));
        return;
      }
      if (opts.failOpenWith === 'blocked') {
        request.onblocked?.(new Event('blocked'));
        return;
      }
      request.onupgradeneeded?.(new Event('upgradeneeded'));
      openDbs.push(db);
      request.onsuccess?.(new Event('success'));
    });

    return request;
  });

  return {
    factory: { open: openSpy } as unknown as IDBFactory,
    openSpy,
    closeSpy,
    createStoreSpy,
    records,
    flushDeferredWrites: () => {
      while (deferredWriteResolvers.length > 0) {
        deferredWriteResolvers.shift()!();
      }
    },
    triggerVersionChange: () => {
      const latest = openDbs[openDbs.length - 1];
      latest?.onversionchange?.(new Event('versionchange'));
    },
    triggerClose: () => {
      const latest = openDbs[openDbs.length - 1];
      latest?.onclose?.(new Event('close'));
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('autosave-store', () => {
  describe('synchronous shadow write & load precedence', () => {
    it('writes localStorage shadow synchronously before any microtask yield and persists to IndexedDB asynchronously', async () => {
      const ls = createMockLocalStorage();
      const idb = createFakeIndexedDb({ deferWrite: true });
      vi.stubGlobal('window', { localStorage: ls.storage });
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      const payload = JSON.stringify({ schemaVersion: 4, features: ['f1'] });

      const pendingSave = store.saveSyncAndAsync(payload);

      // Immediately visible synchronously before IndexedDB completes.
      expect(ls.data.get(AUTOSAVE_SHADOW_KEY)).toBe(payload);
      expect(idb.records.has(AUTOSAVE_RECORD_KEY)).toBe(false);

      // Allow openDatabase microtask to resolve and enqueue the deferred put, then flush it.
      await Promise.resolve();
      await Promise.resolve();
      idb.flushDeferredWrites();
      await pendingSave;

      expect(idb.records.get(AUTOSAVE_RECORD_KEY)).toBe(payload);
      expect(idb.createStoreSpy).toHaveBeenCalledWith(AUTOSAVE_STORE_NAME);
    });

    it('reads from localStorage shadow first without opening IndexedDB', async () => {
      const ls = createMockLocalStorage();
      ls.data.set(AUTOSAVE_SHADOW_KEY, '{"source":"shadow"}');
      const idb = createFakeIndexedDb();
      idb.records.set(AUTOSAVE_RECORD_KEY, '{"source":"idb"}');

      vi.stubGlobal('window', { localStorage: ls.storage });
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      const loaded = await store.load();

      expect(loaded).toBe('{"source":"shadow"}');
      expect(idb.openSpy).not.toHaveBeenCalled();
    });

    it('falls back to IndexedDB when localStorage shadow is absent or empty string', async () => {
      const ls = createMockLocalStorage();
      const idb = createFakeIndexedDb();
      idb.records.set(AUTOSAVE_RECORD_KEY, '{"source":"idb-durable"}');

      vi.stubGlobal('window', { localStorage: ls.storage });
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      expect(await store.load()).toBe('{"source":"idb-durable"}');

      // Empty string in shadow is treated as empty/absent and falls back to IDB.
      ls.data.set(AUTOSAVE_SHADOW_KEY, '');
      expect(await store.load()).toBe('{"source":"idb-durable"}');
    });

    it('returns null when both shadow and IndexedDB are empty or IDB holds empty/non-string data', async () => {
      const ls = createMockLocalStorage();
      const idb = createFakeIndexedDb();
      vi.stubGlobal('window', { localStorage: ls.storage });
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      expect(await store.load()).toBeNull();

      idb.records.set(AUTOSAVE_RECORD_KEY, '');
      expect(await store.load()).toBeNull();

      idb.records.set(AUTOSAVE_RECORD_KEY, { notAString: true });
      expect(await store.load()).toBeNull();
    });

    it('clear() removes both localStorage shadow and IndexedDB record', async () => {
      const ls = createMockLocalStorage();
      const idb = createFakeIndexedDb();
      vi.stubGlobal('window', { localStorage: ls.storage });
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      await store.saveSyncAndAsync('{"v":1}');
      expect(ls.data.get(AUTOSAVE_SHADOW_KEY)).toBe('{"v":1}');
      expect(idb.records.get(AUTOSAVE_RECORD_KEY)).toBe('{"v":1}');

      await store.clear();
      expect(ls.data.has(AUTOSAVE_SHADOW_KEY)).toBe(false);
      expect(idb.records.has(AUTOSAVE_RECORD_KEY)).toBe(false);
      expect(await store.load()).toBeNull();
    });
  });

  describe('localStorage quota exhaustion & security error resilience', () => {
    it('evicts stale localStorage shadow on QuotaExceededError without throwing so IndexedDB takes precedence', async () => {
      const ls = createMockLocalStorage({ throwOnSet: true });
      ls.data.set(AUTOSAVE_SHADOW_KEY, '{"stale":true}');
      const idb = createFakeIndexedDb();

      vi.stubGlobal('window', { localStorage: ls.storage });
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      await expect(store.saveSyncAndAsync('{"fresh":true}')).resolves.toBeUndefined();

      expect(ls.removeItem).toHaveBeenCalledWith(AUTOSAVE_SHADOW_KEY);
      expect(ls.data.has(AUTOSAVE_SHADOW_KEY)).toBe(false);
      expect(idb.records.get(AUTOSAVE_RECORD_KEY)).toBe('{"fresh":true}');
      expect(await store.load()).toBe('{"fresh":true}');
    });

    it('survives when both localStorage.setItem and fallback removeItem throw', async () => {
      const ls = createMockLocalStorage({ throwOnSet: true, throwOnRemove: true });
      const idb = createFakeIndexedDb();
      vi.stubGlobal('window', { localStorage: ls.storage });
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      await expect(store.saveSyncAndAsync('{"ok":1}')).resolves.toBeUndefined();
      expect(idb.records.get(AUTOSAVE_RECORD_KEY)).toBe('{"ok":1}');

      await expect(store.clear()).resolves.toBeUndefined();
      expect(idb.records.has(AUTOSAVE_RECORD_KEY)).toBe(false);
    });

    it('falls back cleanly to IndexedDB when localStorage.getItem throws', async () => {
      const ls = createMockLocalStorage({ throwOnGet: true });
      const idb = createFakeIndexedDb();
      idb.records.set(AUTOSAVE_RECORD_KEY, '{"from":"idb"}');

      vi.stubGlobal('window', { localStorage: ls.storage });
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      expect(await store.load()).toBe('{"from":"idb"}');
    });
  });

  describe('IndexedDB lifecycle, caching & error resilience', () => {
    it('caches dbPromise across operations and skips createObjectStore when store already exists', async () => {
      const idb = createFakeIndexedDb({ alreadyHasStore: true });
      vi.stubGlobal('window', {});
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      await store.saveSyncAndAsync('{"a":1}');
      expect(await store.load()).toBe('{"a":1}');
      await store.clear();

      expect(idb.openSpy).toHaveBeenCalledTimes(1);
      expect(idb.createStoreSpy).not.toHaveBeenCalled();
    });

    it('reopens database after db.onversionchange or db.onclose clears cached promise', async () => {
      const idb = createFakeIndexedDb();
      vi.stubGlobal('window', {});
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      await store.saveSyncAndAsync('{"step":1}');
      expect(idb.openSpy).toHaveBeenCalledTimes(1);

      idb.triggerVersionChange();
      expect(idb.closeSpy).toHaveBeenCalledTimes(1);

      await store.saveSyncAndAsync('{"step":2}');
      expect(idb.openSpy).toHaveBeenCalledTimes(2);

      idb.triggerClose();
      expect(await store.load()).toBe('{"step":2}');
      expect(idb.openSpy).toHaveBeenCalledTimes(3);
    });

    it('handles onupgradeneeded errors without rejecting', async () => {
      const idb = createFakeIndexedDb({ throwInUpgrade: true });
      vi.stubGlobal('window', {});
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      await expect(store.saveSyncAndAsync('{"u":1}')).resolves.toBeUndefined();
      expect(idb.records.get(AUTOSAVE_RECORD_KEY)).toBe('{"u":1}');
    });

    it('handles IDB open onerror and onblocked gracefully and retries open() on subsequent calls', async () => {
      for (const mode of ['error', 'blocked'] as const) {
        const idb = createFakeIndexedDb({ failOpenWith: mode });
        vi.stubGlobal('window', {});
        vi.stubGlobal('indexedDB', idb.factory);

        const store = createAutosaveStore();
        await expect(store.saveSyncAndAsync('{"x":1}')).resolves.toBeUndefined();
        await expect(store.load()).resolves.toBeNull();
        await expect(store.clear()).resolves.toBeUndefined();
        // dbPromise is reset to null on async onerror/onblocked, so each call retries open().
        expect(idb.openSpy).toHaveBeenCalledTimes(3);
      }
    });

    it('handles synchronous IDBFactory.open throw without poisoning dbPromise and recovers on retry', async () => {
      const idb = createFakeIndexedDb({ failOpenWith: 'throw' });
      vi.stubGlobal('window', {});
      vi.stubGlobal('indexedDB', idb.factory);

      const store = createAutosaveStore();
      await expect(store.saveSyncAndAsync('{"x":1}')).resolves.toBeUndefined();
      await expect(store.load()).resolves.toBeNull();
      await expect(store.clear()).resolves.toBeUndefined();

      // Synchronous throws from factory.open() must not poison dbPromise, so every call retries open().
      expect(idb.openSpy).toHaveBeenCalledTimes(3);

      // Recovery: once factory.open() stops throwing, subsequent calls persist and load via IDB cleanly.
      const workingIdb = createFakeIndexedDb();
      let calls = 0;
      const flakyFactory: IDBFactory = {
        ...workingIdb.factory,
        open: (name: string, version?: number) => {
          calls += 1;
          if (calls === 1) {
            throw new Error('Transient sync IDB open error');
          }
          return workingIdb.factory.open(name, version);
        },
      };
      vi.stubGlobal('indexedDB', flakyFactory);

      const flakyStore = createAutosaveStore();
      await expect(flakyStore.saveSyncAndAsync('{"attempt":1}')).resolves.toBeUndefined();
      expect(workingIdb.records.has(AUTOSAVE_RECORD_KEY)).toBe(false);
      await expect(flakyStore.saveSyncAndAsync('{"attempt":2}')).resolves.toBeUndefined();
      expect(workingIdb.records.get(AUTOSAVE_RECORD_KEY)).toBe('{"attempt":2}');
      await expect(flakyStore.load()).resolves.toBe('{"attempt":2}');
      expect(calls).toBe(2);
    });

    it('handles write, read, and delete transaction onerror, onabort, and synchronous throws without rejecting', async () => {
      for (const failure of ['error', 'abort', 'throw'] as const) {
        const idbWrite = createFakeIndexedDb({ txFailure: failure });
        vi.stubGlobal('window', {});
        vi.stubGlobal('indexedDB', idbWrite.factory);
        const storeWrite = createAutosaveStore();
        await expect(storeWrite.saveSyncAndAsync('{"w":1}')).resolves.toBeUndefined();

        const idbRead = createFakeIndexedDb({ readFailure: failure });
        idbRead.records.set(AUTOSAVE_RECORD_KEY, '{"r":1}');
        vi.stubGlobal('indexedDB', idbRead.factory);
        const storeRead = createAutosaveStore();
        await expect(storeRead.load()).resolves.toBeNull();

        const idbDel = createFakeIndexedDb({ deleteFailure: failure });
        idbDel.records.set(AUTOSAVE_RECORD_KEY, '{"d":1}');
        vi.stubGlobal('indexedDB', idbDel.factory);
        const storeDel = createAutosaveStore();
        await expect(storeDel.clear()).resolves.toBeUndefined();
      }
    });
  });

  describe('missing-storage environments', () => {
    it('operates safely in pure Node when window and indexedDB are undefined', async () => {
      vi.stubGlobal('window', undefined);
      vi.stubGlobal('indexedDB', undefined);

      const store = createAutosaveStore();
      await expect(store.saveSyncAndAsync('{"node":true}')).resolves.toBeUndefined();
      await expect(store.load()).resolves.toBeNull();
      await expect(store.clear()).resolves.toBeUndefined();
    });

    it('operates safely when window lacks localStorage and indexedDB getter throws', async () => {
      vi.stubGlobal('window', {});
      const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
      Object.defineProperty(globalThis, 'indexedDB', {
        configurable: true,
        get() {
          throw new Error('Blocked by sandboxed iframe');
        },
      });

      try {
        const store = createAutosaveStore();
        await expect(store.saveSyncAndAsync('{"sandbox":true}')).resolves.toBeUndefined();
        await expect(store.load()).resolves.toBeNull();
        await expect(store.clear()).resolves.toBeUndefined();
      } finally {
        if (originalDescriptor !== undefined) {
          Object.defineProperty(globalThis, 'indexedDB', originalDescriptor);
        } else {
          delete (globalThis as Record<string, unknown>)['indexedDB'];
        }
      }
    });
  });
});
