---
title: "Il riquadro del tutorial si muove con un ciclo per fotogramma, non con transizioni CSS"
author: Hahacactus
date: 2026-11-04
branch: main
cost: { minutes: 108, tokens: 2504920 }
id: l-4f883031
scope: repo
status: active
src: agent
touches:
  - CLAUDE.md
  - docs/app-store-listing.md
  - public/sitemap.xml
  - "src/app/(public)/[lang]/layout.tsx"
  - "src/app/(public)/[lang]/support/page.tsx"
  - worker/index.mjs
  - docs/come-fare-una-build.md
  - ios/App/App.xcodeproj/project.pbxproj
  - src/app/(main)/accounts/page.tsx
  - src/app/globals.css
---

## Decided
Anello, freccia e fumetto del tutorial li muove un ciclo requestAnimationFrame che scrive transform e misure direttamente sugli elementi. Un salto verso un bersaglio nuovo diventa un viaggio con partenza e arrivo dolci (circa 300-570 ms) verso la posizione viva del bersaglio. Un moto continuo, come lo scorrimento della pagina o una finestra che si apre, viene seguito subito. Tra due passi la nuova CoachMark riparte dall'ultima posizione mostrata, se risale a meno di 1,5 secondi prima.

## Tried and ruled out
Le transizioni CSS su top/left con setState a ogni fotogramma. La transizione ripartiva 60 volte al secondo, inseguiva in ritardo e arrivava a scatti. In più, quando il bersaglio spariva tra un passo e l'altro, il riquadro si smontava e ricompariva altrove («si teletrasporta»).

## Watch out
Ping e rimbalzo usano anch'essi transform: vanno su un elemento interno, mentre il moto sta sul contenitore. Se il passaggio a una pagina nuova torna a saltare, controllare che un fotogramma con bersaglio assente non azzeri la posizione mostrata.

In the code: src/components/onboarding/coach-mark.tsx (classe Follower, variabile `last`, JUMP = 48 px). Verificato nel browser: lo spostamento per fotogramma va da 1 a 48 px e torna a 1, senza salti.
