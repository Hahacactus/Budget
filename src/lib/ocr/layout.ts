// Ricostruzione delle RIGHE dello scontrino dai bounding box dell'OCR.
//
// Perché serve: Apple Vision restituisce un'osservazione per FRAMMENTO di testo,
// non per riga logica. Su uno scontrino a colonne (etichetta a sinistra, prezzo
// a destra) "IN Totale EURO" e il suo "9,30" finiscono in osservazioni DIVERSE,
// e spesso Vision spezza pure euro e centesimi ("9" + "30"). Serializzando le
// osservazioni in righe di testo si PERDE l'associazione etichetta↔prezzo, e il
// parser finiva per prendere un subtotale o il prezzo di un singolo articolo.
//
// Soluzione (come legge un umano): raggruppa le osservazioni per RIGA reale
// (stessa Y, con tolleranza), ordina ogni riga per X e le riunisce — così
// "IN Totale EURO ... 9,30" torna una riga sola.
//
// Il TOTALE però NON si estrae da questo testo: vive in parse.ts
// (extractTotalFromWords) direttamente sui box — il clustering globale può
// incollare righe adiacenti su fogli stropicciati (bug "30,30 €"). Questo
// file resta PURO e senza import (i fixture lo caricano direttamente).

export interface OcrWord {
  text: string;
  /** Centro orizzontale, normalizzato [0,1]. */
  x: number;
  /** Bordo superiore dal top, normalizzato [0,1]. */
  y: number;
  /** Larghezza normalizzata [0,1]. */
  w: number;
  /** Altezza normalizzata [0,1]. */
  h: number;
}

/** Unisce euro e centesimi spezzati dall'OCR sulla stessa riga ricostruita:
 *  "9 • 30" / "9 30" / "1. 30" → "9.30" / "1.30". Il negative-lookahead `(?!\d)`
 *  protegge i run lunghi (telefoni, P.IVA, codici documento) dal merge.
 *  GUARDIE (bug "totale 2026,10 €" dal Mc): mai fondere dentro date/orari/codici —
 *  se subito PRIMA c'è una cifra, "/" o "-" ("19/07/2026 10:00" → il "026 10"
 *  è un pezzo dell'anno, non un prezzo) o subito DOPO c'è ":" (orario), si
 *  lascia tutto com'è. Controllo manuale sul carattere adiacente (niente
 *  lookbehind: compatibilità WebView). */
export function mergeSplitCurrency(line: string): string {
  const guarded = (m: string, a: string, b: string, offset: number, whole: string): string => {
    const before = offset > 0 ? whole[offset - 1] : "";
    const after = whole[offset + m.length] ?? "";
    if (/[\d/\-]/.test(before)) return m;
    if (after === ":") return m;
    return `${a}.${b}`;
  };
  return line
    .replace(/(\d{1,3})\s*[•·.,]\s*(\d{2})(?!\d)/g, guarded)
    .replace(/(\d{1,3})\s+(\d{2})(?!\d)/g, guarded);
}

/** Ricostruisce il testo raggruppando le osservazioni per riga (cluster per Y),
 *  ordinandole per X e unendole. Ritorna un testo multi-riga pronto per il
 *  parser. Se i box mancano/sono degeneri, si comporta come un semplice join. */
export function reconstructText(words: OcrWord[]): string {
  const items = words.filter((w) => (w.text ?? "").trim().length > 0);
  if (!items.length) return "";

  // Tolleranza di clustering ≈ 60% dell'altezza mediana del testo: due frammenti
  // sono sulla STESSA riga se i loro centri verticali distano meno di così.
  const heights = items.map((w) => w.h).filter((h) => h > 0).sort((a, b) => a - b);
  const medianH = heights.length ? heights[Math.floor(heights.length / 2)] : 0.012;
  const tol = Math.min(0.02, Math.max(0.005, medianH * 0.6));

  const withCenter = items
    .map((w) => ({ ...w, cy: w.y + w.h / 2 }))
    .sort((a, b) => a.cy - b.cy);

  // Cluster greedy per centro-Y: la media del cluster si aggiorna man mano.
  const clusters: { cy: number; n: number; items: typeof withCenter }[] = [];
  for (const w of withCenter) {
    const c = clusters.find((c) => Math.abs(c.cy - w.cy) <= tol);
    if (c) {
      c.cy = (c.cy * c.n + w.cy) / (c.n + 1);
      c.n += 1;
      c.items.push(w);
    } else {
      clusters.push({ cy: w.cy, n: 1, items: [w] });
    }
  }

  return clusters
    .sort((a, b) => a.cy - b.cy)
    .map((c) =>
      mergeSplitCurrency(
        c.items
          .sort((a, b) => a.x - b.x)
          .map((i) => i.text.trim())
          .join(" ")
          .replace(/\s{2,}/g, " ")
          .trim()
      )
    )
    .join("\n");
}

