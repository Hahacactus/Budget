# Investimenti — Piano 1: Fondazione (dati + P&L + proxy Yahoo) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Costruire il layer dati (tipi, migrazione SQL, repository Local+Supabase, store), la logica pura di P&L a costo medio, e il proxy server-side Yahoo — senza UI, tutto verificabile con `tsc` + `curl`.

**Architecture:** 3 nuove tabelle (`investment_portfolios`, `investment_assets`, `investment_transactions`) + colonna `investment_tx_id` su `transactions`, isolate per-utente con RLS strict come le altre 5. Holding **derivate** (nessuna tabella materializzata) via funzioni pure. Prezzi da Yahoo Finance tramite route Next `/api/market/*` (CORS + cache + fallback `last_price`/`manual_price`).

**Tech Stack:** Next.js 14 App Router, TypeScript strict, Supabase (Postgres + RLS), recharts (nel Piano 2). Nessun framework di test: verifica con `node_modules/.bin/tsc --noEmit -p .`, `npm run build`, `curl`, e asserzioni numeriche documentate.

**Spec di riferimento:** `docs/superpowers/specs/2026-07-03-investimenti-design.md`

**Convenzione di completezza:** codice completo per logica/dati/proxy. Verifica ad ogni task con `node_modules/.bin/tsc --noEmit -p .` (atteso: nessun output, exit 0).

---

## File Structure (Piano 1)

| File | Azione | Responsabilità |
|---|---|---|
| `src/lib/types.ts` | modifica | Tipi `Portfolio`, `InvestmentAsset`, `InvestmentTransaction`, `InvestmentSide`; `Transaction.investmentTxId`; slice in `AppState`; metodi in `Repository` |
| `src/lib/storage/supabase-mappers.ts` | modifica | Mapper `from*Row`/`to*Row` per le 3 entità; `investment_tx_id` nei tx mapper |
| `supabase_investments.sql` | crea | Migrazione additiva idempotente: 3 tabelle + colonna + RLS strict + indici |
| `src/lib/storage/local.ts` | modifica | Implementazione `LocalRepository` delle nuove entità |
| `src/lib/storage/supabase.ts` | modifica | Implementazione `SupabaseRepository` + fetch in `load()` |
| `src/lib/store-types.ts` | modifica | Nuove azioni in `StoreContextValue` |
| `src/lib/store.tsx` | modifica | Implementazione azioni (incl. orchestrazione movimento collegato) |
| `src/lib/investments/pnl.ts` | crea | Costo medio ponderato: realizzato/non realizzato (funzioni pure) |
| `src/lib/investments/holdings.ts` | crea | Derivazione holding + risoluzione prezzo + aggregati portafoglio/globale |
| `src/lib/market/types.ts` | crea | Tipi condivisi `AssetSearchResult`, `HistoryResult`, `Quote` |
| `src/lib/market/yahoo.ts` | crea | Helper server-only: fetch + normalizzazione Yahoo |
| `src/app/api/market/search/route.ts` | crea | GET proxy ricerca simboli |
| `src/app/api/market/history/route.ts` | crea | GET proxy storico + prezzo live |
| `src/app/api/market/quote/route.ts` | crea | GET proxy quote batch |
| `src/lib/market/client.ts` | crea | Client browser → route interne |

---

## Task 1: Tipi + shape AppState

**Files:**
- Modify: `src/lib/types.ts`

- [ ] **Step 1: Aggiungi i tipi delle entità investimenti**

In cima a `src/lib/types.ts`, dopo `export type TransactionKind = …`, aggiungi:

```ts
export type InvestmentSide = "buy" | "sell";

export interface Portfolio {
  id: string;
  name: string;
  note?: string | null;
  createdAt: string;
}

export interface InvestmentAsset {
  id: string;
  /** Ticker Yahoo, es. "AAPL", "BTC-USD", "SLVR.MI". */
  symbol: string;
  name: string;
  /** quoteType Yahoo: EQUITY | ETF | CRYPTOCURRENCY | CURRENCY | FUTURE | ... */
  assetType?: string | null;
  /** Valuta nativa di quotazione, es. "USD". */
  currency: string;
  exchange?: string | null;
  /** Ultimo prezzo live noto (cache/fallback quando Yahoo è giù). */
  lastPrice?: number | null;
  lastPriceAt?: string | null;
  /** Override manuale del prezzo (fallback esplicito, ha priorità). */
  manualPrice?: number | null;
  manualPriceAt?: string | null;
  createdAt: string;
}

export interface InvestmentTransaction {
  id: string;
  portfolioId: string;
  assetId: string;
  side: InvestmentSide;
  date: string; // ISO yyyy-mm-dd
  quantity: number;
  price: number; // valuta nativa dell'asset
  fees: number; // valuta nativa dell'asset
  /** Cambio nativa → valuta base (unità base per 1 unità nativa). 1 = stessa valuta. */
  fxRate: number;
  accountId: string; // conto cassa del movimento collegato
  categoryId: string | null;
  vendorId: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}
```

- [ ] **Step 2: Aggiungi `investmentTxId` a `Transaction`**

Nell'interfaccia `Transaction`, prima di `createdAt: string;`, aggiungi:

```ts
  /** Se valorizzato, questo movimento è la CASSA di un'operazione di
   *  investimento (link a investment_transactions.id). La sua presenza lo
   *  esclude dalle analisi di spesa/budget (vedi analytics) ma NON dal saldo
   *  del conto. Default/undefined = movimento normale. */
  investmentTxId?: string | null;
```

- [ ] **Step 3: Aggiungi le slice a `AppState`**

```ts
export interface AppState {
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  transactions: Transaction[];
  budgets: BudgetEntry[];
  portfolios: Portfolio[];
  investmentAssets: InvestmentAsset[];
  investmentTransactions: InvestmentTransaction[];
}
```

- [ ] **Step 4: Aggiorna i 4 punti che costruiscono un `AppState` letterale**

