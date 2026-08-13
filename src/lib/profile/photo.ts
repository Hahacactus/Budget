// =============================================================================
// photo.ts — la foto profilo, prima che diventi un problema.
// =============================================================================
// Una foto scattata da un telefono di oggi pesa 3-5 MB. Quella foto:
//   - viene CIFRATA (cresce di un terzo passando per base64),
//   - finisce in una COLONNA di testo, non in un bucket,
//   - viene letta da ogni membro del gruppo a ogni caricamento.
// Caricarla com'è significa spedire megabyte per disegnare un cerchio di 40
// pixel. Quindi si ridimensiona e si ricomprime PRIMA di qualunque altra cosa.
//
// ⚠️ Il ritaglio è quadrato e centrato, non deformante. Una foto verticale
// schiacciata in un cerchio fa sembrare rotta l'app, non la foto.

/** Lato del quadrato finale. 256 e non 128: l'avatar più grande che disegniamo
 *  è 64 px, e su uno schermo a 3× servono 192 px veri. */
const LATO = 256;
/** Tetto di sicurezza sul risultato cifrato. Oltre, si ricomprime più forte.
 *  ~64 KB di testo per riga è il massimo che ha senso rileggere a ogni
 *  caricamento del gruppo. */
const MAX_BYTES = 48 * 1024;

/** Da file scelto dall'utente a data URL quadrato e leggero.
 *  Torna `null` se il file non è un'immagine leggibile. */
export async function prepareProfilePhoto(file: File): Promise<string | null> {
  const bitmap = await leggiImmagine(file);
  if (!bitmap) return null;

  const canvas = document.createElement("canvas");
  canvas.width = LATO;
  canvas.height = LATO;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Ritaglio quadrato centrato: si prende il lato corto e si scarta il resto.
  const lato = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - lato) / 2;
  const sy = (bitmap.height - lato) / 2;
  ctx.drawImage(bitmap, sx, sy, lato, lato, 0, 0, LATO, LATO);
  if ("close" in bitmap) bitmap.close();

  // Si scende di qualità finché non sta nel tetto. Sotto 0.4 ci si ferma: più
  // giù l'immagine è un mosaico e tanto vale non averla.
  for (const q of [0.82, 0.7, 0.58, 0.45]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= MAX_BYTES) return url;
  }
  return canvas.toDataURL("image/jpeg", 0.4);
}

async function leggiImmagine(file: File): Promise<ImageBitmap | HTMLImageElement | null> {
  if (!file.type.startsWith("image/")) return null;
  // `createImageBitmap` applica da sé l'orientamento EXIF: senza, le foto
  // scattate in verticale con certi telefoni arrivano coricate.
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* Safari vecchi: si ripiega sull'elemento <img>. */
    }
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}
