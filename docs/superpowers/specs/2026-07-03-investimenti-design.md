# Spec — Sezione Investimenti (iVault)

- **Data:** 2026-07-03
- **Stato:** approvato in brainstorming, in attesa di review dello spec scritto
- **Codename:** feature `investments`
- **Contesto:** nuova sezione dell'app di budget iVault (`Budget_Famiglia`). Vedi
  CLAUDE.md per stack e regole multi-tenant. Questo spec è la fonte per il piano
  d'implementazione (skill `writing-plans`).

---

## 1. Obiettivo e scope

Aggiungere una sezione **Investimenti** che permetta di:
tracciare portafogli multipli con asset multipli, cercare qualunque strumento
finanziario (azioni/ETF/crypto/commodities/FX) da una fonte gratuita, registrare
operazioni buy/sell con riflesso automatico nel bilancio generale, e vedere P&L
realizzato/non realizzato con grafico storico del titolo e marker delle proprie
operazioni.

### In scope (v1)

1. Portafogli multipli (CRUD), ciascuno con N asset.
2. Ricerca asset universale via Yahoo Finance (proxy server-side).
3. Operazione buy/sell con: data, prezzo di esecuzione, quantità, commissioni.
4. **Movimento collegato** nel bilancio generale (categoria + fornitore + conto),
   escluso dalle analisi di spesa/budget ma incluso nel saldo del conto.
5. P&L **realizzato** (costo medio ponderato) e **non realizzato** (prezzo live).
6. Grafico storico del titolo (recharts), **live al reload**, con **marker** delle
   operazioni (buy/sell) a data e prezzo.
7. Card "Investimenti" (valore + non realizzato) nella dashboard principale.
8. Bilingue IT/EN (chiavi `investments.*`) e dark-mode aware, come il resto dell'app.

### Fuori scope (rinviato a v2)

Dividendi/cedole, conversione FX automatica (v1 = cambio manuale), grafico
"valore del portafoglio nel tempo", benchmark/confronto indici, alert di prezzo,
candlestick avanzate, import/export Excel degli investimenti.

---

## 2. Decisioni chiave (confermate con l'utente)

| # | Decisione | Scelta |
|---|---|---|
| 1 | Rapporto Portafoglio ↔ Conti | Portafoglio = contenitore logico; il conto cassa si sceglie nel form |
| 2 | Metodo P&L | Costo medio ponderato |
| 3 | Valute | Valuta nativa dello strumento + cambio manuale sulla cassa |
| 4 | Fonte dati | Yahoo Finance via proxy + fallback prezzo manuale |
| 5 | Trattamento nei report/budget | Registra il movimento ma **escludi** da spese/budget/grafici categoria |
| 6 | Dashboard | Mostra il controvalore investito nella dashboard principale |
| A | Saldo vs card "Uscite" | Accettato: il BUY riduce il **saldo** del conto ma non entra nelle **spese**; le due cifre non si riconciliano in modo ingenuo, è voluto |
| B | Totale multi-valuta | Conversione con l'**ultimo `fx_rate` manuale** inserito per l'asset, etichetta "≈". Per-valuta = v2 |
| C | Libreria grafico | **recharts** (già nello stack), line/area + marker `ReferenceDot` |

---

## 3. Modello dati

Principio: le **holding sono derivate** dal registro operazioni (unica fonte di
verità). Nessuna tabella `holdings` materializzata (sarebbe da tenere in sync ad
ogni trade). Metadati asset + prezzo cache/fallback in una tabella asset dedicata.

### 3.1 Tabelle nuove (Supabase, snake_case)

Tutte con `user_id uuid NOT NULL` → `auth.users(id) ON DELETE CASCADE`, RLS strict
per-utente (4 policy `fv user {select,insert,update,delete}`, ruolo `authenticated`,
`user_id = auth.uid()`), e indice su `user_id`. Mirror in `types.ts` in camelCase.

**`investment_portfolios`**
```
id uuid pk, user_id uuid not null, name text not null, note text,
created_at timestamptz not null default now()
```

**`investment_assets`** — un record per (utente, simbolo)
```
id uuid pk, user_id uuid not null,
symbol text not null,            -- es. "AAPL", "BTC-USD", "SLVR.MI"
name text not null,              -- "Apple Inc."
asset_type text,                 -- quoteType Yahoo: EQUITY/ETF/CRYPTOCURRENCY/...
currency text not null,          -- valuta nativa di quotazione, es. "USD"
exchange text,                   -- "NMS", "MIL", ...
last_price numeric,              -- ultimo prezzo live noto (cache/fallback)
last_price_at timestamptz,
manual_price numeric,            -- override manuale (fallback esplicito)
manual_price_at timestamptz,
created_at timestamptz not null default now()
-- unique (user_id, lower(symbol))
```

