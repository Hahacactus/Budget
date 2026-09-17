import { registerPlugin } from "@capacitor/core";
import { isNative } from "../native";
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
  if (!isNative()) return null;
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
  if (!isNative()) return false;
  try {
    return (await VisionOcr.cameraAccess()).status === "denied";
  } catch {
    return false;
  }
}

export function openAppSettings(): void {
  VisionOcr.openSettings().catch(() => {});
}
