/** Tiny IndexedDB wrapper so uploaded screenshots/logo survive a page refresh (stays on-device). */
const DB = 'mockup-studio';
const STORE = 'assets';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function saveBlobs(key: string, blobs: Blob[]): Promise<void> {
  try {
    const db = await open();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(blobs, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  } catch { /* private mode / quota: persistence is best-effort */ }
}

export async function loadBlobs(key: string): Promise<Blob[]> {
  try {
    const db = await open();
    const out = await new Promise<Blob[]>((res, rej) => {
      const r = db.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess = () => res((r.result as Blob[] | undefined) ?? []);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return out;
  } catch { return []; }
}
