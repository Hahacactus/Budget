import { registerPlugin } from "@capacitor/core";
import { isNative } from "../native";
import { reconstructText, type OcrWord } from "./layout";

// Bridge verso il plugin nativo Apple Vision (iOS). Su web `registerPlugin`
// restituisce un proxy che lancia "not implemented" se invocato: per questo lo
// chiamiamo SOLO quando isNative(). Qualsiasi errore → null → fallback Tesseract.

// Il plugin restituisce il testo joinato E i box per-osservazione (`lines`):
// da questi ricostruiamo le RIGHE reali (vedi layout.ts) — indispensabile per
// leggere il TOTALE su scontrini a colonne. `lines` assente = build vecchia del
// plugin → si usa `text` (retro-compatibile).
interface VisionLine {
  t: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface VisionOcrPlugin {
  recognize(options: { image: string }): Promise<{ text: string; lines?: VisionLine[] }>;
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
    const { text, lines } = await VisionOcr.recognize({ image: dataUrl });
    if (lines && lines.length) {
      const words: OcrWord[] = lines.map((l) => ({
        text: l.t,
        x: l.x,
        y: l.y,
        w: l.w,
        h: l.h,
      }));
      const reconstructed = reconstructText(words).trim();
      if (reconstructed.length) return { text: reconstructed, words };
    }
    const t = (text ?? "").trim();
    return t.length ? { text: t, words: null } : null;
  } catch {
    return null;
  }
}
