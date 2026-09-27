/** L'articolo italiano davanti a un numero scritto in cifre. Si elide davanti a
 *  ciò che si legge con una vocale — uno, otto, undici, ottanta…, ottocento… —
 *  quindi «l'80%», «l'11%», «l'8,5%», ma «il 100%», «il 18%». Esatto fino a
 *  999, che basta per le percentuali. */
export function itArticle(n: number): string {
  const i = Math.trunc(Math.abs(n));
  return i === 1 || i === 11 || String(i).startsWith("8") ? "l'" : "il ";
}
