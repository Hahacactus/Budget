---
title: "Ciò che carica mostra la sagoma esatta della pagina che arriva, non una forma generica"
author: Hahacactus
date: 2026-12-04
branch: main
cost: { minutes: 1, tokens: 1819 }
id: l-696287b5
scope: repo
status: active
src: agent
touches:
  - src/components/layout/page-skeleton.tsx
---

## Decided
Mentre una pagina carica si vede la SUA sagoma (stessi riquadri, bottoni e righe negli stessi punti della pagina vera), because così quando arrivano i dati niente salta e si capisce subito cosa sta arrivando. Niente scritte «caricamento» né rotelline, because l'utente le ha chieste via esplicitamente.

## Tried and ruled out
- Una sagoma generica uguale per tutte le pagine: rifiutata dall'utente («non cose a caso»), because non somigliava alla pagina e al suo arrivo tutto si spostava.
- Avvio in Rust: scartato because non accorcia nulla; il tempo se ne andava nel JavaScript del WebView (2,4 MB → 1,5 MB togliendo Excel e grafici dall'avvio) e nello schermo vuoto prima del primo disegno.

## Watch out
- La sagoma dell'avvio sta nell'HTML pre-renderizzato, una per pagina: niente hook né localStorage dentro, otherwise il primo disegno non combacia con l'HTML (hydration mismatch).
- Nell'app `usePathname()` chiude con la barra: confrontare con `routePath()`, otherwise la pagina non si riconosce (il selettore del conto spariva da Movimenti, Budget e Report).
- Chi cambia molto una pagina aggiorna anche la sua sagoma, because è disegnata a mano su quella.

In the code: src/components/layout/page-skeleton.tsx (PageSkeleton, AppShellSkeleton), auth-gate.tsx, keys-locked-gate.tsx, lib/utils.ts routePath. Confronto: build:native, Chrome via CDP con JavaScript spento = la sagoma.
