---
title: "Tutorial di 4 passi, menu insegnato una volta e notifiche chieste alla fine"
author: Hahacactus
date: 2026-11-04
branch: main
cost: { minutes: 12, tokens: 114247 }
id: l-b5b02c0f
scope: repo
status: active
src: agent
touches:
  - src/lib/onboarding/steps.ts
  - scripts/test-onboarding-steps.ts
  - src/components/onboarding/tour-provider.tsx
  - src/lib/notifications/notify.ts
  - docs/play-store-setup.md
  - docs/windows-store-setup.md
---

## Decided
Il tutorial ha 4 passi: conti, categorie, fornitori, primo movimento, in quest'ordine (scelta dell'utente, 4 novembre 2026). Lo trovavano troppo lungo e i testi non li leggeva nessuno. Il menu si insegna solo al primo passo; dal secondo l'app porta da sola alla pagina del passo, una volta per passo: se poi l'utente se ne va, tornano le indicazioni del menu. Finito il tutorial compare subito la richiesta di Apple per le notifiche, ma solo se il telefono non l'ha mai chiesta, così chi lo rivede non se le ritrova accese. Testi corti, più grandi e scuri, con «Passo N di 4».

## Tried and ruled out
- Tenere 6 passi (con scansione e notifiche): troppo lungo, circa 18 fumetti.
- Il passo notifiche dentro le Impostazioni: costringeva ad andarci; l'utente vuole la richiesta a fine tutorial.
- Togliere del tutto l'insegnamento del menu: scartato, si insegna una volta.

## Watch out
L'utente non è convinto del cambio di pagina automatico: deve restare facile tornare indietro.

In the code: steps in src/lib/onboarding/steps.ts (test: node scripts/test-onboarding-steps.ts); costante MENU_OGNI_PASSO in src/components/onboarding/tour-provider.tsx (true = menu a ogni passo, come prima); permesso in enableNotificationsFromTour (src/lib/notifications/notify.ts), che controlla checkPermissions == "prompt".
