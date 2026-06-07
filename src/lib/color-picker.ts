import { CATEGORY_PALETTE } from "@/components/charts/colors";

/**
 * Restituisce il primo colore della palette NON ancora usato in `usedColors`.
 *
 * Usato come preset per nuove categorie/fornitori: invece di partire sempre
 * dal primo colore (che porta a "tutto blu"), preferiamo un colore vergine
 * dalla palette. Se tutti i colori sono già usati, ricicliamo a partire
 * dall'indice corrispondente al numero di entity già create (così almeno
 * cicliamo prevedibilmente, evitando di sembrare random).
 *
 * Confronto case-insensitive — i color hex possono essere "#3B82F6" o "#3b82f6"
 * a seconda di dove sono memorizzati.
 */
export function nextAvailableColor(
  usedColors: Iterable<string | null | undefined>,
  entityCount: number = 0,
  palette: readonly string[] = CATEGORY_PALETTE
): string {
  const used = new Set<string>();
  for (const c of usedColors) {
    if (c) used.add(c.toLowerCase());
  }
  // 1) Cerca primo colore libero nella palette
  for (const c of palette) {
    if (!used.has(c.toLowerCase())) return c;
  }
  // 2) Tutti i colori sono usati → ciclo deterministico per evitare ripetizione
  //    immediata con il colore dell'ultimo elemento aggiunto.
  return palette[entityCount % palette.length] ?? palette[0];
}
