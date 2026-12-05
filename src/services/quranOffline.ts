import type { Verse } from "../types";

const DB_NAME = "noor-quran-offline";
const STORE = "chapters";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("IndexedDB unavailable"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveOfflineChapter(id: number, verses: Verse[]): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put({ id, verses, savedAt: Date.now() });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  const all = await new Promise<Array<{ id: number; savedAt: number }>>((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  all
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(5)
    .forEach(({ id: oldId }) => {
      db.transaction(STORE, "readwrite").objectStore(STORE).delete(oldId);
    });
  db.close();
}

export async function getOfflineChapter(id: number): Promise<Verse[] | null> {
  const db = await openDatabase();
  try {
    return await new Promise<Verse[] | null>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get(id);
      request.onsuccess = () => resolve(request.result?.verses ?? null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function isChapterOffline(id: number): Promise<boolean> {
  try {
    return Boolean(await getOfflineChapter(id));
  } catch {
    return false;
  }
}
