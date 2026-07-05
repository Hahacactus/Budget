import { registerPlugin } from "@capacitor/core";
import { isNative } from "../native";

// Bridge verso il plugin nativo Apple Vision (iOS). Su web `registerPlugin`
// restituisce un proxy che lancia "not implemented" se invocato: per questo lo
// chiamiamo SOLO quando isNative(). Qualsiasi errore → null → fallback Tesseract.

interface VisionOcrPlugin {
  recognize(options: { image: string }): Promise<{ text: string }>;
}

const VisionOcr = registerPlugin<VisionOcrPlugin>("VisionOcr");

/** OCR nativo (Apple Vision) su iOS. Ritorna il testo, o null se non nativo /
 *  non disponibile / errore (→ il chiamante usa Tesseract). */
export async function nativeRecognize(dataUrl: string): Promise<string | null> {
  if (!isNative()) return null;
  try {
    const { text } = await VisionOcr.recognize({ image: dataUrl });
    const t = (text ?? "").trim();
    return t.length ? t : null;
  } catch {
    return null;
  }
}
