# Investimenti — Piano 2: UI + Integrazione — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Costruire le pagine Investimenti (lista, dettaglio portafoglio, dettaglio asset), il form buy/sell, il grafico con marker, e integrare la feature nel resto dell'app (esclusione analytics, card dashboard, badge nei Movimenti, i18n, docs).

**Architecture:** Pagine client-side che leggono `useStore()` e derivano le holding con `src/lib/investments/holdings.ts`. Prezzi live dal client `src/lib/market/client.ts` (fetch on mount → `store.applyQuotes`). Grafico recharts con `ReferenceDot` per le operazioni. La cassa da investimento (`transaction.investmentTxId`) è esclusa dalle analisi di spesa/budget ma non dal saldo.

**Tech Stack:** Next.js 14 App Router (client components), recharts, Radix UI, Tailwind. Verifica: `node_modules/.bin/tsc --noEmit -p .`, `npm run build`, prova manuale.

**Dipende da:** Piano 1 (`2026-07-03-investimenti-1-foundation.md`) COMPLETATO.
**Spec:** `docs/superpowers/specs/2026-07-03-investimenti-design.md`.

**Convenzione di completezza:** codice completo per predicato analytics, i18n, nav, grafico, card dashboard, badge. Per le pagine/form: struttura esatta + wiring esatto (import, chiamate store/analytics/market) + «rispecchia `<file>`» per lo stile Tailwind di dettaglio. Nessun placeholder vago.

---

## File Structure (Piano 2)

| File | Azione | Responsabilità |
|---|---|---|
| `src/lib/analytics/pending.ts` | modifica | `isInvestmentCash(t)` predicato condiviso |
| `src/lib/analytics/summaries.ts` | modifica | Esclusione cassa investimento da month/period summary (NON da balance) |
| `src/lib/analytics/categories.ts` | modifica | Esclusione dai breakdown categoria |
| `src/lib/analytics/vendors.ts` | modifica | Esclusione dal breakdown fornitori |
| `src/lib/analytics/budget.ts` | modifica | Esclusione dallo speso effettivo |
| `src/lib/analytics/compare.ts` | modifica | Esclusione dai confronti |
| `src/lib/analytics/index.ts` | modifica | Export `isInvestmentCash` |
| `src/components/layout/nav-items.ts` | modifica | Voce nav Investimenti |
| `src/lib/i18n/dictionaries.ts` | modifica | Chiavi `investments.*` + `nav.investments` (IT+EN) |
| `src/components/investments/new-portfolio-dialog.tsx` | crea | Dialog crea/rinomina portafoglio |
| `src/app/(main)/investments/page.tsx` | crea | Lista portafogli + riepilogo |
| `src/components/investments/holding-row.tsx` | crea | Riga holding |
| `src/app/(main)/investments/[portfolioId]/page.tsx` | crea | Dettaglio portafoglio |
| `src/components/investments/investment-form.tsx` | crea | Form buy/sell (dialog) |
| `src/components/charts/asset-price-chart.tsx` | crea | Grafico prezzo + marker operazioni |
| `src/app/(main)/investments/[portfolioId]/[assetId]/page.tsx` | crea | Dettaglio asset |
| `src/app/(main)/page.tsx` | modifica | Card "Investimenti" in dashboard |
| `src/components/transactions/transaction-row.tsx` | modifica | Badge "Investimento" + riga read-only |
| `CLAUDE.md` | modifica | §3/§11/§15 aggiornate |

---

## Task 1: Predicato di esclusione analytics

**Files:**
- Modify: `src/lib/analytics/pending.ts`
- Modify: `src/lib/analytics/index.ts`

- [ ] **Step 1: Aggiungi il predicato**

In fondo a `src/lib/analytics/pending.ts`:
```ts
import type { Transaction } from "../types";
// (se l'import di Transaction è già presente in cima, NON duplicarlo)

/** True se il movimento è la CASSA di un'operazione di investimento. Questi
 *  movimenti incidono sul saldo del conto ma vanno ESCLUSI dalle analisi di
 *  spesa/budget/categoria (sono trasferimenti verso un asset, non consumo). */
export function isInvestmentCash(t: Transaction): boolean {
  return Boolean(t.investmentTxId);
}
```

- [ ] **Step 2: Esportalo dall'index**

In `src/lib/analytics/index.ts`, aggiorna l'ultima riga:
```ts
export { isPending, isRealized, todayISO, isInvestmentCash } from "./pending";
```

- [ ] **Step 3: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.
```bash
git add src/lib/analytics/pending.ts src/lib/analytics/index.ts
git commit -m "feat(investimenti): predicato isInvestmentCash"
```

---

## Task 2: Escludi la cassa investimento dalle analisi di spesa