**`investment_transactions`** — il ledger buy/sell
```
id uuid pk, user_id uuid not null,
portfolio_id uuid not null → investment_portfolios(id) on delete cascade,
asset_id uuid not null → investment_assets(id) on delete restrict,
side text not null check (side in ('buy','sell')),
date date not null,
quantity numeric not null check (quantity > 0),
price numeric not null check (price >= 0),   -- in valuta nativa dell'asset
fees numeric not null default 0,             -- in valuta nativa dell'asset
fx_rate numeric not null default 1,          -- nativa → valuta base (unità base per 1 unità nativa)
account_id uuid not null → accounts(id),     -- conto cassa
category_id uuid → categories(id),
vendor_id uuid → vendors(id),
notes text,
created_at timestamptz not null default now(),
updated_at timestamptz not null default now()
```

### 3.2 Colonna aggiunta a `transactions`

```
investment_tx_id uuid → investment_transactions(id) on delete cascade
```
- **Presenza = "movimento di cassa da investimento"**: è il marcatore che esclude
  la riga dalle analisi di spesa/budget (§6) e il link al trade.
- Link **mono-direzionale** (solo su `transactions`): niente doppio FK circolare.
- `ON DELETE CASCADE`: eliminando il trade sparisce anche il movimento di cassa.

### 3.3 Indici

```
idx_inv_portfolios_user            on investment_portfolios(user_id)
idx_inv_assets_user                on investment_assets(user_id)
uq_inv_assets_user_symbol (unique) on investment_assets(user_id, lower(symbol))
idx_inv_tx_user                    on investment_transactions(user_id)
idx_inv_tx_portfolio               on investment_transactions(portfolio_id)
idx_inv_tx_asset                   on investment_transactions(asset_id)
idx_tx_investment_tx_id            on transactions(investment_tx_id)
```

### 3.4 File SQL

Nuovo `supabase_investments.sql` nella root, **additivo e idempotente** (sul modello
di `supabase_planned.sql`): `create table if not exists`, `add column if not exists`,
policy `drop policy if exists` + `create policy`, `create index if not exists`, e
`notify pgrst, 'reload schema'` in coda. Aggiornare CLAUDE.md §3 (tabella file SQL)
e §15 (storia migrazioni, come **v5**).

---

## 4. Tipi, Repository e Store

### 4.1 `src/lib/types.ts` (camelCase)

```ts
export type InvestmentSide = "buy" | "sell";
export interface Portfolio { id; name; note?; createdAt }
export interface InvestmentAsset {
  id; symbol; name; assetType?; currency; exchange?;
  lastPrice?; lastPriceAt?; manualPrice?; manualPriceAt?; createdAt
}
export interface InvestmentTransaction {
  id; portfolioId; assetId; side: InvestmentSide; date;
  quantity; price; fees; fxRate;
  accountId; categoryId: string|null; vendorId: string|null;
  notes?; createdAt; updatedAt
}
```
`Transaction` guadagna `investmentTxId?: string | null`.
`AppState` guadagna `portfolios`, `investmentAssets`, `investmentTransactions`.

### 4.2 `Repository` (interfaccia comune Local + Supabase)

Nuovi metodi (stesso pattern `user_id: await this.userId()` su ogni mutation
Supabase, mapper `from*Row`/`to*Row`, mirror in `LocalRepository`):
```
upsertPortfolio / deletePortfolio
upsertInvestmentAsset
upsertInvestmentTransaction / deleteInvestmentTransaction
```
`load()`: aggiungere il fetch delle 3 tabelle (nessuna paginazione necessaria a
questi volumi; le transactions restano paginate come oggi). Se le tabelle non
esistono ancora (utente che non ha rieseguito lo SQL) → ritornare array vuoti e
lasciare che la UI mostri l'errore/fix (come già fa per `vendors`).

### 4.3 Store (`store.tsx` + `store-types.ts`)

Nuove azioni:
```
addPortfolio / updatePortfolio / deletePortfolio
addInvestmentTransaction(input)   // orchestrazione, vedi §5
deleteInvestmentTransaction(id)   // elimina trade → cascade movimento cassa
setManualPrice(assetId, price|null)
refreshQuotes(symbols[])          // aggiorna last_price via proxy (§7)
```

