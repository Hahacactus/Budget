// =============================================================================
// Store dedicato per le IMMAGINI degli scontrini — fuori dal JSON di stato.
// =============================================================================
// Il localStorage del WebView ha ~5 MB: tenere le immagini (anche compresse)
// dentro lo stato serializzato significava un tetto di ~25 scontrini e poi
// "quota exceeded". Qui le immagini vivono in uno storage senza limite pratico
// (stile WhatsApp): file su disco nel nativo, IndexedDB sul web. Nello stato
// resta solo il segnaposto RECEIPT_MARKER; il cloud le tiene su Supabase
// STORAGE (bucket "receipts", vedi SupabaseRepository.pushReceiptImage) e la
// colonna receipt_image contiene lo stesso marker — il flush della coda swappa
// marker→dataURL per dare al remoto il file da caricare.
//
// ponytail: nessuna migrazione inversa (marker→cloud) se il file locale
// sparisce: il cloud resta il backup, il pull lo ri-materializza.

import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { isNative } from "@/lib/native";

/** Valore che sostituisce il dataURL nello stato persistito localmente. */
export const RECEIPT_MARKER = "@receipt";

export function isReceiptMarker(v: string | null | undefined): boolean {
  return v === RECEIPT_MARKER;
}

const DIR = "receipts";
const fileFor = (txId: string) => `${DIR}/${txId}`;

// Cache degli id già presenti nello store: evita uno stat/get per immagine a
// ogni pull (il pull ri-materializza lo stesso set di scontrini ogni volta).
const knownIds = new Set<string>();

// ---- Backend web: IndexedDB --------------------------------------------------

const IDB_NAME = "fv-receipts";
const IDB_STORE = "images";

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbOp<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return idb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, mode);
        const req = run(tx.objectStore(IDB_STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
  );
}

// ---- API -----------------------------------------------------------------------

/** Salva (o sovrascrive) l'immagine di uno scontrino. */
export async function saveReceiptImage(
  txId: string,
  dataUrl: string
): Promise<void> {
  if (typeof window === "undefined") return;
  if (isNative()) {
    await Filesystem.writeFile({
      path: fileFor(txId),
      data: dataUrl,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  } else {
    await idbOp("readwrite", (s) => s.put(dataUrl, txId));
  }
  knownIds.add(txId);
}

/** True se l'immagine è già nello store (senza caricarla). */
export async function hasReceiptImage(txId: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (knownIds.has(txId)) return true;
  try {
    if (isNative()) {
      await Filesystem.stat({
        path: fileFor(txId),
        directory: Directory.Documents,
      });
    } else {
      const key = await idbOp("readonly", (s) => s.getKey(txId));
      if (key == null) return false;
    }
    knownIds.add(txId);
    return true;
  } catch {
    return false;
  }
}

/** Carica il dataURL dell'immagine, null se assente. */
export async function loadReceiptImage(txId: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    if (isNative()) {
      const { data } = await Filesystem.readFile({
        path: fileFor(txId),
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
      });
      return typeof data === "string" && data.length > 0 ? data : null;
    }
    const v = await idbOp<string | undefined>("readonly", (s) => s.get(txId));
    return v ?? null;
  } catch {
    return null;
  }
}

/** Elimina l'immagine di uno scontrino (best-effort). */
export async function deleteReceiptImage(txId: string): Promise<void> {
  if (typeof window === "undefined") return;
  knownIds.delete(txId);
  try {
    if (isNative()) {
      await Filesystem.deleteFile({
        path: fileFor(txId),
        directory: Directory.Documents,
      });
    } else {
      await idbOp("readwrite", (s) => s.delete(txId));
    }
  } catch {
    /* già assente: ok */
  }
}

/** Svuota lo store (signout / clearAll / cambio utente). */
export async function clearReceiptImages(): Promise<void> {
  if (typeof window === "undefined") return;
  knownIds.clear();
  try {
    if (isNative()) {
      await Filesystem.rmdir({
        path: DIR,
        directory: Directory.Documents,
        recursive: true,
      });
    } else {
      await idbOp("readwrite", (s) => s.clear());
    }
  } catch {
    /* cartella mai creata: ok */
  }
}