**Files:**
- Modify: `src/lib/analytics/summaries.ts`, `categories.ts`, `vendors.ts`, `budget.ts`, `compare.ts`

Regola deterministica: in questi 5 file, **ogni** filtro su transactions che
usa `isRealized(t)` per selezionare entrate/uscite deve diventare
`isRealized(t) && !isInvestmentCash(t) && …`. **Eccezione:** in `summaries.ts`
la funzione `getAccountBalance` NON va toccata (il saldo deve includere la cassa).

- [ ] **Step 1: `summaries.ts`**

Import: aggiungi `isInvestmentCash` all'import da `./pending`.
In `getMonthSummary`, cambia il filtro:
```ts
  const txs = transactions.filter(
    (t) => isRealized(t) && !isInvestmentCash(t) && monthKey(t.date) === key && inScope(t, accountId)
  );
```
In `getPeriodSummary`, cambia il filtro:
```ts
  const txs = transactions.filter(
    (t) => isRealized(t) && !isInvestmentCash(t) && txInPeriod(t.date, period, key) && inScope(t, accountId)
  );
```
**NON** modificare `getAccountBalance`.

- [ ] **Step 2: `categories.ts`, `vendors.ts`, `budget.ts`, `compare.ts`**

In ognuno: aggiungi `isInvestmentCash` all'import da `./pending` (o da `../analytics`
se importano dall'index), e in OGNI filtro su transactions che contiene
`isRealized(t)` aggiungi `&& !isInvestmentCash(t)`.

- [ ] **Step 3: Verifica esaustiva (grep)**

Run:
```bash
grep -rn "isRealized(" src/lib/analytics/{categories,vendors,budget,compare}.ts src/lib/analytics/summaries.ts
```
Expected: OGNI occorrenza in un filtro di selezione spesa è affiancata da
`!isInvestmentCash(t)`, TRANNE `getAccountBalance` in `summaries.ts`.

- [ ] **Step 4: Verifica tipi**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/analytics
git commit -m "feat(investimenti): escludi cassa investimento da spese/budget/categorie"
```

---

## Task 3: Navigazione + chiavi i18n

**Files:**
- Modify: `src/components/layout/nav-items.ts`
- Modify: `src/lib/i18n/dictionaries.ts`

- [ ] **Step 1: Voce nav**

In `nav-items.ts`, aggiungi `LineChart` all'import lucide, e inserisci dopo la
voce Budget:
```ts
  { href: "/investments", key: "nav.investments", label: "Investimenti", icon: LineChart, short: "Invest." },
```

- [ ] **Step 2: Chiavi IT** (nel blocco italiano, vicino alle altre `nav.*`)

```ts
  "nav.investments": "Investimenti",
  "investments.title": "Investimenti",
  "investments.subtitle": "Portafogli, asset e performance",
  "investments.newPortfolio": "Nuovo portafoglio",
  "investments.portfolioName": "Nome portafoglio",
  "investments.portfolioNote": "Note (opzionale)",
  "investments.rename": "Rinomina",
  "investments.deletePortfolio": "Elimina portafoglio",
  "investments.confirmDeletePortfolio": "Eliminare il portafoglio e tutte le sue operazioni? I movimenti di cassa collegati verranno rimossi.",
  "investments.emptyTitle": "Nessun portafoglio",
  "investments.emptyDesc": "Crea il tuo primo portafoglio per iniziare a tracciare gli investimenti.",
  "investments.totalValue": "Valore investito",
  "investments.unrealized": "Non realizzato",
  "investments.realized": "Realizzato",
  "investments.realizedYtd": "Realizzato (da inizio)",
  "investments.assets": "asset",
  "investments.approx": "Valore approssimato: conversione multi-valuta con l'ultimo cambio manuale inserito.",
  "investments.holdings": "Posizioni",
  "investments.asset": "Asset",
  "investments.quantity": "Quantità",
  "investments.avgCost": "Costo medio",
  "investments.price": "Prezzo",
  "investments.value": "Valore",
  "investments.weight": "Peso",
  "investments.registerOp": "Registra operazione",
  "investments.buy": "Acquisto",
  "investments.sell": "Vendita",
  "investments.side": "Operazione",
  "investments.date": "Data",
  "investments.execPrice": "Prezzo di esecuzione",
  "investments.fees": "Commissioni",
  "investments.fxRate": "Cambio (→ valuta base)",
  "investments.cashAccount": "Conto (cassa)",
  "investments.cashPreview": "Importo movimento",
  "investments.searchAsset": "Cerca azione, ETF, crypto…",
  "investments.noResults": "Nessun risultato",
  "investments.noPrice": "Prezzo non disponibile",
  "investments.setManualPrice": "Imposta prezzo manuale",
  "investments.manualPrice": "Prezzo manuale",
  "investments.clearManualPrice": "Usa prezzo live",
  "investments.deleteOp": "Elimina operazione",
  "investments.confirmDeleteOp": "Eliminare questa operazione? Verrà rimosso anche il movimento di cassa collegato.",
  "investments.badge": "Investimento",
  "investments.linkedNote": "Movimento generato da un'operazione di investimento (modificalo dalla sezione Investimenti).",
  "investments.sellExceeds": "La quantità supera quella posseduta ({owned}).",
  "investments.rangeChart": "Andamento",
  "investments.trades": "Operazioni",
  "investments.approxShort": "≈ stima",
