import { registerPlugin } from "@capacitor/core";
import { isAndroid, isIos, isDesktop, isNative } from "../native";
import { reconstructText, type OcrWord } from "./layout";

// Bridge verso l'OCR NATIVO: Apple Vision su iOS (VisionOcrPlugin.swift) e
// ML Kit su Android (MlKitOcrPlugin.java). I due plugin espongono lo STESSO
// nome e lo stesso contratto, quindi qui non si distinguono le piattaforme.
// Su web `registerPlugin` restituisce un proxy che lancia "not implemented":
// per questo si invoca SOLO quando isNative(). Errore → null → Tesseract.

// Il plugin restituisce il testo E i box per-osservazione (`lines`), usati per
// leggere il TOTALE dalla riga fisica giusta (indispensabile sugli scontrini a
// colonne). `lines` assente = build nativa vecchia → si usa `text`.
interface VisionLine {
  t: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface VisionOcrPlugin {
  recognize(options: { image: string }): Promise<{
    text: string;
    lines?: VisionLine[];
    /** true = `text` è GIÀ raggruppato per riga dal motore nativo (ML Kit).
     *  Apple Vision invece restituisce frammenti e va ricostruito lato JS. */
    lineGrouped?: boolean;
  }>;
  /** Solo iOS: su Android il permesso non è dichiarato, quindi non si nega. */
  cameraAccess(): Promise<{ status: "granted" | "denied" | "prompt" }>;
  openSettings(): Promise<void>;
  // Solo iOS (ReceiptReader.swift): il plugin Android non li ha.
  aiStatus(): Promise<{ status: ReceiptAiStatus }>;
  aiPrewarm(): Promise<void>;
  aiRead(options: { text: string }): Promise<{ merchant: string; type: string }>;
}

const VisionOcr = registerPlugin<VisionOcrPlugin>("VisionOcr");

export interface NativeOcrResult {
  /** Testo a righe RICOSTRUITE dai box (o il join grezzo se box assenti). */
  text: string;
  /** Box per-osservazione, se il plugin li fornisce: servono all'estrazione
   *  del TOTALE in box-space (extractTotalFromWords). */
  words: OcrWord[] | null;
}

/** OCR nativo (Apple Vision) su iOS. Ritorna testo + box, o null se non
 *  nativo / non disponibile / errore (→ il chiamante usa Tesseract). */
export async function nativeRecognize(
  dataUrl: string
): Promise<NativeOcrResult | null> {
  if (!isNative() || isDesktop()) return null;
  // Android: ML Kit solo col consenso (vedi `mlkitChoice`); senza, Tesseract.
  if (isAndroid() && mlkitChoice() !== "yes") return null;
  try {
    const { text, lines, lineGrouped } = await VisionOcr.recognize({
      image: dataUrl,
    });
    const native = (text ?? "").trim();

    if (lines && lines.length) {
      const words: OcrWord[] = lines.map((l) => ({
        text: l.t,
        x: l.x,
        y: l.y,
        w: l.w,
        h: l.h,
      }));
      // Se il motore ha già raggruppato le righe (ML Kit) si usa il SUO testo:
      // ricostruirlo dai box peggiorerebbe la lettura dei campi presi dalle
      // prime righe. Misurato sullo scontrino McDonald's reale: il fornitore
      // passava da "McDonald's Lipomo" a frammenti di colonne diverse, mentre
      // totale/data/P.IVA restavano identici. I box servono comunque, e in
      // entrambi i casi, all'estrazione del totale.
      if (lineGrouped && native.length) return { text: native, words };
      const reconstructed = reconstructText(words).trim();
      if (reconstructed.length) return { text: reconstructed, words };
    }
    return native.length ? { text: native, words: null } : null;
  } catch {
    return null;
  }
}

/** true solo se il sistema ha NEGATO la fotocamera. Nel dubbio (web, Android,
 *  errore) false: meglio aprire la fotocamera che bloccarla per sbaglio. */
export async function cameraDenied(): Promise<boolean> {
  if (!isNative() || isDesktop()) return false;
  try {
    return (await VisionOcr.cameraAccess()).status === "denied";
  } catch {
    return false;
  }
}

export function openAppSettings(): void {
  VisionOcr.openSettings().catch(() => {});
}

// --- Apple Intelligence (solo iPhone) ----------------------------------------
// Nome del negozio e tipo di esercente, letti dal modello che gira SUL
// telefono. Qualunque intoppo (iPhone senza Apple Intelligence, spenta, modello
// in download, errore, lentezza) restituisce null e la scansione prosegue con
// la lettura di sempre: è un'aggiunta, mai un requisito.

/** "available", o il motivo per cui no. */
export type ReceiptAiStatus = "available" | "notEligible" | "notEnabled" | "notReady";

export interface AiReading {
  vendor: string | null;
  kind: string | null;
}

// ML Kit (Android) manda a Google un codice per installazione e dati d'uso:
// non serve alla lettura, quindi ci vuole il consenso (art. 122 Codice
// Privacy, ePrivacy 5.3). Si chiede alla prima scansione e si cambia nelle
// Impostazioni; per dispositivo, come il codice che ML Kit crea. `null` = mai
// chiesto: quella scansione va con Tesseract e si richiede alla prossima.
const MLKIT_KEY = "familyvault.scan.mlkit";
/** La versione del testo con cui si chiede il consenso (`scanMlkit.ask`):
 *  si cambia quando quel testo cambia nella sostanza. */
const MLKIT_CONSENT_TEXT = "2026-10-03";

/** La scelta resta SOLO sul telefono, con la data e la versione del testo:
 *  è la prova del consenso (art. 7 GDPR) senza mandare niente a nessuno.
 *  Le scelte salvate prima del 6 ottobre sono la sola parola. */
export function mlkitChoice(): "yes" | "no" | null {
  try {
    const v = localStorage.getItem(MLKIT_KEY);
    if (v === "yes" || v === "no") return v;
    const c = v ? (JSON.parse(v) as { choice?: unknown }).choice : null;
    return c === "yes" || c === "no" ? c : null;
  } catch {
    return null;
  }
}

export function setMlkitChoice(v: "yes" | "no"): void {
  try {
    localStorage.setItem(
      MLKIT_KEY,
      JSON.stringify({ choice: v, at: new Date().toISOString(), text: MLKIT_CONSENT_TEXT })
    );
  } catch {
    // Senza storage si richiede alla prossima scansione.
  }
}

const AI_KEY = "familyvault.scan.ai";
// Oltre, si prosegue con la lettura di sempre: il nome e il tipo di negozio
// non valgono un'attesa più lunga.
const AI_TIMEOUT_MS = 10_000;
// ponytail: si passano solo i primi 3500 caratteri (nome e tipo stanno in cima);
// uno scontrino più lungo della finestra del modello, 4096 token, fallirebbe.
const AI_MAX_CHARS = 3500;

/** Interruttore delle Impostazioni: acceso finché l'utente non lo spegne. */
export function receiptAiEnabled(): boolean {
  try {
    return localStorage.getItem(AI_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setReceiptAiEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(AI_KEY);
    else localStorage.setItem(AI_KEY, "off");
  } catch {
    // Senza storage resta acceso: è il valore di serie.
  }
}

export async function receiptAiStatus(): Promise<ReceiptAiStatus> {
  if (!isIos()) return "notEligible";
  try {
    return (await VisionOcr.aiStatus()).status;
  } catch {
    return "notEligible"; // build nativa vecchia, senza questi metodi
  }
}

/** Carica il modello mentre l'OCR lavora, così la lettura parte subito. */
export function prewarmReceiptAi(): void {
  if (isIos()) VisionOcr.aiPrewarm().catch(() => {});
}

export async function readReceiptWithAi(text: string): Promise<AiReading | null> {
  if (!isIos() || !text.trim()) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const r = await Promise.race([
      VisionOcr.aiRead({ text: text.slice(0, AI_MAX_CHARS) }),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), AI_TIMEOUT_MS);
      }),
    ]);
    return r ? { vendor: r.merchant, kind: r.type } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
