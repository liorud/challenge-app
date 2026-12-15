/*
 * Das Gespräch mit dem Coach liegt in IndexedDB, getrennt von den übrigen Daten.
 * So bleibt der localStorage klein und das Gespräch kommt nicht ins Backup.
 */
let opening: Promise<IDBDatabase> | null = null;

function db() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('challenge-coach', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const idbGet = <T>(key: string) => run<T | undefined>('readonly', (s) => s.get(key) as IDBRequest<T | undefined>);
export const idbSet = (key: string, value: unknown) => run('readwrite', (s) => s.put(value, key));
export const idbDel = (key: string) => run('readwrite', (s) => s.delete(key));

export const CHAT_KEY = 'chat';
/** Gespräche aus der Zeit, als der Coach online lief */
export const OLD_KEYS = ['convo'];