---

## 5. Integrazione col bilancio (movimento di cassa collegato)

`addInvestmentTransaction(input)` esegue in sequenza:

1. **Risolvi/crea asset**: se il simbolo non esiste in `investmentAssets`, crea la
   riga (metadati da input, arricchiti da `/api/market/history` al momento della
   selezione nel form). Aggiorna `lastPrice` se disponibile.
2. **Inserisci `investment_transactions`** (il trade).
3. **Crea il movimento di cassa** in `transactions` con `investmentTxId = trade.id`:
   - BUY → `kind: "expense"`, `amount = quantity*price*fxRate + fees*fxRate`
   - SELL → `kind: "income"`, `amount = quantity*price*fxRate − fees*fxRate`
   - `accountId`, `categoryId`, `vendorId` da form; `date` = data operazione;
     `vendor` denormalizzato come sempre; `checked=false`; `planned=false`.
4. Aggiorna lo state locale con entrambe le entità.

**Regole di coerenza**
- `deleteInvestmentTransaction`: elimina la riga `investment_transactions`; il
  movimento di cassa sparisce via `ON DELETE CASCADE`. Lo store rimuove entrambi.
- `deletePortfolio`: catena di cascade coerente — portfolio → (cascade)
  `investment_transactions` → (cascade) `transactions` collegate. Nessun movimento
  di cassa orfano.
- Il movimento di cassa collegato è **read-only** nella lista Movimenti: niente
  edit/delete indipendente. `transaction-row` mostra un badge "Investimento" che
  linka al trade. (Evita di rompere la coppia trade↔cassa.)
- **v1 semplificazione**: modificare un trade esistente non è supportato → si
  elimina e si ricrea. (L'edit inline arriverà con l'FX v2.)

---

## 6. Analytics: esclusione della cassa da investimento

Predicato condiviso (in `src/lib/analytics/pending.ts` o nuovo helper):
```ts
export const isInvestmentCash = (t: Transaction) => Boolean(t.investmentTxId);
```

**Escludono** la cassa da investimento (aggiungere `&& !isInvestmentCash(t)` al
filtro esistente `isRealized(t) && inScope(t, …)`):
- `summaries.ts`: `getMonthSummary`, `getPeriodSummary` (→ card Uscite/Entrate/Netto,
  cashflow chart via `getYearMonthly`, report mensili/annuali).
- `categories.ts`: `getCategoryBreakdown`, `getCategoryBreakdownByPeriod`,
  `getCategoryHierarchyByPeriod`.
- `vendors.ts`: `getVendorBreakdownByPeriod`.
- `budget.ts`: `getBudgetVsActualTree` (speso effettivo).
- `compare.ts`: `getCategoryHierarchyCompare`, `getVendorCompare`.

**NON escludono** (la cassa si è mossa davvero → resta nel saldo):
- `summaries.ts`: `getAccountBalance`.
- Dashboard `page.tsx`: `currentBalance` (bandone) e "saldo per conto".

**Conseguenza (decisione A)**: un BUY riduce il saldo ma non compare tra le uscite;
saldo e card-uscite non si riconciliano in modo ingenuo. È il comportamento voluto.

---

## 7. Dati di mercato (proxy Yahoo)

