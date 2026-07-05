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
