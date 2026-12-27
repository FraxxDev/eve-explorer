/** Archivio locale (IndexedDB). Tutto ciò che è personale sta qui, mai nella cartella dell'app. */

const NAME = 'eve-explorer';
const STORES = ['settings', 'session', 'fits', 'cache', 'gamedata'] as const;
export type StoreName = (typeof STORES)[number];

let opening: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => STORES.forEach((s) => request.result.createObjectStore(s));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

async function run<T>(store: StoreName, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = action(tx.objectStore(store));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? request.error);
  });
}

/** Copia semplice: IndexedDB non accetta i proxy reattivi di Svelte. */
const plain = <T>(value: T): T => (value instanceof ArrayBuffer || ArrayBuffer.isView(value) ? value : JSON.parse(JSON.stringify(value)));

export const db = {
  get: <T>(store: StoreName, key: string) => run<T | undefined>(store, 'readonly', (s) => s.get(key)),
  all: <T>(store: StoreName) => run<T[]>(store, 'readonly', (s) => s.getAll()),
  set: (store: StoreName, key: string, value: unknown) => run(store, 'readwrite', (s) => s.put(plain(value), key)),
  delete: (store: StoreName, key: string) => run(store, 'readwrite', (s) => s.delete(key)),
  clear: (store: StoreName) => run(store, 'readwrite', (s) => s.clear()),
  async wipe(): Promise<void> {
    for (const s of STORES) await db.clear(s);
  },
};

interface CacheEntry<T> {
  expires: number;
  value: T;
}

const pending = new Map<string, Promise<unknown>>();

/** Restituisce il valore in cache oppure lo carica, evitando richieste doppie. */
export async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const running = pending.get(key);
  if (running) return running as Promise<T>;
  const job = (async () => {
    const hit = await db.get<CacheEntry<T>>('cache', key);
    if (hit && hit.expires > Date.now()) return hit.value;
    const value = await load();
    await db.set('cache', key, { expires: Date.now() + ttl, value });
    return value;
  })();
  pending.set(key, job);
  try {
    return await job;
  } finally {
    pending.delete(key);
  }
}