Aggiungi `portfolios: [], investmentAssets: [], investmentTransactions: []` in:
1. `src/lib/store.tsx` — `React.useState<AppState>({ … })` (righe ~22-28).
2. `src/lib/storage/local.ts` — `emptyState()` (righe ~26-34).
3. `src/lib/storage/local.ts` — il seed iniziale in `read()` (l'oggetto `seeded`, righe ~110-116) e l'oggetto `state` (righe ~129-135).
4. `src/lib/storage/supabase.ts` — i due `return { … }` di `load()` (bootstrap ~227-236 e finale ~253-259) con le 3 slice a `[]` (verranno riempite nel Task 5).

- [ ] **Step 5: Verifica tipi**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: nessun output (exit 0). Se lamenta proprietà mancanti su `AppState`, hai saltato un punto dello Step 4.

- [ ] **Step 6: Commit**

```bash
git add src/lib/types.ts src/lib/store.tsx src/lib/storage/local.ts src/lib/storage/supabase.ts
git commit -m "feat(investimenti): tipi entità + slice AppState"
```

---

## Task 2: Mapper Supabase

**Files:**
- Modify: `src/lib/storage/supabase-mappers.ts`

- [ ] **Step 1: Estendi gli import dei tipi**

```ts
import type {
  Account,
  BudgetEntry,
  Category,
  InvestmentAsset,
  InvestmentTransaction,
  Portfolio,
  Transaction,
  Vendor,
} from "../types";
```

- [ ] **Step 2: Aggiungi `investment_tx_id` ai mapper transaction**

In `fromTxRow`, prima di `createdAt:`, aggiungi:
```ts
  investmentTxId: r.investment_tx_id ?? null,
```
In `toTxRow`, prima di `created_at:`, aggiungi:
```ts
  investment_tx_id: t.investmentTxId ?? null,
```

- [ ] **Step 3: Aggiungi i mapper delle 3 entità in fondo al file**

```ts
export const fromPortfolioRow = (r: any): Portfolio => ({
  id: r.id,
  name: r.name,
  note: r.note ?? null,
  createdAt: r.created_at,
});

export const toPortfolioRow = (p: Portfolio) => ({
  id: p.id,
  name: p.name,
  note: p.note ?? null,
  created_at: p.createdAt,
});

export const fromAssetRow = (r: any): InvestmentAsset => ({
  id: r.id,
  symbol: r.symbol,
  name: r.name,
  assetType: r.asset_type ?? null,
  currency: r.currency,
  exchange: r.exchange ?? null,
  lastPrice: r.last_price != null ? Number(r.last_price) : null,
  lastPriceAt: r.last_price_at ?? null,
  manualPrice: r.manual_price != null ? Number(r.manual_price) : null,
  manualPriceAt: r.manual_price_at ?? null,
  createdAt: r.created_at,
});

export const toAssetRow = (a: InvestmentAsset) => ({
  id: a.id,
  symbol: a.symbol,
  name: a.name,
  asset_type: a.assetType ?? null,
  currency: a.currency,
  exchange: a.exchange ?? null,
  last_price: a.lastPrice ?? null,
  last_price_at: a.lastPriceAt ?? null,
  manual_price: a.manualPrice ?? null,
  manual_price_at: a.manualPriceAt ?? null,
  created_at: a.createdAt,
});

export const fromInvestmentTxRow = (r: any): InvestmentTransaction => ({
  id: r.id,
  portfolioId: r.portfolio_id,
  assetId: r.asset_id,
  side: r.side,
  date: r.date,
  quantity: Number(r.quantity),
  price: Number(r.price),
  fees: Number(r.fees ?? 0),
  fxRate: Number(r.fx_rate ?? 1),
  accountId: r.account_id,
  categoryId: r.category_id ?? null,
  vendorId: r.vendor_id ?? null,
  notes: r.notes ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toInvestmentTxRow = (t: InvestmentTransaction) => ({
  id: t.id,
  portfolio_id: t.portfolioId,
  asset_id: t.assetId,
  side: t.side,
  date: t.date,
  quantity: t.quantity,
  price: t.price,
  fees: t.fees,
  fx_rate: t.fxRate,
  account_id: t.accountId,
  category_id: t.categoryId ?? null,
  vendor_id: t.vendorId ?? null,
  notes: t.notes ?? null,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
});
```

- [ ] **Step 4: Verifica**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage/supabase-mappers.ts
git commit -m "feat(investimenti): mapper Supabase entità investimenti"
```

---

## Task 3: Migrazione SQL

**Files:**
- Create: `supabase_investments.sql`

- [ ] **Step 1: Crea il file**

```sql
-- =============================================================================
-- supabase_investments.sql — Sezione Investimenti (v5)
-- =============================================================================
-- Migrazione ADDITIVA e IDEMPOTENTE. Sicura da rilanciare. Segue il pattern
-- multi-tenant di supabase_multi_tenant.sql: user_id NOT NULL + FK cascade a
-- auth.users + RLS strict per-utente (4 policy fv user *, ruolo authenticated).
-- =============================================================================

-- --- Tabelle -----------------------------------------------------------------
create table if not exists public.investment_portfolios (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.investment_assets (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  name text not null,
  asset_type text,
  currency text not null,
  exchange text,
  last_price numeric,
  last_price_at timestamptz,
  manual_price numeric,
  manual_price_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.investment_transactions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid not null references public.investment_portfolios(id) on delete cascade,
  asset_id uuid not null references public.investment_assets(id) on delete restrict,
  side text not null check (side in ('buy','sell')),
  date date not null,
  quantity numeric not null check (quantity > 0),
  price numeric not null check (price >= 0),
  fees numeric not null default 0,
  fx_rate numeric not null default 1,
  account_id uuid not null references public.accounts(id),
  category_id uuid references public.categories(id),
  vendor_id uuid references public.vendors(id),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- --- Colonna link sul movimento di cassa ------------------------------------
alter table public.transactions
  add column if not exists investment_tx_id uuid
  references public.investment_transactions(id) on delete cascade;

-- --- Indici ------------------------------------------------------------------
create index if not exists idx_inv_portfolios_user on public.investment_portfolios (user_id);
create index if not exists idx_inv_assets_user      on public.investment_assets (user_id);
create unique index if not exists uq_inv_assets_user_symbol
  on public.investment_assets (user_id, lower(symbol));
create index if not exists idx_inv_tx_user      on public.investment_transactions (user_id);
create index if not exists idx_inv_tx_portfolio on public.investment_transactions (portfolio_id);
create index if not exists idx_inv_tx_asset     on public.investment_transactions (asset_id);
create index if not exists idx_tx_investment_tx_id on public.transactions (investment_tx_id);

-- --- RLS ---------------------------------------------------------------------
alter table public.investment_portfolios   enable row level security;
alter table public.investment_assets       enable row level security;
alter table public.investment_transactions enable row level security;

-- Idempotenza: drop delle policy prima di ricrearle
do $$
declare tbl text;
begin
  foreach tbl in array array['investment_portfolios','investment_assets','investment_transactions']
  loop
    execute format('drop policy if exists "fv user select" on public.%I', tbl);
    execute format('drop policy if exists "fv user insert" on public.%I', tbl);
    execute format('drop policy if exists "fv user update" on public.%I', tbl);
    execute format('drop policy if exists "fv user delete" on public.%I', tbl);
  end loop;
end $$;

do $$
declare tbl text;
begin
  foreach tbl in array array['investment_portfolios','investment_assets','investment_transactions']
  loop
    execute format('create policy "fv user select" on public.%I for select to authenticated using (user_id = auth.uid())', tbl);
    execute format('create policy "fv user insert" on public.%I for insert to authenticated with check (user_id = auth.uid())', tbl);
    execute format('create policy "fv user update" on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', tbl);
    execute format('create policy "fv user delete" on public.%I for delete to authenticated using (user_id = auth.uid())', tbl);
  end loop;
end $$;

-- --- Reload schema cache PostgREST -------------------------------------------
notify pgrst, 'reload schema';
```

- [ ] **Step 2: Rilettura di verifica**

Rileggi il file: ogni tabella ha `user_id ... references auth.users(id) on delete cascade`; ci sono 4 policy per tabella; `notify pgrst` è in coda. NON eseguirlo ancora su Supabase (lo faremo nella verifica end-to-end del Piano 2, o subito dopo se si testa in modalità remota).

- [ ] **Step 3: Commit**

```bash
git add supabase_investments.sql
git commit -m "feat(investimenti): migrazione SQL v5 (tabelle + RLS strict)"
```

---

## Task 4: Repository interface + LocalRepository

**Files:**
- Modify: `src/lib/types.ts` (interfaccia `Repository`)
- Modify: `src/lib/storage/local.ts`

- [ ] **Step 1: Aggiungi i metodi all'interfaccia `Repository`**

In `src/lib/types.ts`, dentro `interface Repository`, prima di `// misc`:

```ts
  // investments
  upsertPortfolio(p: Portfolio): Promise<Portfolio>;
  deletePortfolio(id: string): Promise<void>;
  upsertInvestmentAsset(a: InvestmentAsset): Promise<InvestmentAsset>;
  upsertInvestmentTransaction(
    t: InvestmentTransaction,
    cashMovement: Transaction
  ): Promise<{ tx: InvestmentTransaction; cash: Transaction }>;
  deleteInvestmentTransaction(id: string): Promise<void>;
```

Nota: `upsertInvestmentTransaction` riceve ANCHE il movimento di cassa già
costruito e li scrive insieme (così il repo mantiene l'invariante trade↔cassa).

- [ ] **Step 2: Implementa in `LocalRepository`**

In `src/lib/storage/local.ts`, prima di `async clearAll()`:

```ts
  // ---- Investments ----
  async upsertPortfolio(p: Portfolio) {
    const s = read();
    const idx = s.portfolios.findIndex((x) => x.id === p.id);
    if (idx === -1) s.portfolios.push(p);
    else s.portfolios[idx] = p;
    write(s);
    return p;
  }

  async deletePortfolio(id: string) {
    const s = read();
    s.portfolios = s.portfolios.filter((p) => p.id !== id);
    // Cascade: trade del portafoglio → e le loro casse collegate
    const txIds = new Set(
      s.investmentTransactions.filter((t) => t.portfolioId === id).map((t) => t.id)
    );
    s.investmentTransactions = s.investmentTransactions.filter(
      (t) => t.portfolioId !== id
    );
    s.transactions = s.transactions.filter(
      (t) => !t.investmentTxId || !txIds.has(t.investmentTxId)
    );
    write(s);
  }

  async upsertInvestmentAsset(a: InvestmentAsset) {
    const s = read();
    const idx = s.investmentAssets.findIndex(
      (x) => x.id === a.id || x.symbol.toLowerCase() === a.symbol.toLowerCase()
    );
    if (idx === -1) s.investmentAssets.push(a);
    else s.investmentAssets[idx] = { ...s.investmentAssets[idx], ...a };
    write(s);
    return s.investmentAssets.find((x) => x.symbol.toLowerCase() === a.symbol.toLowerCase())!;
  }

  async upsertInvestmentTransaction(t: InvestmentTransaction, cashMovement: Transaction) {
    const s = read();
    const idx = s.investmentTransactions.findIndex((x) => x.id === t.id);
    if (idx === -1) s.investmentTransactions.push(t);
    else s.investmentTransactions[idx] = t;
    const cidx = s.transactions.findIndex((x) => x.id === cashMovement.id);
    if (cidx === -1) s.transactions.push(cashMovement);
    else s.transactions[cidx] = cashMovement;
    write(s);
    return { tx: t, cash: cashMovement };
  }

  async deleteInvestmentTransaction(id: string) {
    const s = read();
    s.investmentTransactions = s.investmentTransactions.filter((t) => t.id !== id);
    // Cascade: rimuovi la cassa collegata
    s.transactions = s.transactions.filter((t) => t.investmentTxId !== id);
    write(s);
  }
```

- [ ] **Step 3: Aggiorna gli import in `local.ts`**

```ts
import type {
  Account, AppState, BudgetEntry, Category, InvestmentAsset,
  InvestmentTransaction, Portfolio, Repository, Transaction, Vendor,
} from "../types";
```

- [ ] **Step 4: Verifica**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: exit 0. (Se lamenta che `SupabaseRepository` non implementa i nuovi metodi, è atteso → li aggiungiamo nel Task 5. Se serve tenere tsc verde tra i task, esegui Task 5 subito dopo.)

- [ ] **Step 5: Commit**

```bash
git add src/lib/types.ts src/lib/storage/local.ts
git commit -m "feat(investimenti): Repository interface + LocalRepository"
```

---

## Task 5: SupabaseRepository

**Files:**
- Modify: `src/lib/storage/supabase.ts`

- [ ] **Step 1: Estendi gli import**

Aggiungi ai tipi importati `InvestmentAsset, InvestmentTransaction, Portfolio`, e ai mapper importati:
```ts
  fromPortfolioRow, toPortfolioRow,
  fromAssetRow, toAssetRow,
  fromInvestmentTxRow, toInvestmentTxRow,
```

- [ ] **Step 2: Fetch delle nuove tabelle in `load()`**

Nel `Promise.all` di `load()`, aggiungi tre query (le tabelle potrebbero non
esistere se lo SQL non è stato applicato → gestisci come per `vendors`):
```ts
      c.from("investment_portfolios").select("*").order("created_at"),
      c.from("investment_assets").select("*").order("name"),
      c.from("investment_transactions").select("*").order("date", { ascending: false }),
```
Destruttura le tre risposte (es. `pfs, ias, itx`) e, dopo i mapper esistenti:
```ts
    const portfolios: Portfolio[] = pfs.error ? [] : (pfs.data ?? []).map(fromPortfolioRow);
    const investmentAssets: InvestmentAsset[] = ias.error ? [] : (ias.data ?? []).map(fromAssetRow);
    const investmentTransactions: InvestmentTransaction[] = itx.error ? [] : (itx.data ?? []).map(fromInvestmentTxRow);
```
Aggiungi `portfolios, investmentAssets, investmentTransactions` ad ENTRAMBI i
`return` di `load()` (bootstrap: `[]` per tutti e tre; finale: le variabili sopra).

- [ ] **Step 3: Implementa i metodi (prima di `clearAll`)**

```ts
  async upsertPortfolio(p: Portfolio) {
    const uid = await this.userId();
    const { error } = await sb()
      .from("investment_portfolios")
      .upsert({ ...toPortfolioRow(p), user_id: uid }, { onConflict: "id" });
    if (error) throw enrichSupabaseError(error, "investment_portfolios");
    return p;
  }

  async deletePortfolio(id: string) {
    // Cascade DB: investment_transactions.portfolio_id ON DELETE CASCADE →
    // transactions.investment_tx_id ON DELETE CASCADE. Basta cancellare il portfolio.
    const { error } = await sb().from("investment_portfolios").delete().eq("id", id);
    if (error) throw enrichSupabaseError(error, "investment_portfolios");
  }

  async upsertInvestmentAsset(a: InvestmentAsset) {
    const uid = await this.userId();
    const { data, error } = await sb()
      .from("investment_assets")
      .upsert({ ...toAssetRow(a), user_id: uid }, { onConflict: "user_id,symbol" })
      .select("*")
      .limit(1);
    if (error) throw enrichSupabaseError(error, "investment_assets");
    return data && data[0] ? fromAssetRow(data[0]) : a;
  }

  async upsertInvestmentTransaction(t: InvestmentTransaction, cashMovement: Transaction) {
    const uid = await this.userId();
    const c = sb();
    // Ordine: prima il trade (la cassa lo referenzia via investment_tx_id).
    const { error: e1 } = await c
      .from("investment_transactions")
      .upsert({ ...toInvestmentTxRow(t), user_id: uid }, { onConflict: "id" });
    if (e1) throw enrichSupabaseError(e1, "investment_transactions");
    const { error: e2 } = await c
      .from("transactions")
      .upsert({ ...toTxRow(cashMovement), user_id: uid }, { onConflict: "id" });
    if (e2) throw enrichSupabaseError(e2, "transactions");
    return { tx: t, cash: cashMovement };
  }

  async deleteInvestmentTransaction(id: string) {
    // La cassa collegata sparisce via ON DELETE CASCADE.
    const { error } = await sb().from("investment_transactions").delete().eq("id", id);
    if (error) throw enrichSupabaseError(error, "investment_transactions");
  }
```

Nota `onConflict: "user_id,symbol"` su `investment_assets`: sfrutta l'unique
`(user_id, lower(symbol))`. Se PostgREST rifiuta il conflict target su
espressione `lower()`, il fallback è: fai una `select` per `symbol` case-insensitive
e poi `insert`/`update` esplicito. (Documentato come alternativa; provare prima l'upsert.)

- [ ] **Step 4: Verifica**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage/supabase.ts
git commit -m "feat(investimenti): SupabaseRepository + load()"
```

---

## Task 6: Store — azioni investimenti

**Files:**
- Modify: `src/lib/store-types.ts`
- Modify: `src/lib/store.tsx`

- [ ] **Step 1: Aggiungi i tipi delle azioni in `StoreContextValue`**

In `src/lib/store-types.ts`, aggiorna gli import (`InvestmentAsset,
InvestmentTransaction, InvestmentSide, Portfolio`) e prima di `// helpers`:

```ts
  // investments
  addPortfolio: (input: { name: string; note?: string }) => Promise<Portfolio>;
  updatePortfolio: (p: Portfolio) => Promise<void>;
  deletePortfolio: (id: string) => Promise<void>;
  /** Crea/riusa l'asset, inserisce il trade e crea il movimento di cassa
   *  collegato (BUY=expense, SELL=income). Ritorna il trade creato. */
  addInvestmentTransaction: (input: {
    portfolioId: string;
    asset: { symbol: string; name: string; currency: string; assetType?: string | null; exchange?: string | null; livePrice?: number | null };
    side: InvestmentSide;
    date: string;
    quantity: number;
    price: number;
    fees: number;
    fxRate: number;
    accountId: string;
    categoryId: string | null;
    vendorId: string | null;
    notes?: string;
  }) => Promise<InvestmentTransaction>;
  deleteInvestmentTransaction: (id: string) => Promise<void>;
  setManualPrice: (assetId: string, price: number | null) => Promise<void>;
  /** Aggiorna last_price degli asset dai prezzi passati (recuperati dal proxy). */
  applyQuotes: (quotes: Array<{ symbol: string; price: number }>) => Promise<void>;
```

- [ ] **Step 2: Implementa le azioni in `store.tsx`**

Aggiungi gli import `getSystemVendorId` è già presente; aggiungi `Portfolio,
InvestmentAsset, InvestmentTransaction, InvestmentSide` ai tipi importati.
Prima di `const value: StoreContextValue = {`:

```ts
  // ---- Investments ----
  const addPortfolio: StoreContextValue["addPortfolio"] = async (input) => {
    const p: Portfolio = {
      id: uuid(),
      name: input.name.trim(),
      note: input.note ?? null,
      createdAt: new Date().toISOString(),
    };
    await repo.upsertPortfolio(p);
    setState((s) => ({ ...s, portfolios: [...s.portfolios, p] }));
    return p;
  };

  const updatePortfolio: StoreContextValue["updatePortfolio"] = async (p) => {
    await repo.upsertPortfolio(p);
    setState((s) => ({
      ...s,
      portfolios: s.portfolios.map((x) => (x.id === p.id ? p : x)),
    }));
  };

  const deletePortfolio: StoreContextValue["deletePortfolio"] = async (id) => {
    await repo.deletePortfolio(id);
    if (repo.isRemote) {
      await refresh();
    } else {
      setState((s) => {
        const txIds = new Set(
          s.investmentTransactions.filter((t) => t.portfolioId === id).map((t) => t.id)
        );
        return {
          ...s,
          portfolios: s.portfolios.filter((p) => p.id !== id),
          investmentTransactions: s.investmentTransactions.filter((t) => t.portfolioId !== id),
          transactions: s.transactions.filter(
            (t) => !t.investmentTxId || !txIds.has(t.investmentTxId)
          ),
        };
      });
    }
  };

  const addInvestmentTransaction: StoreContextValue["addInvestmentTransaction"] = async (input) => {
    const now = new Date().toISOString();
    // 1) Risolvi/crea asset (match per symbol case-insensitive)
    let asset = state.investmentAssets.find(
      (a) => a.symbol.toLowerCase() === input.asset.symbol.toLowerCase()
    );
    if (!asset) {
      asset = {
        id: uuid(),
        symbol: input.asset.symbol,
        name: input.asset.name,
        assetType: input.asset.assetType ?? null,
        currency: input.asset.currency,
        exchange: input.asset.exchange ?? null,
        lastPrice: input.asset.livePrice ?? null,
        lastPriceAt: input.asset.livePrice != null ? now : null,
        manualPrice: null,
        manualPriceAt: null,
        createdAt: now,
      };
      asset = await repo.upsertInvestmentAsset(asset);
    } else if (input.asset.livePrice != null) {
      asset = await repo.upsertInvestmentAsset({
        ...asset,
        lastPrice: input.asset.livePrice,
        lastPriceAt: now,
      });
    }

    // 2) Costruisci il trade
    const trade: InvestmentTransaction = {
      id: uuid(),
      portfolioId: input.portfolioId,
      assetId: asset.id,
      side: input.side,
      date: input.date,
      quantity: input.quantity,
      price: input.price,
      fees: input.fees,
      fxRate: input.fxRate,
      accountId: input.accountId,
      categoryId: input.categoryId,
      vendorId: input.vendorId ?? getSystemVendorId(state.vendors),
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };

    // 3) Movimento di cassa collegato
    const gross = input.quantity * input.price;
    const cashBase = (input.side === "buy" ? gross + input.fees : gross - input.fees) * input.fxRate;
    const vendorId = trade.vendorId ?? getSystemVendorId(state.vendors);
    const vendorName = state.vendors.find((v) => v.id === vendorId)?.name ?? "Sconosciuto";
    const cash: Transaction = {
      id: uuid(),
      date: input.date,
      kind: input.side === "buy" ? "expense" : "income",
      accountId: input.accountId,
      categoryId: input.categoryId,
      vendorId,
      vendor: vendorName,
      amount: Math.abs(cashBase),
      notes: input.notes ?? null,
      checked: false,
      receiptImage: null,
      planned: false,
      seriesId: null,
      investmentTxId: trade.id,
      createdAt: now,
      updatedAt: now,
    };

    await repo.upsertInvestmentTransaction(trade, cash);
    if (repo.isRemote) {
      await refresh();
    } else {
      setState((s) => ({
        ...s,
        investmentAssets: s.investmentAssets.some((a) => a.id === asset!.id)
          ? s.investmentAssets.map((a) => (a.id === asset!.id ? asset! : a))
          : [...s.investmentAssets, asset!],
        investmentTransactions: [trade, ...s.investmentTransactions],
        transactions: [cash, ...s.transactions],
      }));
    }
    return trade;
  };

  const deleteInvestmentTransaction: StoreContextValue["deleteInvestmentTransaction"] = async (id) => {
    await repo.deleteInvestmentTransaction(id);
    setState((s) => ({
      ...s,
      investmentTransactions: s.investmentTransactions.filter((t) => t.id !== id),
      transactions: s.transactions.filter((t) => t.investmentTxId !== id),
    }));
  };

  const setManualPrice: StoreContextValue["setManualPrice"] = async (assetId, price) => {
    const asset = state.investmentAssets.find((a) => a.id === assetId);
    if (!asset) return;
    const updated: InvestmentAsset = {
      ...asset,
      manualPrice: price,
      manualPriceAt: price != null ? new Date().toISOString() : null,
    };
    await repo.upsertInvestmentAsset(updated);
    setState((s) => ({
      ...s,
      investmentAssets: s.investmentAssets.map((a) => (a.id === assetId ? updated : a)),
    }));
  };

  const applyQuotes: StoreContextValue["applyQuotes"] = async (quotes) => {
    const now = new Date().toISOString();
    const bySymbol = new Map(quotes.map((q) => [q.symbol.toLowerCase(), q.price]));
    const updated: InvestmentAsset[] = [];
    for (const a of state.investmentAssets) {
      const price = bySymbol.get(a.symbol.toLowerCase());
      if (price != null && Number.isFinite(price)) {
        updated.push({ ...a, lastPrice: price, lastPriceAt: now });
      }
    }
    if (!updated.length) return;
    await Promise.all(updated.map((a) => repo.upsertInvestmentAsset(a)));
    setState((s) => ({
      ...s,
      investmentAssets: s.investmentAssets.map(
        (a) => updated.find((u) => u.id === a.id) ?? a
      ),
    }));
  };
```

- [ ] **Step 3: Registra le azioni nel `value`**

Aggiungi al literal `value`: `addPortfolio, updatePortfolio, deletePortfolio,
addInvestmentTransaction, deleteInvestmentTransaction, setManualPrice, applyQuotes,`.

- [ ] **Step 4: Verifica**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add src/lib/store-types.ts src/lib/store.tsx
git commit -m "feat(investimenti): azioni store (portafogli, trade+cassa, prezzo manuale)"
```

---

## Task 7: Logica P&L (costo medio) — funzioni pure

**Files:**
- Create: `src/lib/investments/pnl.ts`

- [ ] **Step 1: Scrivi il modulo**

```ts
import type { InvestmentSide } from "../types";

export interface Trade {
  side: InvestmentSide;
  date: string;
  quantity: number;
  price: number; // valuta nativa
  fees: number; // valuta nativa
}

export interface HoldingResult {
  quantity: number; // quantità attualmente posseduta
  avgCost: number; // costo medio ponderato per unità (nativa)
  costBasis: number; // costo totale della posizione aperta (nativa)
  realized: number; // P&L realizzato cumulato (nativa)
}

/** Calcola la posizione corrente a COSTO MEDIO PONDERATO processando i trade
 *  in ordine di data (poi per stabilità: buy prima di sell a parità di data).
 *  Le vendite che eccedono la quantità posseduta vengono clampate a ciò che
 *  c'è (difensivo; il form le blocca comunque). */
export function computeHolding(trades: Trade[]): HoldingResult {
  const ordered = [...trades].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    // buy prima di sell a parità di data (evita sell "impossibili")
    if (a.side !== b.side) return a.side === "buy" ? -1 : 1;
    return 0;
  });

  let qty = 0;
  let costBasis = 0;
  let realized = 0;

  for (const t of ordered) {
    if (t.side === "buy") {
      qty += t.quantity;
      costBasis += t.quantity * t.price + t.fees;
    } else {
      const sellQty = Math.min(t.quantity, qty);
      const avg = qty > 0 ? costBasis / qty : 0;
      realized += t.price * sellQty - t.fees - avg * sellQty;
      qty -= sellQty;
      costBasis -= avg * sellQty;
    }
  }

  const avgCost = qty > 0 ? costBasis / qty : 0;
  return { quantity: qty, avgCost, costBasis, realized };
}

/** Non realizzato dato il prezzo corrente (nativa). undefined se il prezzo
 *  corrente non è disponibile. */
export function unrealized(holding: HoldingResult, currentPrice: number | null | undefined): number | undefined {
  if (currentPrice == null || !Number.isFinite(currentPrice)) return undefined;
  return holding.quantity * (currentPrice - holding.avgCost);
}

/** Valore di mercato corrente (nativa). undefined se prezzo non disponibile. */
export function marketValue(holding: HoldingResult, currentPrice: number | null | undefined): number | undefined {
  if (currentPrice == null || !Number.isFinite(currentPrice)) return undefined;
  return holding.quantity * currentPrice;
}
```

- [ ] **Step 2: Verifica tipi**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: exit 0.

- [ ] **Step 3: Verifica numerica (asserzioni documentate)**

Le seguenti asserzioni DEVONO valere. Verificale ora con uno scratch
temporaneo NON committato — crea `/tmp/pnl-check.mjs` copiando la funzione
`computeHolding` (transpila mentalmente il TS: rimuovi i tipi) ed esegui
`node /tmp/pnl-check.mjs`; oppure verifica a mano il calcolo. In alternativa,
riconferma questi numeri nella UI del Piano 2 (pagina dettaglio portafoglio).

Caso A — buy singolo:
`trades = [{buy, q:10, price:100, fees:5}]`
→ quantity=10, costBasis=1005, avgCost=100.5, realized=0.
`unrealized(_, 120)` = 10*(120−100.5) = **195**.

Caso B — due buy poi sell parziale:
`[{buy,q:10,price:100,fees:0},{buy,q:10,price:200,fees:0},{sell,q:5,price:250,fees:0}]`
Dopo i due buy: qty=20, costBasis=3000, avg=150.
Sell 5 @250: realized = 250*5 − 0 − 150*5 = 1250−750 = **500**; qty=15;
costBasis=3000−750=2250; avgCost=**150**.

Caso C — sell che chiude tutto con fees:
`[{buy,q:4,price:50,fees:2},{sell,q:4,price:60,fees:2}]`
Buy: qty=4, costBasis=202, avg=50.5. Sell 4 @60: realized = 60*4 − 2 − 50.5*4
= 240 − 2 − 202 = **36**; qty=0; costBasis=0; avgCost=0.

- [ ] **Step 4: Commit**

```bash
git add src/lib/investments/pnl.ts
git commit -m "feat(investimenti): logica P&L a costo medio (pura)"
```

---

## Task 8: Derivazione holding + risoluzione prezzo + aggregati

**Files:**
- Create: `src/lib/investments/holdings.ts`

- [ ] **Step 1: Scrivi il modulo**

```ts
import type { InvestmentAsset, InvestmentTransaction } from "../types";
import { computeHolding, marketValue, unrealized, type Trade, type HoldingResult } from "./pnl";

/** Prezzo corrente da usare per la valorizzazione: manuale > cache live > null. */
export function resolveCurrentPrice(asset: InvestmentAsset | undefined): number | null {
  if (!asset) return null;
  if (asset.manualPrice != null) return asset.manualPrice;
  if (asset.lastPrice != null) return asset.lastPrice;
  return null;
}

export interface Holding {
  assetId: string;
  asset: InvestmentAsset;
  result: HoldingResult;
  currentPrice: number | null; // nativa
  marketValueNative: number | undefined;
  unrealizedNative: number | undefined;
  /** Ultimo fx_rate (nativa→base) inserito per l'asset in questo portafoglio. */
  fxRate: number;
  marketValueBase: number | undefined; // ≈ (usa fxRate)
  unrealizedBase: number | undefined; // ≈
  realizedNative: number;
  realizedBase: number; // ≈
}

/** Deriva le holding di un portafoglio dai suoi trade. */
export function deriveHoldings(
  portfolioId: string,
  txs: InvestmentTransaction[],
  assets: InvestmentAsset[]
): Holding[] {
  const assetById = new Map(assets.map((a) => [a.id, a]));
  const byAsset = new Map<string, InvestmentTransaction[]>();
  for (const t of txs) {
    if (t.portfolioId !== portfolioId) continue;
    const arr = byAsset.get(t.assetId) ?? [];
    arr.push(t);
    byAsset.set(t.assetId, arr);
  }

  const holdings: Holding[] = [];
  for (const [assetId, list] of byAsset) {
    const asset = assetById.get(assetId);
    if (!asset) continue;
    const trades: Trade[] = list.map((t) => ({
      side: t.side, date: t.date, quantity: t.quantity, price: t.price, fees: t.fees,
    }));
    const result = computeHolding(trades);
    const currentPrice = resolveCurrentPrice(asset);
    // fx_rate più recente per data (fallback 1)
    const latestFx = [...list].sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.fxRate ?? 1;
    const mvNative = marketValue(result, currentPrice);
    const unNative = unrealized(result, currentPrice);
    holdings.push({
      assetId,
      asset,
      result,
      currentPrice,
      marketValueNative: mvNative,
      unrealizedNative: unNative,
      fxRate: latestFx,
      marketValueBase: mvNative != null ? mvNative * latestFx : undefined,
      unrealizedBase: unNative != null ? unNative * latestFx : undefined,
      realizedNative: result.realized,
      realizedBase: result.realized * latestFx,
    });
  }
  return holdings;
}

export interface PortfolioTotals {
  marketValueBase: number; // ≈ somma (holding aperte con prezzo noto)
  unrealizedBase: number; // ≈
  realizedBase: number; // ≈
  hasApproxFx: boolean; // true se qualche holding usa fx ≠ 1
  missingPrice: boolean; // true se qualche holding aperta non ha prezzo
}

export function portfolioTotals(holdings: Holding[]): PortfolioTotals {
  let mv = 0, un = 0, re = 0, approx = false, missing = false;
  for (const h of holdings) {
    if (h.fxRate !== 1) approx = true;
    re += h.realizedBase;
    if (h.result.quantity > 0) {
      if (h.marketValueBase == null) missing = true;
      else {
        mv += h.marketValueBase;
        un += h.unrealizedBase ?? 0;
      }
    }
  }
  return { marketValueBase: mv, unrealizedBase: un, realizedBase: re, hasApproxFx: approx, missingPrice: missing };
}

/** Aggregato su tutti i portafogli (per la card dashboard). */
export function globalTotals(
  txs: InvestmentTransaction[],
  assets: InvestmentAsset[],
  portfolioIds: string[]
): PortfolioTotals {
  const all = portfolioIds.flatMap((pid) => deriveHoldings(pid, txs, assets));
  return portfolioTotals(all);
}
```

- [ ] **Step 2: Verifica**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
git add src/lib/investments/holdings.ts
git commit -m "feat(investimenti): derivazione holding + risoluzione prezzo + aggregati"
```

---

## Task 9: Tipi mercato

**Files:**
- Create: `src/lib/market/types.ts`

- [ ] **Step 1: Scrivi**

```ts
export interface AssetSearchResult {
  symbol: string;
  name: string;
  type: string | null; // quoteType Yahoo
  exchange: string | null;
}

export interface HistoryPoint {
  t: number; // epoch seconds
  close: number;
}

export interface HistoryResult {
  symbol: string;
  currency: string | null;
  price: number | null; // regularMarketPrice
  series: HistoryPoint[];
}

export interface Quote {
  symbol: string;
  price: number;
  currency: string | null;
}
```

- [ ] **Step 2: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.
```bash
git add src/lib/market/types.ts
git commit -m "feat(investimenti): tipi market data"
```

---

## Task 10: Helper Yahoo (server-only)

**Files:**
- Create: `src/lib/market/yahoo.ts`

- [ ] **Step 1: Scrivi**

```ts
import "server-only";
import type { AssetSearchResult, HistoryResult, Quote } from "./types";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const BASE = "https://query1.finance.yahoo.com";

async function yfetch(url: string, revalidate: number): Promise<any> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`yahoo ${res.status}`);
  return res.json();
}

const RANGES = new Set(["1mo", "6mo", "1y", "5y", "max"]);
const INTERVALS = new Set(["1d", "1wk", "1mo"]);

export async function searchSymbols(q: string): Promise<AssetSearchResult[]> {
  const url = `${BASE}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=10&newsCount=0&listsCount=0`;
  const json = await yfetch(url, 300);
  const quotes: any[] = json?.quotes ?? [];
  return quotes
    .filter((x) => x.symbol)
    .map((x) => ({
      symbol: String(x.symbol),
      name: String(x.shortname ?? x.longname ?? x.symbol),
      type: x.quoteType ?? null,
      exchange: x.exchDisp ?? x.exchange ?? null,
    }));
}

export async function getHistory(symbol: string, range: string, interval: string): Promise<HistoryResult> {
  const r = RANGES.has(range) ? range : "1y";
  const i = INTERVALS.has(interval) ? interval : "1d";
  const url = `${BASE}/v8/finance/chart/${encodeURIComponent(symbol)}?range=${r}&interval=${i}`;
  const json = await yfetch(url, 600);
  const result = json?.chart?.result?.[0];
  const meta = result?.meta ?? {};
  const timestamps: number[] = result?.timestamp ?? [];
  const closes: (number | null)[] = result?.indicators?.quote?.[0]?.close ?? [];
  const series = timestamps
    .map((t, idx) => ({ t, close: closes[idx] as number }))
    .filter((p) => p.close != null && Number.isFinite(p.close));
  return {
    symbol,
    currency: meta.currency ?? null,
    price: meta.regularMarketPrice != null ? Number(meta.regularMarketPrice) : null,
    series,
  };
}

export async function getQuotes(symbols: string[]): Promise<Quote[]> {
  // Il v7 quote richiede crumb/cookie; usiamo il chart endpoint per-simbolo
  // (nessun crumb) e leggiamo meta.regularMarketPrice. Limitiamo il fan-out.
  const capped = symbols.slice(0, 25);
  const out = await Promise.all(
    capped.map(async (sym) => {
      try {
        const h = await getHistory(sym, "1mo", "1d");
        if (h.price == null) return null;
        return { symbol: sym, price: h.price, currency: h.currency };
      } catch {
        return null;
      }
    })
  );
  return out.filter((q): q is Quote => q != null);
}
```

Nota: `"server-only"` è un pacchetto già disponibile in Next 14 (nessuna install).
Se `AbortSignal.timeout` non è tipizzato, il target TS del progetto lo supporta a
runtime su Node 18+; in caso di errore tipi, sostituisci con
`AbortSignal.timeout` cast o rimuovi `signal` (la cache limita comunque le chiamate).

- [ ] **Step 2: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.
```bash
git add src/lib/market/yahoo.ts
git commit -m "feat(investimenti): helper Yahoo server-only"
```

---

## Task 11: Route proxy `/api/market/*`

**Files:**
- Create: `src/app/api/market/search/route.ts`
- Create: `src/app/api/market/history/route.ts`
- Create: `src/app/api/market/quote/route.ts`

- [ ] **Step 1: `search/route.ts`**

```ts
import { NextResponse } from "next/server";
import { searchSymbols } from "@/lib/market/yahoo";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 1 || q.length > 64) {
    return NextResponse.json({ error: "query non valida" }, { status: 400 });
  }
  try {
    const results = await searchSymbols(q);
    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json({ error: "fonte dati non disponibile" }, { status: 502 });
  }
}
```

- [ ] **Step 2: `history/route.ts`**

```ts
import { NextResponse } from "next/server";
import { getHistory } from "@/lib/market/yahoo";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^]{1,20}$/;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = (searchParams.get("symbol") ?? "").trim();
  const range = (searchParams.get("range") ?? "1y").trim();
  const interval = (searchParams.get("interval") ?? "1d").trim();
  if (!SYMBOL_RE.test(symbol)) {
    return NextResponse.json({ error: "simbolo non valido" }, { status: 400 });
  }
  try {
    const data = await getHistory(symbol, range, interval);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "fonte dati non disponibile" }, { status: 502 });
  }
}
```

- [ ] **Step 3: `quote/route.ts`**

```ts
import { NextResponse } from "next/server";
import { getQuotes } from "@/lib/market/yahoo";

export const runtime = "nodejs";
const SYMBOL_RE = /^[A-Za-z0-9.\-=^]{1,20}$/;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const raw = (searchParams.get("symbols") ?? "").trim();
  const symbols = raw.split(",").map((s) => s.trim()).filter((s) => SYMBOL_RE.test(s));
  if (symbols.length === 0) {
    return NextResponse.json({ quotes: [] });
  }
  try {
    const quotes = await getQuotes(symbols);
    return NextResponse.json({ quotes });
  } catch {
    return NextResponse.json({ error: "fonte dati non disponibile" }, { status: 502 });
  }
}
```

- [ ] **Step 4: Verifica tipi + build**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.
Run: `npm run build` → deve completare senza errori (le route entrano nel manifest).

- [ ] **Step 5: Verifica runtime (loggato)**

Avvia `npm run dev`. Le route sono protette dal middleware (richiedono sessione),
quindi testale da browser loggato oppure temporaneamente da terminale dopo il login.
Con l'app aperta e loggata, in DevTools Console:
```js
await (await fetch("/api/market/search?q=apple")).json()
// atteso: { results: [ { symbol: "AAPL", name: "Apple Inc.", type: "EQUITY", ... }, ... ] }
await (await fetch("/api/market/history?symbol=AAPL&range=1y&interval=1d")).json()
// atteso: { symbol:"AAPL", currency:"USD", price:<numero>, series:[{t,close},...] }
```

- [ ] **Step 6: Commit**

```bash
git add src/app/api/market
git commit -m "feat(investimenti): route proxy Yahoo (search/history/quote)"
```

---

## Task 12: Client mercato (browser)

**Files:**
- Create: `src/lib/market/client.ts`

- [ ] **Step 1: Scrivi**

```ts
import type { AssetSearchResult, HistoryResult, Quote } from "./types";

export async function searchAssets(q: string): Promise<AssetSearchResult[]> {
  const res = await fetch(`/api/market/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) return [];
  const json = await res.json();
  return json.results ?? [];
}

export async function getHistory(symbol: string, range = "1y", interval = "1d"): Promise<HistoryResult | null> {
  const res = await fetch(
    `/api/market/history?symbol=${encodeURIComponent(symbol)}&range=${range}&interval=${interval}`
  );
  if (!res.ok) return null;
  return res.json();
}

export async function getQuotes(symbols: string[]): Promise<Quote[]> {
  if (!symbols.length) return [];
  const res = await fetch(`/api/market/quote?symbols=${encodeURIComponent(symbols.join(","))}`);
  if (!res.ok) return [];
  const json = await res.json();
  return json.quotes ?? [];
}
```

- [ ] **Step 2: Verifica + Commit**

Run: `node_modules/.bin/tsc --noEmit -p .` → exit 0.
```bash
git add src/lib/market/client.ts
git commit -m "feat(investimenti): client market data (browser → route interne)"
```

---

## Task 13: Chiusura Piano 1 — verifica integrata

- [ ] **Step 1: Type-check completo**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: exit 0.

- [ ] **Step 2: Build**

Run: `npm run build`
Expected: build completata; nel report compaiono le route `/api/market/*`.

- [ ] **Step 3: Verifica dati in modalità Local (senza Supabase)**

Con `npm run dev` e SENZA env Supabase (modalità localStorage), da DevTools Console
verifica che lo store esponga le azioni (non ancora una UI):
```js
// L'app deve caricarsi senza errori; le nuove slice esistono nello state iniziale.
```
La verifica funzionale piena (crea portafoglio, registra trade, P&L) avviene nel
Piano 2 con la UI. Qui basta: tsc verde, build verde, app che parte.

- [ ] **Step 4: (Se si testa in remoto) applica la migrazione**

Apri Supabase → SQL Editor → incolla ed esegui `supabase_investments.sql`.
Verifica in `Database → Policies` che ci siano SOLO le 4 policy `fv user *` per
ognuna delle 3 nuove tabelle, ruolo `authenticated`.

---

## Self-Review (Piano 1)

- **Copertura spec:** §3 (modello dati) → Task 1-3; §4 (repository/store) → Task 4-6;
  §5 (proxy) → Task 9-12; §6 predicato → definito nel Piano 2 (usa `investmentTxId`
  introdotto qui); §8 (P&L) → Task 7; §9 (multi-valuta ≈) → Task 8. ✅
- **Type consistency:** `investmentTxId`, `InvestmentTransaction`, `computeHolding`,
  `resolveCurrentPrice`, `deriveHoldings`, `portfolioTotals` usati coerentemente.
- **Prossimo:** Piano 2 (UI + integrazione analytics/dashboard/movimenti + i18n).