```

- [ ] **Step 3: Chiavi EN** (stessa lista nel blocco inglese)

```ts
  "nav.investments": "Investments",
  "investments.title": "Investments",
  "investments.subtitle": "Portfolios, assets and performance",
  "investments.newPortfolio": "New portfolio",
  "investments.portfolioName": "Portfolio name",
  "investments.portfolioNote": "Note (optional)",
  "investments.rename": "Rename",
  "investments.deletePortfolio": "Delete portfolio",
  "investments.confirmDeletePortfolio": "Delete the portfolio and all its operations? Linked cash movements will be removed.",
  "investments.emptyTitle": "No portfolios",
  "investments.emptyDesc": "Create your first portfolio to start tracking investments.",
  "investments.totalValue": "Invested value",
  "investments.unrealized": "Unrealized",
  "investments.realized": "Realized",
  "investments.realizedYtd": "Realized (to date)",
  "investments.assets": "assets",
  "investments.approx": "Approximate value: multi-currency conversion using the last manual FX rate entered.",
  "investments.holdings": "Holdings",
  "investments.asset": "Asset",
  "investments.quantity": "Quantity",
  "investments.avgCost": "Avg cost",
  "investments.price": "Price",
  "investments.value": "Value",
  "investments.weight": "Weight",
  "investments.registerOp": "Record operation",
  "investments.buy": "Buy",
  "investments.sell": "Sell",
  "investments.side": "Operation",
  "investments.date": "Date",
  "investments.execPrice": "Execution price",
  "investments.fees": "Fees",
  "investments.fxRate": "FX rate (→ base currency)",
  "investments.cashAccount": "Account (cash)",
  "investments.cashPreview": "Movement amount",
  "investments.searchAsset": "Search stock, ETF, crypto…",
  "investments.noResults": "No results",
  "investments.noPrice": "Price unavailable",
  "investments.setManualPrice": "Set manual price",
  "investments.manualPrice": "Manual price",
  "investments.clearManualPrice": "Use live price",
  "investments.deleteOp": "Delete operation",
  "investments.confirmDeleteOp": "Delete this operation? The linked cash movement will be removed too.",
  "investments.badge": "Investment",
  "investments.linkedNote": "Movement generated by an investment operation (edit it from the Investments section).",
  "investments.sellExceeds": "Quantity exceeds owned ({owned}).",
  "investments.rangeChart": "Trend",
  "investments.trades": "Operations",
  "investments.approxShort": "≈ est.",
```

- [ ] **Step 4: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0. `npm run build` → ok.
```bash
git add src/components/layout/nav-items.ts src/lib/i18n/dictionaries.ts
git commit -m "feat(investimenti): nav + chiavi i18n IT/EN"
```

---

## Task 4: Dialog nuovo portafoglio

**Files:**
- Create: `src/components/investments/new-portfolio-dialog.tsx`

- [ ] **Step 1: Scrivi** (rispecchia lo stile dei dialog in `src/components/ui/dialog.tsx` e l'uso in `transaction-form.tsx`)

```tsx
"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/lib/i18n/locale-context";
import type { Portfolio } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: Portfolio;
  onSave: (values: { name: string; note?: string }) => Promise<void>;
}

