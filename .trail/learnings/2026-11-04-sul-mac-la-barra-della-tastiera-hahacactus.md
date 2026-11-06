---
title: "Sul Mac la barra della tastiera fa perdere i clic: tolta solo lì"
author: Hahacactus
date: 2026-11-04
branch: main
cost: { minutes: 1, tokens: 1243 }
id: l-262d7743
scope: repo
status: active
src: agent
touches:
  - ios/App/App/MainViewController.swift
---

## Decided
Nell'app per iPad sul Mac, mettere il cursore in un campo fa comparire in fondo la barra della tastiera: la pagina si alza. Tolta solo sul Mac, because il clic successivo toglie il cursore, la barra sparisce, la pagina torna giù sotto il mouse e il clic va perso (✕ e voci della lente da premere due volte). I bottoni vicini ai campi non rubano il cursore, otherwise la finestra si sposta anche dove la barra resta.

## Watch out
Non toglierla sull'iPhone, because lì il «Fine» serve a chiudere la tastiera. La data dei movimenti sovrapposta sul Mac non è stata riprodotta nel browser: sembra un difetto di disegno di WebKit, quindi la lista non è stata toccata.

In the code: ios/App/App/MainViewController.swift hideKeyboardBarOnMac (sottoclasse al volo di WKContentView, come il plugin Keyboard di Capacitor); onMouseDown preventDefault in ui/dialog.tsx (✕) e ui/search-picker.tsx (voci).
