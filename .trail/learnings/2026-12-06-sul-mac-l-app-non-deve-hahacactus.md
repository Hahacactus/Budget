---
title: "Sul Mac l'app non deve reagire alla tastiera: WebKit restringeva la parte visibile a metà schermo"
author: Hahacactus
date: 2026-12-06
branch: main
cost: { minutes: 3, tokens: 47311 }
id: l-7a5220a5
scope: repo
status: active
src: agent
touches:
  - ios/App/App/MainViewController.swift
  - src/components/native/keyboard-sync.tsx
---

## Decided
Nell'app per iPad sul Mac WebKit riceveva gli avvisi della tastiera dell'iPad (che lì non c'è) e `visualViewport` scendeva a circa metà finestra. La finestra del movimento, che si centra e si limita alla parte visibile, finiva schiacciata in alto e tagliata sopra e sotto, spesso dopo la lente (foto di un utente con la 1.1, 6 dicembre). Sul Mac si tolgono a WebKit gli avvisi della tastiera, come sull'iPhone, e la pagina non ascolta più `visualViewport` (`__bbNativeKeyboard`); nessun avviso viene passato alla pagina, così la tastiera vale sempre zero.

## Watch out
La causa viene dalla forma della foto: finestra alta quanto metà schermo, centrata in alto, come vuole il codice della 1.1 (`--vv-h`). Non è stata riprodotta su un Mac. Togliere la barra della tastiera (4 novembre) non bastava.

In the code: ios/App/App/MainViewController.swift detachWebKitFromKeyboard (chiamata sia sul Mac sia da takeOverKeyboard); src/components/native/keyboard-sync.tsx.
