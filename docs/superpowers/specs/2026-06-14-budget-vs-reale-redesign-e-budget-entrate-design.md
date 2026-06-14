# Budget vs Reale — redesign + Budget Entrate

> Data: 2026-06-14 · Progetto: Budget_Famiglia / iVault
> Stato: APPROVATO (design verbale dall'utente), nessuna review gate richiesta.

## Contesto

Due superfici budget oggi:

- **`/budget`** (editor): imposti i budget per categoria/periodo/conto. Già
  accordion padre→figli; il padre **aggrega** la spesa dei figli. **Solo uscite**
  (`store.categories.filter(c => c.kind === "expense")`).
- **`/reports` → scheda "Budget vs Reale"**: vista read-only. Usa
  `getBudgetVsActual`, che conta lo "speso" di una categoria **solo dai movimenti
  taggati direttamente** su di essa → grafico a barre piatto (`BudgetBars`).
  **Solo uscite** (hardcoded `t.kind === "expense"`).

## Problema 1 — "speso 0 sul padre" (scheda Report)

Budget sul padre + movimenti solo sui figli → la scheda Report mostra **speso 0**
sul padre, perché `getBudgetVsActual` non aggrega i figli. Inoltre è un grafico a
barre senza i "menù a tendina" del resto dell'app.

### Soluzione
Riprogettare la scheda Report come **accordion padre/figli read-only** (riusa il
linguaggio visivo dell'editor, NON il suo codice editabile → editor intatto).

- **Padre**: `speso = diretto + Σ figli`, `budget effettivo = budget diretto padre
  + Σ budget diretti figli` (stessa semantica dell'editor, con derivazione
  yearly→quarterly→monthly già presente). Riga "Speso €X di €Y", barra, badge %.
  Chevron per espandere.
- **Figlio** (espanso):
  - **ha budget proprio** (diretto o derivato) → confronto pieno "Speso €a di €b".
  - **niente budget proprio ma il padre ha budget** → mostra SOLO la **% del budget
    del padre** consumata da quella sottocategoria (`figlioSpeso / budgetEffettivoPadre`),
    stile neutro per distinguerla da un budget proprio.
  - niente budget né su figlio né su padre → "—".
- Card riepilogo in cima mantenute, ora alimentate dai **padri aggregati**.

## Problema 2 — Budget Entrate

Aggiungere budget per le entrate, "esattamente come per le uscite". Richiede sia
l'editor (per impostarli) sia il Report (per vederli). Nessuna modifica al DB: un
`BudgetEntry` punta già a una `categoryId`; basta che sia di tipo income.

### Soluzione
Toggle **`Uscite | Entrate`** (stile tab) in **entrambe** le viste, che commuta
l'intera lista + card. L'editor resta strutturalmente identico, solo
parametrizzato per `kind`. Stato persistito in `UIStateContext`
(`budget.kind`, `reports.budgetKind`, default `"expense"`).

## Colori (entrate invertite)

Coloring `kind`-aware condiviso (unica fonte per tint+badge, usata da editor e
report):

- **Uscite** (invariate): `ratio>1` rosso; `ratio>0.85` giallo; altrimenti verde.
- **Entrate** (specchio): `ratio>=1` verde (target raggiunto/superato);
  `0.85<ratio<1` giallo; `ratio<=0.85` rosso.
- Barra sempre cap 100%. Per income piena/verde ≥100% = "obiettivo raggiunto".

Card riepilogo:
- Uscite: "In sforamento" (`ratio>1`) + "Vicine al limite" (`0.85<ratio<=1`).
- Entrate: "Sotto il previsto" (`ratio<1`, peggiori prima) + "Obiettivo superato"
  (`ratio>=1`).

## Modello dati / analytics

Nuova `getBudgetVsActualTree(transactions, categories, budgets, periodKey,
accountId, period, kind)` in `src/lib/analytics/budget.ts` → array di nodi padre
con figli annidati:

```ts
interface BudgetVsActualChild {
  categoryId; name; color;
  budget; actual; ratio; derivedFrom?;
  hasOwnBudget: boolean;
  pctOfParentBudget?: number; // solo se !hasOwnBudget && budget padre > 0
}
interface BudgetVsActualParent {
  categoryId; name; color;
  directBudget; effectiveBudget; directActual; totalActual;
  ratio; derived: boolean;
  children: BudgetVsActualChild[];
}
```

Riusa `getParentPeriodKeys`, `inScope`, `inBudgetScope` esistenti. Include un
padre se `effectiveBudget > 0` (cioè ha budget proprio o su un figlio).

## File

**Nuovi:**
- `src/components/reports/budget-vs-actual-list.tsx` — accordion read-only kind-aware.
- (funzione tree in `analytics/budget.ts`).

**Modificati:**
- `src/lib/ui-state-context.tsx` — `+budget.kind`, `+reports.budgetKind`.
- `src/lib/analytics/budget.ts` + `index.ts` (barrel).
- `src/app/(main)/budget/budget-helpers.ts` — coloring kind-aware + badge helper.
- `src/app/(main)/budget/use-budget-data.ts` — param `kind`.
- `src/app/(main)/budget/page.tsx` — toggle Uscite|Entrate, copy/card kind-aware.
- `src/components/budget/category-budget-row.tsx` — `kind` per colori.
- `src/app/(main)/reports/page.tsx` — toggle + nuovo accordion + card adattate.

**Rimossi (dead code post-migrazione):**
- `getBudgetVsActual` (+ `BudgetVsActual`) — usato solo dal Report.
- `src/components/charts/budget-bars.tsx` — usato solo dal Report.

## Vincolo invariante
Zero regressioni sul flusso **uscite** dell'editor (l'utente lo usa già). Le
uscite devono rendere identiche a prima.

## Validazione
Per componente: `node_modules/.bin/tsc --noEmit -p .` + `npm run build`; sanity
script standalone sulla matematica della funzione tree (pura); review strutturale
no-regression uscite. Delego l'implementazione a worker dedicati, valido ogni
componente prima di unificare, commit per fase. Deploy su Vercel a fine lavoro.