export function NewPortfolioDialog({ open, onOpenChange, initial, onSave }: Props) {
  const t = useT();
  const [name, setName] = React.useState(initial?.name ?? "");
  const [note, setNote] = React.useState(initial?.note ?? "");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setNote(initial?.note ?? "");
    }
  }, [open, initial]);

  const submit = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await onSave({ name: name.trim(), note: note.trim() || undefined });
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? t("investments.rename") : t("investments.newPortfolio")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("investments.portfolioName")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>{t("investments.portfolioNote")}</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button onClick={submit} disabled={!name.trim() || busy}>{t("common.save")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```
Nota: se `common.cancel`/`common.save` non esistono nei dizionari, cerca le chiavi
equivalenti già in uso (grep `"common.` in `dictionaries.ts`) e usa quelle.

- [ ] **Step 2: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.
```bash
git add src/components/investments/new-portfolio-dialog.tsx
git commit -m "feat(investimenti): dialog nuovo portafoglio"
```

---

## Task 5: Pagina lista portafogli

**Files:**
- Create: `src/app/(main)/investments/page.tsx`

- [ ] **Step 1: Scrivi** (rispecchia struttura e stile di `src/app/(main)/accounts/page.tsx` per header/card; usa `PageHeader`, `Card`, `EmptyState`, `Button`)

Requisiti concreti:
- `"use client"`; `const store = useStore(); const t = useT();`.
- Refresh prezzi on mount: `useEffect` → `getQuotes(store.investmentAssets.map(a=>a.symbol))` poi `store.applyQuotes(quotes)` (una volta, con guardia se `investmentAssets.length`).
- Riepilogo in alto: `const totals = globalTotals(store.investmentTransactions, store.investmentAssets, store.portfolios.map(p=>p.id));` → 3 card (valore ≈, non realizzato ≈, realizzato ≈) con `formatMoney` e prefisso `≈` se `totals.hasApproxFx`.
- Griglia portafogli: per ogni `p` in `store.portfolios`, calcola `const h = deriveHoldings(p.id, store.investmentTransactions, store.investmentAssets); const pt = portfolioTotals(h);` e mostra una card cliccabile (`Link href={\`/investments/${p.id}\`}`) con nome, valore ≈, non realizzato ≈ (verde/rosso), `h.length` + `t("investments.assets")`.
- Bottone "Nuovo portafoglio" in `PageHeader actions` → apre `NewPortfolioDialog` con `onSave={(v)=>store.addPortfolio(v)}`.
- `EmptyState` (icona `LineChart`) se `store.portfolios.length === 0`.

Import: `useStore`, `useT`, `PageHeader`, `Card*`, `Button`, `EmptyState`,
`NewPortfolioDialog`, `deriveHoldings, portfolioTotals, globalTotals` da
`@/lib/investments/holdings`, `getQuotes` da `@/lib/market/client`, `formatMoney`
da `@/lib/utils`, `LineChart` da `lucide-react`, `Link` da `next/link`.

- [ ] **Step 2: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0. `npm run build` → ok.
Manuale (modalità Local): naviga a `/investments`, crea un portafoglio, deve comparire nella griglia.
```bash
git add "src/app/(main)/investments/page.tsx"
git commit -m "feat(investimenti): pagina lista portafogli"
```

---

## Task 6: Riga holding + dettaglio portafoglio

**Files:**
- Create: `src/components/investments/holding-row.tsx`
- Create: `src/app/(main)/investments/[portfolioId]/page.tsx`

- [ ] **Step 1: `holding-row.tsx`**

Componente presentazionale: props `{ holding: Holding; onClick: () => void; approx: boolean }`.
Mostra: pallino colore (`pickColor(holding.assetId, undefined)` da `@/components/charts/colors`),
nome + simbolo (`holding.asset.name`, `holding.asset.symbol`), quantità
(`holding.result.quantity`), costo medio (`holding.result.avgCost` + valuta nativa),
prezzo corrente (`holding.currentPrice` o `t("investments.noPrice")`), valore
(`holding.marketValueNative`), non realizzato (verde/rosso; `holding.unrealizedNative`).
Numeri con `formatMoney` (nativa: usa `formatMoney(value)` — la valuta base va bene
per la v1; se serve il simbolo nativo, mostra `holding.asset.currency` accanto).
Riga cliccabile (`onClick`). Rispecchia lo stile di `transaction-row.tsx` per spaziature.

- [ ] **Step 2: `[portfolioId]/page.tsx`**

Requisiti concreti:
- `"use client"`; legge `params.portfolioId`.
- `const portfolio = store.portfolios.find(p => p.id === params.portfolioId)`; se assente → `EmptyState`/redirect a `/investments`.
- `const holdings = deriveHoldings(portfolio.id, store.investmentTransactions, store.investmentAssets); const totals = portfolioTotals(holdings);`
- Header con nome portafoglio + azioni: "Registra operazione" (apre `InvestmentForm`),
  rinomina (apre `NewPortfolioDialog` con `initial={portfolio}`, `onSave={(v)=>store.updatePortfolio({...portfolio, ...v})}`),
  elimina (conferma `t("investments.confirmDeletePortfolio")` → `store.deletePortfolio(portfolio.id)` → naviga a `/investments`).
- Card realizzato del portafoglio (`totals.realizedBase`, ≈ se `hasApproxFx`).
- Tabella/lista holding: `holdings.map(h => <HoldingRow ... onClick={()=>router.push(\`/investments/${portfolio.id}/${h.assetId}\`)} />)`.
- Refresh prezzi on mount come nella lista (solo i simboli di questo portafoglio).
- `InvestmentForm` montato con `onSubmit={(input)=>store.addInvestmentTransaction(input)}`.

- [ ] **Step 3: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0. `npm run build` → ok.
```bash
git add src/components/investments/holding-row.tsx "src/app/(main)/investments/[portfolioId]/page.tsx"
git commit -m "feat(investimenti): dettaglio portafoglio + riga holding"
```

---

## Task 7: Form operazione (buy/sell)

**Files:**
- Create: `src/components/investments/investment-form.tsx`

- [ ] **Step 1: Scrivi il form** (usa `Dialog`, `Input`, `Label`, `Select`, `SearchPicker` per categoria/fornitore come in `transaction-form.tsx`)

```tsx
"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useT } from "@/lib/i18n/locale-context";
import { getCurrency } from "@/lib/i18n/runtime";
import { formatMoney } from "@/lib/utils";
import { searchAssets, getHistory } from "@/lib/market/client";
import type { AssetSearchResult } from "@/lib/market/types";
import type { Account, Category, InvestmentAsset, InvestmentSide, Vendor } from "@/lib/types";

interface SelectedAsset {
  symbol: string; name: string; currency: string;
  assetType?: string | null; exchange?: string | null; livePrice?: number | null;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  portfolioId: string;
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  defaultAccountId: string;
  existingAssets: InvestmentAsset[];
  /** quantità posseduta per assetId (per validare la vendita). */
  ownedByAssetId: Map<string, number>;
  onSubmit: (input: {
    portfolioId: string;
    asset: SelectedAsset;
    side: InvestmentSide; date: string; quantity: number; price: number;
    fees: number; fxRate: number; accountId: string;
    categoryId: string | null; vendorId: string | null; notes?: string;
  }) => Promise<unknown>;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

export function InvestmentForm(props: Props) {
  const { open, onOpenChange, portfolioId, accounts, defaultAccountId, existingAssets, ownedByAssetId, onSubmit } = props;
  const t = useT();
  const base = getCurrency();

  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<AssetSearchResult[]>([]);
  const [asset, setAsset] = React.useState<SelectedAsset | null>(null);
  const [side, setSide] = React.useState<InvestmentSide>("buy");
  const [date, setDate] = React.useState(todayIso());
  const [quantity, setQuantity] = React.useState("");
  const [price, setPrice] = React.useState("");
  const [fees, setFees] = React.useState("0");
  const [fxRate, setFxRate] = React.useState("1");
  const [accountId, setAccountId] = React.useState(defaultAccountId);
  const [categoryId, setCategoryId] = React.useState<string | null>(null);
  const [vendorId, setVendorId] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  // Ricerca asset (debounce 250ms)
  React.useEffect(() => {
    if (!query.trim() || asset) return;
    const id = setTimeout(async () => {
      setResults(await searchAssets(query.trim()));
    }, 250);
    return () => clearTimeout(id);
  }, [query, asset]);

  const pickAsset = async (r: AssetSearchResult) => {
    // Prefill valuta + prezzo live dallo storico
    const hist = await getHistory(r.symbol, "1mo", "1d");
    const currency = hist?.currency ?? "USD";
    setAsset({ symbol: r.symbol, name: r.name, currency, assetType: r.type, exchange: r.exchange, livePrice: hist?.price ?? null });
    setResults([]);
    setQuery(`${r.name} (${r.symbol})`);
    if (hist?.price != null) setPrice(String(hist.price));
    setFxRate(currency === base ? "1" : "1"); // default 1, l'utente aggiusta
  };

  const q = Number(quantity) || 0;
  const p = Number(price) || 0;
  const f = Number(fees) || 0;
  const fx = Number(fxRate) || 1;
  const gross = q * p;
  const cash = (side === "buy" ? gross + f : gross - f) * fx;

  const ownedAsset = asset ? existingAssets.find((a) => a.symbol.toLowerCase() === asset.symbol.toLowerCase()) : undefined;
  const owned = ownedAsset ? ownedByAssetId.get(ownedAsset.id) ?? 0 : 0;
  const sellExceeds = side === "sell" && q > owned;

  const canSubmit = !!asset && q > 0 && p >= 0 && !!accountId && !sellExceeds && !busy;

  const submit = async () => {
    if (!canSubmit || !asset) return;
    setBusy(true);
    try {
      await onSubmit({
        portfolioId, asset, side, date, quantity: q, price: p, fees: f, fxRate: fx,
        accountId, categoryId, vendorId, notes: notes.trim() || undefined,
      });
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("investments.registerOp")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Asset search */}
          <div className="space-y-1.5">
            <Label>{t("investments.asset")}</Label>
            <Input
              value={query}
              placeholder={t("investments.searchAsset")}
              onChange={(e) => { setQuery(e.target.value); setAsset(null); }}
            />
            {results.length > 0 && !asset ? (
              <ul className="rounded-md border border-border/60 bg-card max-h-56 overflow-y-auto">
                {results.map((r) => (
                  <li key={r.symbol}>
                    <button type="button" onClick={() => pickAsset(r)}
                      className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm">
                      <span className="font-medium">{r.symbol}</span> · {r.name}
                      <span className="text-muted-foreground"> · {r.exchange ?? ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {/* Side */}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant={side === "buy" ? "default" : "outline"} onClick={() => setSide("buy")}>{t("investments.buy")}</Button>
            <Button type="button" variant={side === "sell" ? "default" : "outline"} onClick={() => setSide("sell")}>{t("investments.sell")}</Button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("investments.date")}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("investments.quantity")}</Label>
              <Input type="number" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("investments.execPrice")}{asset ? ` (${asset.currency})` : ""}</Label>
              <Input type="number" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("investments.fees")}{asset ? ` (${asset.currency})` : ""}</Label>
              <Input type="number" inputMode="decimal" value={fees} onChange={(e) => setFees(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("investments.fxRate")}</Label>
              <Input type="number" inputMode="decimal" value={fxRate} onChange={(e) => setFxRate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("investments.cashAccount")}</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {sellExceeds ? (
            <p className="text-xs text-expense">{t("investments.sellExceeds", { owned })}</p>
          ) : null}

          {/* Categoria + Fornitore: replica i SearchPicker di transaction-form.tsx.
              Per la v1 è ammesso un Select semplice se il SearchPicker richiede
              troppo wiring; l'importante è impostare categoryId e vendorId. */}
          {/* ... categoria (Select su props.categories) ... */}
          {/* ... fornitore (Select su props.vendors) ... */}

          <div className="rounded-lg bg-muted/40 p-3 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{t("investments.cashPreview")}</span>
            <span className="font-numeric font-semibold">{formatMoney(Math.abs(cash))}</span>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
            <Button onClick={submit} disabled={!canSubmit}>{t("investments.registerOp")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

Categoria/Fornitore: completa i due blocchi commentati usando `Select` su
`props.categories` (filtra per `kind === (side === "buy" ? "expense" : "income")`)
e `props.vendors`. Imposta `categoryId`/`vendorId`. Se `vendorId` resta null, lo
store userà il fornitore di sistema.

- [ ] **Step 2: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0. `npm run build` → ok.
Manuale: apri il form dal dettaglio portafoglio, cerca "apple", selezionalo (prezzo
si precompila), inserisci quantità → l'anteprima importo si aggiorna → salva.
```bash
git add src/components/investments/investment-form.tsx
git commit -m "feat(investimenti): form operazione buy/sell con ricerca asset e anteprima cassa"
```

---

## Task 8: Grafico prezzo con marker

**Files:**
- Create: `src/components/charts/asset-price-chart.tsx`

- [ ] **Step 1: Scrivi** (usa recharts come gli altri chart in `src/components/charts/`)

```tsx
"use client";

import * as React from "react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceDot, CartesianGrid,
} from "recharts";
import type { HistoryPoint } from "@/lib/market/types";

