---
title: "Un nome lungo in una riga flex va con line-clamp e overflow-wrap anywhere, non con truncate"
author: Hahacactus
date: 2026-11-22
branch: main
cost: { minutes: 16, tokens: 236476 }
id: l-a630eefa
scope: repo
status: active
src: agent
touches:
  - CLAUDE.md
  - src/app/(main)/transactions/page.tsx
  - src/components/ui/select.tsx
  - src/components/transactions/transaction-form.tsx
  - src/components/transactions/transaction-row.tsx
  - src/app/(main)/page.tsx
  - src/components/reports/category-breakdown.tsx
---

## Decided
I nomi di categorie, fornitori e conti nelle righe vanno su due righe al massimo (`line-clamp-2`, o `line-clamp-1` dove ci sta una riga sola) con `[overflow-wrap:anywhere]`, non con `truncate`.

## Tried and ruled out
- `truncate` + `min-w-0`: la riga flex prende come larghezza minima il nome intero (white-space nowrap) anche con `min-w-0` sull'elemento; dentro una griglia a una colonna o una card la scheda si allargava e la pagina intera scorreva di lato (Home «Spese per categoria», Report con le categorie aperte).
- `break-words`: non abbassa la larghezza minima; solo `anywhere` lo fa. Nel modulo del movimento la casella della categoria spingeva fuori lente e «+» a 246 px.

## Watch out
Per trovare il colpevole: dare `width: min-content` a ogni elemento e cercare quello che supera la larghezza vera. `scrollWidth` della pagina dice solo che c'è.

In the code: src/components/ui/select.tsx (trigger e tendina), transaction-row.tsx (CategoryChip), app/(main)/page.tsx, components/reports/*.
