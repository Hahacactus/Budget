// =============================================================================
// nav-side.ts — da che lato stanno i comandi di navigazione dell'app.
// =============================================================================
// Sull'iPhone Duo iOS 27.1 mette status bar e navigazione delle app su un LATO
// dello schermo — sullo schermo esterno a destra, sotto il pollice — e l'app ci
// sposta i suoi: ☰ e menu da chiuso, barra laterale da aperto. Ovunque altrove
// (iPhone normali, iPad, Mac, web, Android) restano a sinistra.
//
// Il lato lo dice il plugin nativo `VerticalBar` (VerticalBarPlugin.swift, lato
// web in nav-side-sync.tsx), che legge `UITraitCollection.verticalBarEdge`. La
// pagina lo riceve come attributo `data-nav="right"` su <html>, e Tailwind lo
// legge con la variante `nav-r:`. Modulo puro: lo importa anche il root layout.
//
// ⚠️ L'attributo si mette PRIMA del primo disegno (NAV_SIDE_INIT_SCRIPT, dal
// valore ricordato): il plugin risponde dopo l'idratazione, e senza il ricordo
// la navigazione comparirebbe a sinistra per poi saltare a destra a ogni avvio.
// =============================================================================

/** Lato FISICO della barra verticale del sistema; "none" dove non c'è. */
export type VerticalBarEdge = "left" | "right" | "none";
export type NavSide = "left" | "right";

export const NAV_SIDE_KEY = "familyvault.navside";

/** La regola, pura: i comandi vanno dal lato della barra del sistema, e dove
 *  la barra non c'è restano a sinistra come sempre. */
export function navSideFor(edge: VerticalBarEdge): NavSide {
  return edge === "right" ? "right" : "left";
}

/** Inline nel <head>, prima di React: rimette il lato dell'ultima volta. */
export const NAV_SIDE_INIT_SCRIPT = `(function(){try{if(localStorage.getItem('${NAV_SIDE_KEY}')==='right')document.documentElement.setAttribute('data-nav','right');}catch(e){}})();`;

export function applyNavSide(side: NavSide): void {
  const root = document.documentElement;
  if (side === "right") root.setAttribute("data-nav", "right");
  else root.removeAttribute("data-nav");
  try {
    if (side === "right") localStorage.setItem(NAV_SIDE_KEY, "right");
    else localStorage.removeItem(NAV_SIDE_KEY);
  } catch {
    /* senza memoria si ricalcola al prossimo avvio */
  }
}

/** Letto al momento del gesto, non in uno stato React: un tocco non aspetta
 *  un render. */
export function isNavRight(): boolean {
  return document.documentElement.getAttribute("data-nav") === "right";
}
