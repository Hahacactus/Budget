---
name: prove-browser
description: Provare l'interfaccia di BudgetBase senza simulatore — il bundle `out/` servito nel browser come lo vede l'app, a larghezze strette (246 px), col testo di sistema grande, safe area, tastiera simulata, tema scuro, IT/EN. Usala per verificare layout, sovrapposizioni o screenshot prima di consegnare una modifica visiva.
---

# Prove nel browser

Il simulatore di Claude non si aggancia e quello del Duo satura il Mac: le
disposizioni si provano nel browser. «Si corregge su una prova, non su una
deduzione».

## Come

1. `npm run build:native` (bundle statico in `out/`).
2. Servire `out/` come lo vede l'app iOS: finto bridge Capacitor, modalità
   solo locale, safe area al posto di `env()`. Il modello da copiare è
   `scripts/store-screenshots.mjs` (Chrome via DevTools Protocol, dimensioni
   emulate). `dev-local` non parte dal disco esterno (getcwd negato).
3. Guardare con il browser integrato o con screenshot CDP.

## Cosa cercare

- **Ogni schermata deve reggere 246 px di larghezza**: col testo di sistema al
  massimo (scala 1,35) un iPhone da 375 pt diventa largo 278 px, un Android
  piccolo 246. Cercare elementi **e contenitori che scorrono** più larghi dello
  schermo (`scrollWidth > clientWidth`), non solo ciò che esce dalla pagina.
- Colpevoli già trovati: bottoni che non vanno a capo, colonne `1fr` allargate
  da una stringa lunga (serve `minmax(0,1fr)`), targhette senza `min-w-0`.
- Altezze basse: iPhone SE in orizzontale, testo grande, Duo esterno 466×678.
- Tema scuro e inglese: le stringhe EN sono spesso più lunghe.
- Il bottone principale del benvenuto resta visibile senza scorrere.

## Trucchi

- **Tastiera**: ridefinire `height`/`offsetTop` di `window.visualViewport` e
  mandare un evento `resize` (è ciò che legge `KeyboardSync`).
- **Testo grande**: `window.__bbTextScale = 1.35; __bbApplyTextScale()` (vedi
  `src/lib/text-scale.ts`).
- **Safe area asimmetriche**: provare anche sinistra ≠ destra (Dynamic Island di
  lato in orizzontale, barra verticale del Duo a destra).
- **Duo**: `data-nav="right"` su `<html>` simula la barra a destra;
  `data-fold="split"` + `--fold-end` il semi-piegato.
- Un link interno cliccato naviga via e blocca lo script: fare `EVAL` sulla
  pagina invece di cliccare link.
- Gli screenshot per gli store: `node scripts/store-screenshots.mjs` dopo
  `build:native`.