Route server-side sotto `src/app/api/market/`. **Auth-gated** (non in allowlist
middleware → richiedono sessione: previene l'uso come open-proxy). Nessuna modifica
alla CSP (le chiamate a Yahoo sono server→server).

### 7.1 Endpoint

- **`GET /api/market/search?q=<query>`**
  → Yahoo `https://query1.finance.yahoo.com/v1/finance/search?q=…&quotesCount=10&newsCount=0`
  → normalizza a `[{ symbol, name, type, exchange }]`.
- **`GET /api/market/history?symbol=<sym>&range=<r>&interval=<i>`**
  → Yahoo `https://query1.finance.yahoo.com/v8/finance/chart/<sym>?range=<r>&interval=<i>`
  → `{ currency, price: meta.regularMarketPrice, series: [{ t, close }] }`.
  Una sola chiamata dà **storico + prezzo live**. Endpoint **senza crumb/cookie**.
- **`GET /api/market/quote?symbols=<a,b,c>`**
  → valorizzazione portafoglio/dashboard; internamente chart-per-simbolo (con cache).
  → `[{ symbol, price, currency }]`.

`range` ∈ {`1mo`,`6mo`,`1y`,`5y`,`max`}, `interval` ∈ {`1d`,`1wk`,`1mo`} (whitelist).

### 7.2 Robustezza

- Header `User-Agent` browser-like (Yahoo blocca UA vuoto), `timeout` ~8s.
- Cache TTL: quote ~60s, history ~10min (in-memory o `next: { revalidate }`).
- Validazione input: `q` e `symbol` su charset ristretto; `range`/`interval` whitelist.
- Su ogni fetch OK, il client aggiorna `investment_assets.last_price/last_price_at`.
- **Fallback prezzo**: ordine di risoluzione del "prezzo corrente" =
  `manual_price` (se impostato) → `last_price` (cache) → live. Se tutto assente,
  P&L non realizzato mostra "—" con CTA "imposta prezzo manuale".

### 7.3 Client

`src/lib/market.ts`: `searchAssets`, `getHistory`, `getQuotes` (fetch verso le route
interne, tipizzati). Nessun accesso diretto a Yahoo dal browser.

---

## 8. P&L (costo medio ponderato)

Per ogni holding (portfolio × asset), operazioni in ordine di data:
- **buy:** `qty += q; costTot += q*price + fees; avg = costTot / qty`
- **sell:** `realized += (price*q − fees) − avg*q; qty −= q; costTot −= avg*q`
  (avg invariato).
- **Non realizzato** = `qty * (prezzoCorrente − avg)` (valuta nativa).

Tutti i calcoli in **valuta nativa** per-holding. Aggregati portafoglio/dashboard:
vedi §9. Vendite che eccedono la quantità posseduta: bloccate nel form con avviso.

---

## 9. Multi-valuta (v1)

- Prezzo, costo medio, P&L per-holding: **valuta nativa** dell'asset.
- Il movimento di cassa è già in **valuta base** (via `fxRate` inserito).
- **Totale portafoglio / card dashboard (decisione B)**: converto il valore
  corrente di ogni holding in valuta base con l'**ultimo `fx_rate`** inserito per
  quell'asset (o `1` se stessa valuta della base), e mostro il totale con prefisso
  **"≈"** + tooltip che spiega l'approssimazione.
- Valuta base = impostazione valuta dell'app (`getCurrency`, `src/lib/i18n/runtime`).
- **v2**: fonte FX live per conversione precisa + P&L in base con FX gain/loss.

---

## 10. UI

Coerente con le pagine esistenti: `PageHeader`, `Card`, `SearchPicker`,
`StatCard`, primitive `ui/*`, palette CSS vars + `dark:`.

### 10.1 Route e navigazione

- `src/app/(main)/investments/page.tsx` — lista portafogli + riepilogo.
- `src/app/(main)/investments/[portfolioId]/page.tsx` — dettaglio portafoglio.
- `src/app/(main)/investments/[portfolioId]/[assetId]/page.tsx` — dettaglio asset
  (sotto-route dedicata, per linkabilità/deep-link).
- `nav-items.ts`: voce `{ href: "/investments", key: "nav.investments",
  label: "Investimenti", icon: <lucide LineChart/CandlestickChart>, short: "Invest." }`
  posizionata dopo "Budget".

### 10.2 Pagina lista (`/investments`)

Riepilogo in alto (3 StatCard): **valore investito ≈**, **non realizzato ≈**,
**realizzato YTD ≈**. Sotto: portafogli come card (nome, valore ≈, non realizzato,
n. asset) + "Nuovo portafoglio" (dialog). `EmptyState` se nessun portafoglio.

### 10.3 Dettaglio portafoglio (`/investments/[portfolioId]`)

Header col nome + azioni ("Registra operazione", rinomina, elimina). Tabella
holding: asset (nome + simbolo + pallino colore via `pickColor`), quantità, costo
medio, prezzo corrente, valore, P&L non realizzato (verde/rosso), peso %. Riga →
dettaglio asset. Card realizzato del portafoglio.

### 10.4 Dettaglio asset

Grafico recharts (§11) con switch range 1M/6M/1A/5A e **marker** operazioni.
Riquadro posizione (qty, costo medio, valore, non realizzato). Elenco trade
dell'asset. Bottone "Imposta prezzo manuale" (fallback).

### 10.5 Form operazione (dialog)

1. **Asset**: `SearchPicker` alimentato da `/api/market/search` (debounce), oppure
   scelta tra gli asset già presenti nel portafoglio. Alla selezione, fetch
   `/api/market/history` per prezzo live + valuta.
2. **Operazione**: side (buy/sell), data, quantità, prezzo (nativa, precompilato
   col live), commissioni, `fx_rate` (precompilato `1` se stessa valuta della base).
3. **Cassa**: conto (Select), categoria + fornitore (riuso `SearchPicker` +
   `QuickCreate*` del form movimenti), **anteprima importo** movimento (live).
4. Submit → `addInvestmentTransaction` (§5).

### 10.6 Dashboard

Nuova card/sezione "Investimenti": valore ≈ + non realizzato ≈, link a
`/investments`. Inserita nella griglia esistente **senza** stravolgere il layout.
Modifica prudente a `page.tsx`.

### 10.7 i18n

Chiavi `investments.*` e `nav.investments` aggiunte a **entrambi** i blocchi
(IT ~riga 35, EN ~riga 924) di `src/lib/i18n/dictionaries.ts`. Nessun toast
hardcoded: sempre `t()`.

---

## 11. Grafico (recharts — decisione C)

- `LineChart`/`AreaChart` sul close storico (da `/api/market/history`).
- **Marker operazioni**: `ReferenceDot` per ogni trade (x = data, y = prezzo),
  verde = buy, rosso = sell, con tooltip (qty, prezzo). In alternativa `Scatter`
  overlay se i punti sono molti.
- **Live al reload**: fetch `useEffect` on mount; stato loading/errore; su errore
  mostra ultimo storico noto o messaggio.
- Nuovo componente `src/components/charts/asset-price-chart.tsx`, colori da CSS vars.
- Candlestick = v2 (richiederebbe `lightweight-charts`, +1 dipendenza).

---

## 12. Sicurezza (allineamento a CLAUDE.md §17)

- 3 tabelle nuove con `user_id NOT NULL` + FK cascade a `auth.users` + RLS strict
  `fv user *` (mai policy anon/`using(true)`) + indice `user_id` (regola §10.9).
- Ogni mutation Supabase propaga `user_id: await this.userId()`.
- Niente fallback a UUID legacy; lookup dinamici.
- Route `/api/market/*` **auth-gated** + validazione input (anti open-proxy/SSRF):
  host Yahoo fisso, nessun URL arbitrario dall'utente, solo `q`/`symbol`/`range`/
  `interval` sanitizzati.
- Eliminazione account in-app: le nuove tabelle cascano già via FK a `auth.users`.
- `tsc --noEmit` verde prima di ogni commit; `npm run build` prima del push.

---

## 13. Ordine di costruzione (fasi, ognuna con tsc verde)

1. **Data layer**: `types.ts`, `supabase_investments.sql`, mapper, `Repository`
   (Supabase + Local), store + store-types. Nessuna UI. tsc verde.
2. **Proxy Yahoo** + `src/lib/market.ts` + risoluzione prezzo/fallback/manuale.
   Verificabile via `curl` sulle route.
3. **Pagine Investimenti**: lista, dettaglio portafoglio, form buy/sell + P&L
   (valuta nativa). CRUD end-to-end.
4. **Grafico dettaglio asset** + marker + live-on-reload.
5. **Integrazione**: esclusione analytics (§6), card dashboard, badge read-only nei
   Movimenti, i18n IT/EN, aggiornamento CLAUDE.md §3/§11/§15.

---

## 14. Verifica

- `node_modules/.bin/tsc --noEmit -p .` verde ad ogni fase.
- `npm run build` prima del push.
- Prova manuale in **modalità Local** (senza Supabase) end-to-end: crea portafoglio,
  cerca un asset, registra buy + sell, verifica P&L, verifica che il movimento
  collegato compaia nei Movimenti, incida sul saldo e **non** nelle spese/budget.
- Prova proxy: `curl` su `/api/market/{search,history,quote}` (loggato).
- Prova fallback: simboli inesistenti / prezzo manuale.
- Applicare `supabase_investments.sql` su Supabase e ripetere in modalità remota.

---

## 15. Rischi noti

- **Yahoo non ufficiale**: può cambiare/rompersi senza preavviso → mitigato da
  cache `last_price` + prezzo manuale. Se cambia il contratto degli endpoint,
  l'adattamento è localizzato nelle 3 route `/api/market/*`.
- **FX approssimato (v1)**: il totale multi-valuta è "≈"; l'accuratezza piena è v2.
- **Codice condiviso**: analytics, dashboard, `transaction-row` — modifiche mirate,
  coperte da `tsc` e prova manuale; nessun refactor non correlato.
