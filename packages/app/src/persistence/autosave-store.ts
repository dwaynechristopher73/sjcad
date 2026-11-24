/**
 * Crash-safe local autosave persistence backed by a synchronous `localStorage` shadow
 * plus asynchronous IndexedDB durable storage.
 *
 * The synchronous `localStorage` shadow guarantees zero data loss across abrupt tab
 * kills (`page.close()`) even if an in-flight IndexedDB transaction aborts mid-commit.
 * If `localStorage` hits quota or is unavailable, the stale shadow key is removed so
 * IndexedDB takes precedence cleanly without throwing.
 */

export const AUTOSAVE_DB_NAME = 'sjcad-autosave-v1';
export const AUTOSAVE_STORE_NAME = 'documents';
export const AUTOSAVE_RECORD_KEY = 'active';
export const AUTOSAVE_SHADOW_KEY = 'sjcad:autosave:v1:active';

export interface AutosaveStore {
  /**
   * Synchronously writes the `localStorage` shadow key before initiating the
   * asynchronous IndexedDB commit. Never throws on quota/security/storage errors.
   */
  saveSyncAndAsync(json: string): Promise<void>;
  /**
   * Reads the latest persisted document JSON from the synchronous `localStorage`
   * shadow first, falling back to IndexedDB if the shadow is absent or empty.
   */
  load(): Promise<string | null>;
  /** Clears both the `localStorage` shadow key and the IndexedDB `'active'` record. */
  clear(): Promise<void>;
}

function safeReadShadow(): string | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return null;
    }
    const raw = window.localStorage.getItem(AUTOSAVE_SHADOW_KEY);
    return typeof raw === 'string' && raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

function safeWriteShadow(json: string): boolean {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return false;
    }
    window.localStorage.setItem(AUTOSAVE_SHADOW_KEY, json);
    return true;
  } catch {
    try {
      window.localStorage.removeItem(AUTOSAVE_SHADOW_KEY);
    } catch {
      // Ignore secondary cleanup failure when storage is blocked.
    }
    return false;
  }
}

function safeRemoveShadow(): void {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) {
      return;
    }
    window.localStorage.removeItem(AUTOSAVE_SHADOW_KEY);
  } catch {
    // Ignore storage security errors.
  }
}

function getIndexedDbFactory(): IDBFactory | null {
  try {
    if (typeof indexedDB === 'undefined') {
      return null;
    }
    return indexedDB;
  } catch {
    return null;
  }
}

export function createAutosaveStore(): AutosaveStore {
  let dbPromise: Promise<IDBDatabase | null> | null = null;

  const openDatabase = (): Promise<IDBDatabase | null> => {
    if (dbPromise !== null) {
      return dbPromise;
    }

    const factory = getIndexedDbFactory();
    if (factory === null) {
      return Promise.resolve(null);
    }

    dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const request = factory.open(AUTOSAVE_DB_NAME, 1);

        request.onupgradeneeded = () => {
          try {
            const db = request.result;
            if (!db.objectStoreNames.contains(AUTOSAVE_STORE_NAME)) {
              db.createObjectStore(AUTOSAVE_STORE_NAME);
            }
          } catch {
            // Handled via onerror/resolve(null).
          }
        };

        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => {
            db.close();
            dbPromise = null;
          };
          db.onclose = () => {
            dbPromise = null;
          };
          resolve(db);
        };

        request.onerror = () => {
          dbPromise = null;
          resolve(null);
        };

        request.onblocked = () => {
          dbPromise = null;
          resolve(null);
        };
      } catch {
        dbPromise = null;
        resolve(null);
      }
    });

    return dbPromise;
  };

  const writeIdb = async (json: string): Promise<void> => {
    const db = await openDatabase();
    if (db === null) {
      return;
    }
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(AUTOSAVE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(AUTOSAVE_STORE_NAME);
        store.put(json, AUTOSAVE_RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  };

  const readIdb = async (): Promise<string | null> => {
    const db = await openDatabase();
    if (db === null) {
      return null;
    }
    return new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(AUTOSAVE_STORE_NAME, 'readonly');
        const store = tx.objectStore(AUTOSAVE_STORE_NAME);
        const req = store.get(AUTOSAVE_RECORD_KEY);
        req.onsuccess = () => {
          const result: unknown = req.result;
          resolve(typeof result === 'string' && result.length > 0 ? result : null);
        };
        req.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  };

  const deleteIdb = async (): Promise<void> => {
    const db = await openDatabase();
    if (db === null) {
      return;
    }
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(AUTOSAVE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(AUTOSAVE_STORE_NAME);
        store.delete(AUTOSAVE_RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  };

  return {
    saveSyncAndAsync(json: string): Promise<void> {
      // 1. Synchronous shadow write executes before any microtask yield.
      safeWriteShadow(json);
      // 2. Asynchronous durable IndexedDB write.
      return writeIdb(json);
    },

    async load(): Promise<string | null> {
      const shadow = safeReadShadow();
      if (shadow !== null) {
        return shadow;
      }
      return readIdb();
    },

    async clear(): Promise<void> {
      safeRemoveShadow();
      await deleteIdb();
    },
  };
}
