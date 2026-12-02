---
title: "La finestra del movimento si corregge e si riordina, non si riscrive da capo"
author: Hahacactus
date: 2026-12-02
branch: main
cost: { minutes: 17, tokens: 158772 }
id: l-34206895
scope: repo
status: active
src: agent
touches:
  - src/components/transactions/quick-create.tsx
  - src/components/transactions/transaction-form.tsx
  - scripts/test-tx-dialog.mjs
  - src/components/transactions/use-quick-create.ts
  - src/components/transactions/add-transaction-dialog.tsx
---

## Decided
Il 2 dicembre l'utente ha scelto di correggere e riordinare la finestra del movimento invece di riscriverla: correzioni puntuali, le due finestre del «+» spostate in un file loro e semplificate, e una prova automatica in Chrome che la apre stretta col testo grande. Ha anche scelto di portare su main le correzioni della revisione del 25 ottobre, dopo averle ricontrollate.

## Tried and ruled out
Riscrivere da capo tutto il modulo (circa 1.800 righe): dentro ci sono una ventina di difese contro problemi già pagati (tastiera dell'iPhone, chiusure da sole, Mac, tutorial), e una riscrittura le avrebbe fatte tornare come bug nuovi da riprovare sul telefono.

## Watch out
Il bug segnalato da un utente (con un nome lungo il «+» usciva a destra e al tocco la finestra scorreva di lato) era già corretto nel codice dal 22 novembre: c'era solo nella build 39 dello store. `overflow-x-hidden` non impedisce che la finestra scorra verso un elemento che prende il focus. Prima di correggere un bug segnalato, controllare quale build ha chi lo segnala.

In the code:
- src/components/transactions/quick-create.tsx (le finestre del «+»)
- scripts/test-tx-dialog.mjs (dopo `npm run build:native`; fallisce sulla build 39, passa dalla 40)
