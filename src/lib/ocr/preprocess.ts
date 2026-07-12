// Pre-elaborazione dell'immagine dello scontrino prima dell'OCR: scala di grigi
// + aumento di contrasto + upscale delle foto piccole. Migliora nettamente
// l'accuratezza di Tesseract su foto da telefono. Lato browser (usa <canvas>);
// se non disponibile (SSR) ritorna l'immagine originale invariata.

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Comprime l'immagine di uno scontrino per l'ARCHIVIAZIONE (a colori, leggibile),
 * NON per l'OCR. Le foto da telefono sono base64 da 3-7 MB: salvate grezze nello
 * stato mandano in overflow il localStorage del WebView (~5 MB) → "quota
 * exceeded" al salvataggio. Ridimensiona al lato lungo `maxDim` e ri-codifica in
 * JPEG: tipicamente 3-7 MB → ~150-250 KB. Best-effort: in errore ritorna
 * l'originale (meglio un'immagine grande che nessuna). Solo downscale.
 *
 * ponytail: la memoria locale resta comunque limitata (~5 MB). Se in futuro
 * servisse archiviare decine di scontrini offline, spostare i blob fuori dal
 * JSON dello stato (Filesystem nativo / IndexedDB web); il cloud già li tiene.
 */
export async function compressReceiptImage(
  dataUrl: string,
  maxDim = 1280,
  quality = 0.6
): Promise<string> {
  if (typeof document === "undefined") return dataUrl;
  try {
    const img = await loadImage(dataUrl);
    const longest = Math.max(img.width, img.height);
    const scale = longest > maxDim ? maxDim / longest : 1;
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    if (!w || !h) return dataUrl;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, w, h);
    const out = canvas.toDataURL("image/jpeg", quality);
    // Se per qualche motivo non abbiamo ridotto (immagine già minima), tieni il
    // più corto tra i due.
    return out.length < dataUrl.length ? out : dataUrl;
  } catch {
    return dataUrl;
  }
}

/** Ritorna un data URL pre-elaborato (grigio + contrasto). Best-effort: in caso
 *  di errore ritorna l'originale, così l'OCR gira comunque. */
export async function preprocessImage(dataUrl: string): Promise<string> {
  if (typeof document === "undefined") return dataUrl;
  try {
    const img = await loadImage(dataUrl);
    const maxW = 1600;
    // Upscale le immagini piccole (fino a 2x) per dare più pixel all'OCR.
    const scale = img.width < maxW ? Math.min(maxW / img.width, 2) : 1;
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    if (!w || !h) return dataUrl;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    const d = imageData.data;
    const contrast = 1.4; // >1 = più contrasto
    const intercept = 128 * (1 - contrast);
    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      let v = contrast * gray + intercept;
      v = v < 0 ? 0 : v > 255 ? 255 : v;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    return dataUrl;
  }
}
