// =============================================================================
// driver.ts — persistenza DUREVOLE per la build nativa (Capacitor)
// =============================================================================
// Sul WEB lo stato locale vive in localStorage e basta. Sul NATIVO iOS il
// localStorage del WebView può essere SPURGATO dal sistema (pressione
// storage): per un'app di finanza non è accettabile come unica copia.
//
// Strategia "mirror write-through":
//  - localStorage resta lo store primario (sincrono, veloce, zero refactor
//    di LocalRepository);
//  - ogni write viene specchiata (debounced) su file nella Documents dir
//    dell'app via Capacitor Filesystem (inclusa nei backup iCloud/iTunes);
//  - all'avvio, se una chiave manca in localStorage ma il file esiste
//    (→ storage WebView spurgato), la si ri-idrata dal file.
//
// Sul web tutte le funzioni sono no-op/να passthrough: zero impatti.
// =============================================================================

import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { isNative } from "@/lib/native";

/** Mappa chiave localStorage → nome file nella Documents dir. */
function fileFor(key: string): string {
  // Chiavi tipo "familyvault.v3" → "familyvault.v3.json"
  return `${key}.json`;
}

const DEBOUNCE_MS = 800;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const lastQueuedValue = new Map<string, string>();

/**
 * Specchia (debounced, fire-and-forget) il valore sul file durevole.
 * Chiamata dentro il percorso di write sincrono di LocalRepository: NON
 * blocca, gli errori sono best-effort (il cloud resta il backup finale).
 */
export function mirrorDurable(key: string, value: string): void {
  if (!isNative()) return;
  lastQueuedValue.set(key, value);
  const existing = timers.get(key);
  if (existing) clearTimeout(existing);
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      const v = lastQueuedValue.get(key);
      if (v == null) return;
      void Filesystem.writeFile({
        path: fileFor(key),
        data: v,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
      }).catch(() => {
        /* best-effort: al prossimo write si riprova */
      });
    }, DEBOUNCE_MS)
  );
}

/** Rimuove anche la copia durevole (usata da clearAll). */
export function removeDurable(key: string): void {
  if (!isNative()) return;
  lastQueuedValue.delete(key);
  const existing = timers.get(key);
  if (existing) {
    clearTimeout(existing);
    timers.delete(key);
  }
  void Filesystem.deleteFile({
    path: fileFor(key),
    directory: Directory.Documents,
  }).catch(() => {});
}

/**
 * Elenco (memoizzato) dei file presenti nella Documents dir all'avvio.
 * Serve a NON chiamare readFile su file inesistenti: una chiamata plugin
 * rifiutata viene loggata come ERROR dal bridge Capacitor (rumore a ogni
 * primo avvio, es. la syncqueue non ancora creata). readdir non fallisce mai
 * (Documents esiste sempre) → zero errori nei log di Xcode.
 */
let durableFilesPromise: Promise<Set<string>> | null = null;
function listDurableFiles(): Promise<Set<string>> {
  durableFilesPromise ??= Filesystem.readdir({
    path: "",
    directory: Directory.Documents,
  })
    .then((r) => new Set(r.files.map((f) => f.name)))
    .catch(() => new Set<string>());
  return durableFilesPromise;
}

/**
 * Se la chiave manca in localStorage ma esiste il file durevole (storage del
 * WebView spurgato da iOS), ri-idrata localStorage dal file. Da chiamare UNA
 * volta all'avvio (SyncRepository.load) PRIMA di leggere lo stato — l'elenco
 * file è quello fotografato all'avvio, coerente con questo uso.
 */
export async function hydrateFromDurable(key: string): Promise<void> {
  if (!isNative() || typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(key) != null) return; // già presente
    const files = await listDurableFiles();
    if (!files.has(fileFor(key))) return; // primo avvio: nulla da idratare
    const { data } = await Filesystem.readFile({
      path: fileFor(key),
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    if (typeof data === "string" && data.length > 0) {
      window.localStorage.setItem(key, data);
    }
  } catch {
    /* best-effort: il cloud resta il backup finale */
  }
}

/** Flush immediato del mirror (usato prima di andare in background). */
export async function flushDurableMirror(): Promise<void> {
  if (!isNative()) return;
  const entries = Array.from(lastQueuedValue.entries());
  for (const [key, value] of entries) {
    const t = timers.get(key);
    if (t) {
      clearTimeout(t);
      timers.delete(key);
    }
    try {
      await Filesystem.writeFile({
        path: fileFor(key),
        data: value,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
      });
    } catch {
      /* best-effort */
    }
  }
}
