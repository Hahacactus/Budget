---
title: "Le sagome di caricamento compaiono solo se l'apertura supera i 400 millisecondi"
author: Hahacactus
date: 2026-12-04
branch: main
cost: { minutes: 9, tokens: 241683 }
id: l-1cb85371
scope: repo
status: active
src: agent
touches:
  - CLAUDE.md
  - src/app/(main)/page.tsx
  - src/app/(main)/settings/page.tsx
  - src/app/(main)/sharing/gruppo/page.tsx
  - src/app/(main)/sharing/page.tsx
  - src/components/layout/page-skeleton.tsx
  - src/components/layout/topbar.tsx
  - src/components/native/auth-gate.tsx
  - src/components/native/keys-locked-gate.tsx
  - src/components/settings/sections.tsx
---

## Decided
Le sagome compaiono solo dopo 400 ms dall'apertura della pagina, because a ogni avvio rapido scattavano per un istante e all'utente sembravano un difetto (4 dicembre). Passata la soglia compaiono subito e senza dissolvenza, otherwise la sagoma dell'avvio che lascia il posto a quella dello store lampeggerebbe.

## Tried and ruled out
- Ritardo con un timer JavaScript nell'AuthGate: scartato because la prima sagoma sta nell'HTML e si disegna prima che il JavaScript arrivi; serve un ritardo in CSS (animation-delay), che vale anche senza JS.

## Watch out
- La soglia sta in due posti, CSS e AuthGate (400 ms): vanno cambiati insieme, otherwise le sagome nuove dopo l'avvio restano nascoste o compaiono troppo presto.
- `performance.now()` conta dall'apertura della pagina, non dall'arrivo del JS: è la misura giusta perché coincide con l'inizio dell'animazione CSS.
- Per misurare la sagoma con getComputedStyle non usare il primo `.skeleton-delayed`: è la barra laterale, display:none sul telefono, e risulta opacità 1 because un elemento nascosto non anima.

In the code: src/app/globals.css (.skeleton, .skeleton-delayed, html.fv-sk-now, --fv-sk-delay 400ms), src/components/native/auth-gate.tsx (setTimeout 400 - performance.now() → classe fv-sk-now), layout/page-skeleton.tsx (skeleton-delayed su PageSkeleton e sulla barra di AppShellSkeleton). Prova: build:native, Chrome CDP con JS spento, opacità di `.skeleton-delayed[aria-busy]` a 150/300/550 ms → 0, 0, ~0.8.
