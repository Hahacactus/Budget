---
title: "Un'occorrenza di un ricorrente eliminata o spostata si segna sulla regola, sennò rinasce"
author: Hahacactus
date: 2026-12-04
branch: main
cost: { minutes: 6, tokens: 117286 }
id: l-307c4870
scope: repo
status: active
src: agent
touches:
  - supabase_recurring_skipped_dates.sql
  - src/lib/recurring-rules.ts
  - src/lib/store.tsx
  - src/lib/groups/scope-context.tsx
  - scripts/test-recurring-rules.sh
---

## Decided
Il motore dei ricorrenti è senza stato: ricrea ogni data della cadenza che non trova fra i movimenti. Per questo un'occorrenza eliminata («Solo questo») o spostata a un altro giorno ricompariva al caricamento successivo: per l'utente «il movimento non si elimina». Il 4 dicembre (segnalazione di un utente: ricorrente partito di mercoledì, spostato a giovedì, il mercoledì tornava sempre) l'utente ha scelto di far ricordare alla regola le date saltate, in una colonna nuova cifrata. Non era un problema del server.

## Tried and ruled out
Generare solo le date dopo l'ultima occorrenza esistente: niente database, ma eliminare proprio l'ultima la faceva rinascere.

## Watch out
La data saltata va scritta PRIMA di eliminare o spostare la riga: un caricamento in mezzo la ricreerebbe. Le build vecchie (fino alla 39) ignorano la colonna e continuano a ricrearle. La migrazione va applicata prima di pubblicare la build che scrive la colonna.

In the code: `withSkippedDates` in src/lib/recurring-rules.ts; `skipOccurrences` in src/lib/store.tsx; `skipSharedOccurrences` in src/lib/groups/scope-context.tsx; colonna `skipped_dates` e `fv_group_skip_recurring_dates` in supabase_recurring_skipped_dates.sql; prova in scripts/test-recurring-rules.sh.
