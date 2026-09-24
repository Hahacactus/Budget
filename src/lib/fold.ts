// =============================================================================
// fold.ts — l'iPhone Duo semi-piegato: dove passa la piega.
// =============================================================================
// Deciso il 24 settembre: col Duo tenuto «a libro» le finestre si aprono nella
// metà DESTRA, dalla parte dei comandi, e non a cavallo della piega. Il resto
// della pagina resta com'è: lo scorrimento può attraversarla.
//
// La piega la dice il plugin nativo `Fold` (FoldPlugin.swift, lato web in
// fold-sync.tsx); qui diventa `data-fold="split"` + `--fold-end` su <html>, e
// la regola `[data-fold-aware]` di globals.css sposta le finestre.
// =============================================================================

export type FoldState =
  | { split: false }
  | { split: true; start: number; end: number };

export function applyFold(state: FoldState): void {
  const root = document.documentElement;
  if (state.split) {
    root.setAttribute("data-fold", "split");
    root.style.setProperty("--fold-end", `${state.end}px`);
  } else {
    root.removeAttribute("data-fold");
    root.style.removeProperty("--fold-end");
  }
}
