// =============================================================================
// import-amount.ts — leggere un importo da una cella di un file importato.
// =============================================================================
// Puro e senza dipendenze di proposito: sta fuori da `import-strict.ts` (che
// tira dentro XLSX e il salvataggio file) così questo pezzo — dove un errore
// sbaglia un importo IN SILENZIO — si può provare in isolamento, senza Node che
// debba caricare mezza libreria di fogli di calcolo.
//
// L'ambiguità vera è il PUNTO: "1.234" è milleduecentotrentaquattro o
// uno-virgola-234? Le due letture differiscono di 1000×. La regola qui è la
// stessa dell'OCR (`parseAmount` in ocr/parse.ts), così i due percorsi non si
// contraddicono sullo stesso testo.
// =============================================================================

/** Converte una stringa-importo da un file (formati IT/EN) in numero.
 *  `null` se non è un numero. Sempre positivo: il segno lo decide la colonna
 *  entrata/uscita, non il testo dell'importo. */
export function parseImportAmount(input: string): number | null {
  if (!input) return null;
  let s = input.trim();
  if (!s) return null;
  s = s.replace(/[€$£¥\s]/g, "");
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    // Il separatore più a destra è quello decimale (IT 1.234,56 · EN 1,234.56).
    const lastComma = s.lastIndexOf(",");
    const lastDot = s.lastIndexOf(".");
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (hasComma) {
    // Solo virgola = decimale all'italiana. Ma un decimale c'è una volta sola:
    // con più virgole (1,234,567) sono tutte separatori di migliaia.
    s = s.indexOf(",") === s.lastIndexOf(",") ? s.replace(",", ".") : s.replace(/,/g, "");
  } else if (hasDot) {
    // ⚠️ Solo punto e ULTIMO gruppo di 3 cifre = separatore di MIGLIAIA
    // (1.234 → 1234), non decimale. Coerente con l'OCR: senza, "1.234" da un
    // estratto conto europeo diventava €1,23 in silenzio — un errore di 1000×.
    // Un vero decimale ha 1 o 2 cifre (12.34 → 12.34), che qui restano intatte.
    const after = s.slice(s.lastIndexOf(".") + 1);
    if (after.length === 3) s = s.replace(/\./g, "");
  }
  const n = parseFloat(s);
  if (Number.isNaN(n)) return null;
  return Math.abs(n);
}