export interface TradeMarker {
  t: number; // epoch seconds (data operazione)
  price: number; // prezzo nativa
  side: "buy" | "sell";
}

interface Props {
  series: HistoryPoint[];
  markers: TradeMarker[];
}

export function AssetPriceChart({ series, markers }: Props) {
  const data = series.map((p) => ({ t: p.t, close: p.close }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis
          dataKey="t"
          type="number"
          domain={["dataMin", "dataMax"]}
          tickFormatter={(v) => new Date(v * 1000).toLocaleDateString()}
          stroke="hsl(var(--muted-foreground))"
          fontSize={11}
        />
        <YAxis domain={["auto", "auto"]} stroke="hsl(var(--muted-foreground))" fontSize={11} width={48} />
        <Tooltip
          labelFormatter={(v) => new Date(Number(v) * 1000).toLocaleDateString()}
          formatter={(val: number) => val.toFixed(2)}
          contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
        />
        <Line type="monotone" dataKey="close" stroke="hsl(var(--primary))" dot={false} strokeWidth={2} />
        {markers.map((m, i) => (
          <ReferenceDot
            key={i}
            x={m.t}
            y={m.price}
            r={6}
            fill={m.side === "buy" ? "hsl(var(--income))" : "hsl(var(--expense))"}
            stroke="hsl(var(--card))"
            strokeWidth={2}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
```

- [ ] **Step 2: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.
```bash
git add src/components/charts/asset-price-chart.tsx
git commit -m "feat(investimenti): grafico prezzo con marker operazioni"
```

---

## Task 9: Pagina dettaglio asset

**Files:**
- Create: `src/app/(main)/investments/[portfolioId]/[assetId]/page.tsx`

- [ ] **Step 1: Scrivi**

Requisiti concreti:
- `"use client"`; legge `params.portfolioId`, `params.assetId`.
- `const asset = store.investmentAssets.find(a => a.id === params.assetId)`; se assente → back.
- Deriva la holding di questo asset: filtra `store.investmentTransactions` per
  `portfolioId === params.portfolioId && assetId === params.assetId`, poi
  `computeHolding(trades)` (import da `@/lib/investments/pnl`).
- Stato per lo storico: `const [range, setRange] = useState("1y"); const [hist, setHist] = useState<HistoryResult|null>(null);`
  `useEffect(() => { getHistory(asset.symbol, range, "1d").then(setHist); }, [asset.symbol, range]);`
  → **live al reload** (rifetcha on mount).
- Se `hist?.price` valorizzato → `store.applyQuotes([{symbol: asset.symbol, price: hist.price}])` (aggiorna cache).
- Marker: mappa i trade dell'asset a `{ t: Math.floor(new Date(tx.date).getTime()/1000), price: tx.price, side: tx.side }`.
- Render: header (nome + simbolo + valuta), switch range (1M/6M/1A/5A → `1mo/6mo/1y/5y`),
  `<AssetPriceChart series={hist?.series ?? []} markers={markers} />`, riquadro
  posizione (qty, costo medio, prezzo corrente, valore, non realizzato con
  `unrealized(holding, resolveCurrentPrice(asset))`), bottone prezzo manuale
  (`store.setManualPrice(asset.id, value)` / clear), elenco operazioni con elimina
  (`store.deleteInvestmentTransaction(tx.id)`, conferma `t("investments.confirmDeleteOp")`).

Import: `useStore`, `useT`, `getHistory` da client, `AssetPriceChart`,
`computeHolding, unrealized` da pnl, `resolveCurrentPrice` da holdings,
`formatMoney`, `HistoryResult` da market/types.

- [ ] **Step 2: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0. `npm run build` → ok.
Manuale: apri un asset con operazioni → il grafico mostra la linea e i pallini
verde/rosso ai prezzi/date delle operazioni; ricaricando la pagina il prezzo si aggiorna.
```bash
git add "src/app/(main)/investments/[portfolioId]/[assetId]/page.tsx"
git commit -m "feat(investimenti): dettaglio asset con grafico live e marker"
```

---

## Task 10: Card Investimenti in dashboard

**Files:**
- Modify: `src/app/(main)/page.tsx`

- [ ] **Step 1: Aggiungi il calcolo**

Dopo gli altri `useMemo`, aggiungi:
```ts
  const investTotals = React.useMemo(
    () => globalTotals(store.investmentTransactions, store.investmentAssets, store.portfolios.map((p) => p.id)),
    [store.investmentTransactions, store.investmentAssets, store.portfolios]
  );
```
Import in cima: `import { globalTotals } from "@/lib/investments/holdings";` e
`import { TrendingUp as TrendingUpIcon } from "lucide-react";` (o riusa `TrendingUp` già importato).

- [ ] **Step 2: Aggiungi la card** (dopo la sezione "Riepilogo ANNO selezionato", solo se ci sono portafogli)

```tsx
      {store.portfolios.length > 0 ? (
        <section className="mt-6">
          <Link href="/investments">
            <Card className="hover:border-primary/40 transition-colors">
              <CardContent className="p-5 flex flex-wrap items-center gap-x-8 gap-y-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">{t("investments.title")}</span>
                </div>
                <div className="ml-auto flex items-center gap-6 font-numeric">
                  <div>
                    <p className="text-xs text-muted-foreground">{t("investments.totalValue")}</p>
                    <p className="font-semibold">{investTotals.hasApproxFx ? "≈ " : ""}{formatMoney(investTotals.marketValueBase)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t("investments.unrealized")}</p>
                    <p className={`font-semibold ${investTotals.unrealizedBase >= 0 ? "text-income" : "text-expense"}`}>
                      {investTotals.hasApproxFx ? "≈ " : ""}{formatMoney(investTotals.unrealizedBase)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        </section>
      ) : null}
```

- [ ] **Step 3: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0. `npm run build` → ok.
Manuale: con almeno un portafoglio e un asset con prezzo, la dashboard mostra la card.
```bash
git add "src/app/(main)/page.tsx"
git commit -m "feat(investimenti): card Investimenti in dashboard"
```

---

## Task 11: Badge Investimento nei Movimenti (read-only)

**Files:**
- Modify: `src/components/transactions/transaction-row.tsx`

- [ ] **Step 1: Leggi il file e individua la meta-riga**

Leggi `src/components/transactions/transaction-row.tsx`. Individua dove si
renderizzano categoria/fornitore/note della riga.

- [ ] **Step 2: Aggiungi il badge condizionale**

Dove compaiono i meta della riga, aggiungi (importa `Badge` da `@/components/ui/badge`
e `useT`):
```tsx
{transaction.investmentTxId ? (
  <Badge variant="outline" className="text-[10px]">{t("investments.badge")}</Badge>
) : null}
```

- [ ] **Step 3: Rendi la riga non modificabile se collegata a investimento**

Se il componente espone azioni di edit/delete/checkbox sulla riga, disabilitale
quando `transaction.investmentTxId` è valorizzato (il movimento si gestisce dalla
sezione Investimenti). Se la riga apre un form di modifica al click, per queste
righe mostra invece un tooltip/nota `t("investments.linkedNote")` e NON aprire il form.
Mantieni intatto il comportamento per i movimenti normali.

- [ ] **Step 4: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0. `npm run build` → ok.
Manuale: dopo aver registrato un'operazione, nella pagina Movimenti la riga di
cassa mostra il badge "Investimento" e non è modificabile direttamente.
```bash
git add src/components/transactions/transaction-row.tsx
git commit -m "feat(investimenti): badge Investimento e riga read-only nei Movimenti"
```

---

## Task 12: Documentazione

**Files:**
- Modify: `CLAUDE.md`

- [ ] **Step 1: Aggiorna CLAUDE.md**

- §3 (mappa codice): aggiungi la route `investments/` e i nuovi lib (`investments/`,
  `market/`), e la riga per `supabase_investments.sql` nella tabella dei file SQL.
- §11 (log): aggiungi una riga con la data 2026-07-XX "Sezione Investimenti".
- §15 (storia migrazioni): aggiungi **v5** = `supabase_investments.sql`.
- Aggiorna §"Stato attuale & prossimi passi": sposta "Pagina Investimenti" da
  prossimi passi a fatto; il prossimo passo diventa "Grande giro di bug-fixing".

- [ ] **Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs(investimenti): aggiorna CLAUDE.md (mappa, migrazioni v5, stato)"
```

---

## Task 13: Verifica end-to-end + migrazione DB

- [ ] **Step 1: Type-check + build**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.
Run: `npm run build` → ok.

- [ ] **Step 2: Prova manuale completa (modalità Local)**

1. `/investments` → crea portafoglio "Test".
2. Registra BUY: cerca "AAPL", qty 10, prezzo (precompilato), fees 5, conto, categoria/fornitore → salva.
3. Verifica dettaglio portafoglio: holding AAPL con costo medio corretto, non realizzato coerente col prezzo live.
4. Vai in **Movimenti**: c'è un'uscita con badge "Investimento", non modificabile.
5. **Dashboard**: il saldo del conto è diminuito dell'importo; le "Uscite del mese" NON includono l'acquisto; la card "Investimenti" mostra il valore ≈.
6. Registra SELL parziale → verifica realizzato (usa gli esempi numerici del Piano 1 Task 7).
7. Elimina l'operazione → il movimento di cassa collegato sparisce.
8. Dettaglio asset: grafico con linea + marker; ricarica → prezzo aggiornato.
9. Prezzo manuale: impostalo → il non realizzato usa quello.

- [ ] **Step 3: Migrazione Supabase (modalità remota)**

Supabase → SQL Editor → esegui `supabase_investments.sql`. In `Database → Policies`
verifica SOLO le 4 policy `fv user *` per le 3 nuove tabelle (ruolo `authenticated`).
Ripeti la prova manuale loggato in modalità remota. Verifica l'isolamento: un
secondo utente non vede i portafogli del primo.

- [ ] **Step 4: Chiusura branch**

A verifica completata, usa la skill `superpowers:finishing-a-development-branch`
per decidere merge/PR verso `main` (ricorda: push su `main` fa auto-deploy Vercel).

---

## Self-Review (Piano 2)

- **Copertura spec:** §6 esclusione → Task 1-2; §10 UI (nav/i18n/lista/dettaglio/form/asset)
  → Task 3-9; §7 live-on-reload → Task 9; §11 grafico+marker → Task 8; dashboard (§10.6)
  → Task 10; badge Movimenti (§5) → Task 11; docs → Task 12; verifica (§14) → Task 13. ✅
- **Placeholder scan:** i blocchi "requisiti concreti" elencano import e chiamate
  esatte; gli unici rimandi sono «rispecchia `<file>`» per lo stile (legittimo in
  codebase esistente) e i due blocchi categoria/fornitore del form (istruzione
  esplicita con Select su props).
- **Type consistency:** `globalTotals`, `deriveHoldings`, `portfolioTotals`,
  `computeHolding`, `unrealized`, `resolveCurrentPrice`, `applyQuotes`,
  `addInvestmentTransaction`, `investmentTxId`, `isInvestmentCash` coerenti col Piano 1.
