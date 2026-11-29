/**
 * Durable storage for the serialised SQLite image.
 *
 * The database itself is real SQLite (compiled to WebAssembly). This module is
 * only responsible for getting the resulting byte image on and off the device,
 * which in a browser means IndexedDB — the one browser store with no practical
 * size ceiling and no synchronous main-thread cost.
 */

export interface PersistenceAdapter {
  load(): Promise<Uint8Array | null>;
  save(bytes: Uint8Array): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = 'paisa-track';
const DB_VERSION = 1;
const STORE = 'sqlite';
const KEY = 'main';

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB upgrade blocked by another tab'));
  });
}

function tx<T>(db: IDBDatabase, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    t.onabort = () => reject(t.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export const indexedDbAdapter: PersistenceAdapter = {
  async load() {
    const db = await openIdb();
    try {
      const value = await tx<unknown>(db, 'readonly', (s) => s.get(KEY) as IDBRequest<unknown>);
      if (!value) return null;
      if (value instanceof Uint8Array) return value;
      if (value instanceof ArrayBuffer) return new Uint8Array(value);
      return null;
    } finally {
      db.close();
    }
  },

  async save(bytes) {
    const db = await openIdb();
    try {
      // Copy into a standalone ArrayBuffer: the WASM heap view handed back by
      // sql.js is a window onto memory that can be detached or reused.
      const copy = new Uint8Array(bytes.length);
      copy.set(bytes);
      await tx(db, 'readwrite', (s) => s.put(copy, KEY) as IDBRequest<IDBValidKey>);
    } finally {
      db.close();
    }
  },

  async clear() {
    const db = await openIdb();
    try {
      await tx(db, 'readwrite', (s) => s.delete(KEY) as unknown as IDBRequest<undefined>);
    } finally {
      db.close();
    }
  },
};

/** In-memory adapter — used by the unit tests. */
export function memoryAdapter(): PersistenceAdapter {
  let stored: Uint8Array | null = null;
  return {
    async load() {
      return stored;
    },
    async save(bytes) {
      stored = new Uint8Array(bytes);
    },
    async clear() {
      stored = null;
    },
  };
}
