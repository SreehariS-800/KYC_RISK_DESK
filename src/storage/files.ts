// Uploaded files live in IndexedDB, a small database built into the browser.
// They never leave the viewer's device.

const DB_NAME = 'kycdesk-files';
const STORE = 'files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const request = work(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

export function saveFile(id: string, file: Blob): Promise<unknown> {
  return run('readwrite', (store) => store.put(file, id));
}

export function loadFile(id: string): Promise<Blob | undefined> {
  return run<Blob | undefined>('readonly', (store) => store.get(id));
}

export function deleteAllFiles(): Promise<unknown> {
  return run('readwrite', (store) => store.clear());
}
