// Lightweight IndexedDB helper for storing large image base64 payloads

const DB_NAME = 'creative-canvas-db';
const DB_VERSION = 2; // bump to ensure KV store is created for existing users
const STORE_NAME = 'images';
const KV_STORE = 'kv';

export interface StoredImageRecord {
  id: string; // node id
  base64: string; // raw base64 without data: prefix
  mimeType?: string;
  updatedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(KV_STORE)) {
        db.createObjectStore(KV_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => void | Promise<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    const maybePromise = fn(store);
    tx.oncomplete = () => {
      if (maybePromise instanceof Promise) {
        // If fn returned a promise, wait for it to resolve separately
        maybePromise.then((val: any) => resolve(val as T)).catch(reject);
      } else {
        resolve(maybePromise as T);
      }
    };
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveImageToIDB(id: string, base64: string, mimeType?: string): Promise<void> {
  if (!id || !base64) return;
  await withStore('readwrite', (store) => {
    const record: StoredImageRecord = { id, base64, mimeType, updatedAt: Date.now() };
    store.put(record);
  });
}

export async function getImageFromIDB(id: string): Promise<StoredImageRecord | undefined> {
  if (!id) return undefined;
  return withStore('readonly', (store) => {
    return new Promise<StoredImageRecord | undefined>((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result as StoredImageRecord | undefined);
      req.onerror = () => reject(req.error);
    });
  });
}

export async function deleteImageFromIDB(id: string): Promise<void> {
  if (!id) return;
  await withStore('readwrite', (store) => {
    store.delete(id);
  });
}

export async function getManyImagesFromIDB(ids: string[]): Promise<Record<string, StoredImageRecord | undefined>> {
  const result: Record<string, StoredImageRecord | undefined> = {};
  await withStore('readonly', (store) => {
    return new Promise<void>((resolve, reject) => {
      let remaining = ids.length;
      if (remaining === 0) return resolve();
      ids.forEach((id) => {
        const req = store.get(id);
        req.onsuccess = () => {
          result[id] = req.result as StoredImageRecord | undefined;
          remaining -= 1;
          if (remaining === 0) resolve();
        };
        req.onerror = () => reject(req.error);
      });
    });
  });
  return result;
}

// Generic KV helpers for app state (nodes, connections, viewport, etc.)
export async function kvSet<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(KV_STORE, 'readwrite');
    const kv = tx.objectStore(KV_STORE);
    kv.put(value as any, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(KV_STORE, 'readonly');
    const kv = tx.objectStore(KV_STORE);
    const req = kv.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function kvDelete(key: string): Promise<void> {
  const db = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(KV_STORE, 'readwrite');
    const kv = tx.objectStore(KV_STORE);
    kv.delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}


