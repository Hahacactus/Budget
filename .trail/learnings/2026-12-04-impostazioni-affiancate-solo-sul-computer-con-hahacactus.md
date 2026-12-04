---
title: "Impostazioni affiancate solo sul computer con schermo grande, telefono e iPad una pagina alla volta"
author: Hahacactus
date: 2026-12-04
branch: main
cost: { minutes: 9, tokens: 63472 }
id: l-2e2d1a0b
scope: repo
status: active
src: agent
touches:
  - CLAUDE.md
  - src/app/(main)/settings/layout.tsx
  - src/app/(main)/settings/page.tsx
  - src/app/globals.css
  - src/components/layout/page-skeleton.tsx
  - src/components/native/auth-gate.tsx
  - src/components/settings/section-page.tsx
  - src/components/settings/settings-index.tsx
  - src/lib/desktop.ts
  - src/lib/i18n/dictionaries.ts
---

## Decided
Il 4 dicembre l'utente ha chiesto che sul computer, se c'è spazio, la sezione delle Impostazioni si apra accanto all'elenco. Ad agosto aveva bocciato le due colonne «né su iPhone né su iPad»: quella scelta resta per telefono e tablet, because è lì che l'aveva data. Si affianca solo se ci stanno l'elenco (24rem) e la sezione alla sua misura piena (42rem), because l'utente vuole che niente venga mai compresso.

## Tried and ruled out
- Decidere con JavaScript (isDesktop dopo il montaggio, misura della finestra): scartato because il primo disegno sarebbe a una colonna e poi scatterebbe a due. Si decide in CSS: attributo `data-desktop` su <html> messo dallo script di avvio prima del primo disegno, più una container query.
- Media query in px: scartata because col testo più grande le colonne crescono in rem e la soglia in px le stringerebbe.

## Watch out
- L'elenco sta nel layout delle Impostazioni, non nella pagina: così resta montato e fermo cambiando sezione. Chi rimette l'elenco nella pagina reintroduce lo scatto.
- Per provarlo nel browser serve `data-desktop` su <html> e una finestra larga (≥ ~1400 px con la barra laterale); senza, si vede solo il comportamento del telefono.

In the code: src/app/(main)/settings/layout.tsx, src/components/settings/settings-index.tsx, src/app/(main)/settings/page.tsx (segnaposto), globals.css `.settings-split*` (@container min-width 68rem, colonne 24rem + 1fr), src/lib/desktop.ts DESKTOP_INIT_SCRIPT (data-desktop), BackToSettings nascosto con `settings-split-hide`.
