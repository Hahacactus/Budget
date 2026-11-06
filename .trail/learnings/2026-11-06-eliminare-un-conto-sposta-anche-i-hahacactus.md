---
title: "Eliminare un conto sposta anche i ricorrenti, e moveTo non può mai mancare"
author: Hahacactus
date: 2026-11-06
branch: main
cost: { minutes: 1, tokens: 880 }
id: l-f1bfc262
scope: repo
status: active
src: agent
touches:
  - src/lib/storage/supabase.ts
  - src/lib/storage/local.ts
---

## Decided
Moving recurring rules together with an account, because otherwise the ON DELETE CASCADE on recurring_rules deletes them and a subscription silently stops.

## Watch out
moveTo is required in the Repository, because undefined becomes null in the JSON sync queue, and null means deleting the transactions.

In the code: src/lib/storage/supabase.ts deleteAccount, src/lib/storage/local.ts deleteAccount.
