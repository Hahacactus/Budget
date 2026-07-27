# Budget_Famiglia (FamilyVault) — Guida di Progetto per Claude Code

> Questo file descrive l'app **Budget_Famiglia** (codename interno: `familyvault`).
> **Nome pubblico/brand: `iVault`** (rebrand giugno 2026, ex "FamilyVault"). Il
> codename interno, il package, le chiavi `localStorage` (`familyvault.*`) e le
> cache (`fv-*`) restano invariati per non rompere i dati esistenti. L'app NON è
> più posizionata "per famiglie": copy neutro **"budget personale"**, è per tutti.
> NON ha NULLA a che fare con il progetto FaceUnlockAI. Sono due progetti distinti.
> Il CLAUDE.md di FaceUnlockAI vive in `/Users/lollo/FaceUnlockAI/CLAUDE.md` —
> non modificarlo da qui.

---

## ⚡ Stato attuale & prossimi passi (aggiornato 2026-07-04)

> **Serve per riprendere dopo un `/clear`.** Cosa è fatto, cosa manca, dove guardare.
> Dettagli nel log §11; i buchi noti in §12; sicurezza in §17.

### 📱 App iOS NATIVA offline-first (branch `feature/native-offline`) — DA MERGARE
- **Vera app** (Capacitor), NON più il guscio WKWebView: front-end impacchettato
  (`out/` via `npm run build:native`, esclude middleware//api/(public)//auth) →
  **si apre e funziona OFFLINE**, i dati vivono sul telefono, sync col cloud quando
  online. Elimina il rischio App Store 4.2. Progetto Xcode in **`ios/`** (Cap 8, SPM,
  niente CocoaPods), bundle id `app.iVault`, team `D47HTX9XTP`.
- **Local-first + sync**: `SyncRepository` (`src/lib/storage/sync.ts`) — mutazioni
  su `LocalRepository` + coda persistente; flush ordinato su `SupabaseRepository`
  (rete=retry backoff, permanente=scarto+`lastError`); `load()`=idrata→push→pull→
  replace; offline ritorna il locale. `getRepository()` sceglie Sync se `isNative()`.
  Storage durevole su Filesystem iOS (`driver.ts`). SQL **`supabase_sync.sql`**.
- **MULTI-DISPOSITIVO** (v7, live): sync ora vero multi-device — **LWW per-riga
  per ora di modifica** (`updatedAt` su tutte le entità, timbrato all'edit nello
  store; guardia DB `fv_lww_guard` che **rifiuta le scritture più vecchie**) +
  **Supabase Realtime** (StoreProvider si iscrive → refresh debounced; il client
  Realtime va autenticato col JWT o le RLS non consegnano). Vale web + nativo.
- **Auth client-side** nel nativo (supabase-js, sessione in Capacitor Preferences);
  `AuthGate` sostituisce il middleware; marker login per l'avvio offline. CORS
  allowlist per le origin native su `/api/market/*` e `/api/account/delete` (+bearer).
- **Funzioni native**: **Face ID app-lock** (`@capgo/capacitor-native-biometric`,
  `AppLockGate` + toggle in Impostazioni), **export Excel via Share sheet**.
- **Verificato**: web build invariata + `build:native` + build simulatore OK; E2E
  login→bootstrap→movimento→**sync su Supabase** (bug FK id-legacy trovato&risolto
  in `migrateToV3`, vedi §12). **NON ancora verificato su iPhone reale** (serve
  Apple Developer 99$/anno) né Face ID/Share sheet interattivi (simulatore).
- **Per andare live**: vedi `docs/app-store-checklist.md` (iscrizione Apple, firma,
  TestFlight, App Store Connect). La PWA `/scarica` resta per il web.

### ✅ Fatto e in produzione (`budget-sooty-theta.vercel.app`)
- **App tradotta IT/EN** (in-app completo) + **Excel export/import bilingue**
  ri-importabile. Guida: `docs/i18n.md`.
- **Sito pubblico bilingue IT/EN** (`(public)`: landing `/scarica` + legali +
  `/delete-account`): lingua scelta **lato server** da `getPublicLocale()` (cookie
  `fv-locale` + `Accept-Language` → auto-detect) + toggle IT/EN nell'header. Le
  pagine pubbliche sono ora `ƒ` (dynamic). Legali con clausola "prevale l'italiano".
- **Auto-detect lingua** anche nell'app (LocaleProvider); app↔sito in sync via `fv-locale`.
- **Movimenti pianificati/ricorrenti** (Fase 5 #13): `planned`/`seriesId`,
  realizzazione data-driven (`isPending`/`isRealized` in `src/lib/analytics`).
- **Eliminazione account in-app** (Impostazioni → "Zona pericolosa", type-to-confirm)
  + `POST /api/account/delete` + pagina pubblica `/delete-account`. **Attiva**: la
  `SUPABASE_SERVICE_ROLE_KEY` è già in `.env.local` e su Vercel (Production+Development).
  Requisito App Store/Play. Vedi §17.
- **Store readiness**: manifest con `id` + icone `maskable`. Checklist completa in
  `docs/app-store-checklist.md` (resta, NON-codice: `assetlinks.json`, packaging
  Bubblewrap/PWABuilder, Data Safety form, wrapper Apple con feature native).
- **Fix menu "Nuovo movimento"**: il dialog non si chiude più selezionando/creando
  fornitore o categoria dai popover (guardia `data-radix-popper-content-wrapper` in
  `DialogContent`); UX mobile di SearchPicker/quick-create sistemata.

### ▶️ Prossimi passi (ordine deciso con l'utente)
1. **Pagina Investimenti** — ✅ IMPLEMENTATA sul branch `feature/investments`
   (portafogli, asset, buy/sell con **movimento di cassa collegato**, P&L a costo
   medio, grafico prezzo con marker via proxy Yahoo `/api/market/*`, card dashboard).
   **Per andare live**: applicare `supabase_investments.sql` su Supabase + merge del
   branch su `main`. Spec e piani in `docs/superpowers/`.
2. **Grande giro di bug-fixing.**
3. **Review codice + sicurezza** — l'utente fornirà LUI i prompt: **non avviarla di
   tua iniziativa**, aspetta il suo via.

### 📌 In sospeso / da confermare
- **Email Supabase (Dashboard, ~5 min)**: redirect allowlist (`/login/confirmed` +
  `/login/reset`) ⭐obbligatoria per conferma/reset ben atterrati, template branded
  e SMTP custom (mittente "BudgetBase") → istruzioni + template pronti in
  **`docs/supabase-email-setup.md`** (config GoTrue non raggiungibile da API/MCP).
- **Dominio sito marketing**: liberi `budgetbase.it` (registrar esterno, Vercel non
  vende .it), `getbudgetbase.com` / `usebudgetbase.com` ($11.25/anno su Vercel),
  `budgetbase.dev` ($9.99). Presi: .app/.com/.io/.co/.net/.eu. Acquisto = utente.
- ~~**Email di contatto legale**~~: RISOLTO (Fase 5, 2026-07-06). Contatto legale
  confermato `lollofilipetta@gmail.com`; **Titolare del trattamento: Lorenzo
  Filipetta**. Costanti centralizzate in `src/components/legal/legal-meta.ts`.
- La `SUPABASE_SERVICE_ROLE_KEY` è stata incollata in chat una volta → l'utente può
  **ruotarla** in Supabase (rotea anche l'anon key → aggiornare entrambe le env).
- `SUPABASE_SERVICE_ROLE_KEY` NON è su Vercel **Preview** (la CLI dava errore): le
  deploy di preview/PR non possono eliminare account finché non si aggiunge da dashboard.

### 📚 Documenti chiave
- `docs/i18n.md` — traduzione: architettura, aggiungere una lingua, buchi noti.
- `docs/app-store-checklist.md` — requisiti + gap App Store / Google Play.
- `iVault-battlecard-2026-06-30.html` (root, untracked) — analisi competitiva.

---

## 1. Cos'è questo progetto

App web Next.js per la **gestione del budget personale** (per tutti, non solo
famiglie). Tracking di movimenti (entrate/uscite), categorie con sotto-categorie,
fornitori, budget pianificati per periodo (mensile/trimestrale/annuale),
**movimenti pianificati/ricorrenti**, report, multi-conto, OCR scontrini,
import/export Excel bilingue, multi-utente con isolamento dati per utente,
**interfaccia e sito IT/EN**, eliminazione account in-app.

- **Repo Git**: `https://github.com/Hahacactus/Budget.git`
- **Path locale**: `/Users/lollo/Desktop/Budget_Famiglia`
- **Hosting**: Vercel (auto-deploy on push to `main`)
- **DB / Auth**: Supabase (Postgres + Auth **password**, public signup — vedi §7)
- **Local dev DB**: localStorage (vedi `src/lib/storage/local.ts`) — fallback
  automatico quando le env Supabase mancano.

---

## 2. Stack tecnico

```
Next.js 14 (App Router) — TypeScript strict
├── @supabase/ssr            Auth + DB con cookie-based sessions
├── @supabase/supabase-js    Client REST/PostgREST
├── React 18                 UI
├── Tailwind CSS             Styling con CSS vars per dark mode
├── Radix UI                 Headless components (Select, Dialog, Tabs, ecc.)
├── lucide-react             Icone
├── recharts                 Grafici (cashflow, categorie, comparison)
├── date-fns                 Date handling
├── xlsx                     Import/export Excel/CSV
├── tesseract.js             OCR scontrini (lato client)
└── uuid v4                  Id generation
```

Comandi standard:
```bash
cd /Users/lollo/Desktop/Budget_Famiglia
npm run dev        # http://localhost:3000
npm run build      # production build (esegue ANCHE il lint — gate attivo)
npm run lint       # funziona di nuovo (Fase 7); il codebase è lint-clean
node_modules/.bin/tsc --noEmit -p .   # type check standalone
```

> **Lint & build**: da Fase 7 (2026-07-06) `eslint-config-next` torna a
> caricarsi in locale, il codebase è **lint-clean** (0 errori/0 warning) e
> `eslint.ignoreDuringBuilds` è stato RIMOSSO: il lint è di nuovo un gate di
> build, identico in locale e su Vercel. Valida con `tsc --noEmit` + `npm run
> build` prima del push.

---

## 3. Mappa del codice

```
src/
├── app/
│   ├── (main)/              Tutte le route protette (richiedono login)
│   │   ├── page.tsx         Dashboard
│   │   ├── accounts/        Gestione conti
│   │   ├── budget/          Budget per categoria, mensile/trimestrale/annuale
│   │   ├── categories/      CRUD categorie + sotto-categorie
│   │   ├── import/          Import Excel/CSV (rigoroso, no auto-create); badge
│   │   │                "X errori" cliccabile con ↑↓ navigation + scrollIntoView;
│   │   │                modale "Rivedi e correggi" con select editabile + delete per riga
│   │   ├── reports/         Report annuali, mese-per-mese, drill-down
│   │   ├── scan/            OCR scontrini
│   │   ├── settings/        Account, tema, lingua, valuta, export, ricarica,
│   │   │                    **Zona pericolosa → elimina account**
│   │   ├── sharing/         Condivisione (ex «Famiglia»): SOLO gestione gruppo
│   │   │                (invito/membri/cosa condivido). I dati condivisi si
│   │   │                guardano nelle pagine con lo switcher [I miei|nome|
│   │   │                Insieme] (SharedScopeProvider, lib/groups/scope-context)
│   │   ├── transactions/    Lista movimenti (filtri, multi-select, search)
│   │   └── vendors/         CRUD fornitori
│   ├── (public)/            Sito pubblico bilingue (NO auth, NO Store): landing
│   │                        /scarica + legali /privacy /cookie /termini +
│   │                        /delete-account. Lingua: getPublicLocale (cookie)
│   ├── api/
│   │   ├── auth/{signin,signup}/  Auth POST server-side (form nativo → 303)
│   │   └── account/delete/  Elimina account (service_role, vedi §17)
│   ├── auth/signout/        Route handler logout
│   ├── login/               Pagina login (email + password)
│   ├── globals.css          Tailwind + CSS vars (light/dark) + .legal-prose
│   └── layout.tsx           Root layout (StoreProvider, ThemeProvider)
├── components/
│   ├── charts/              Recharts wrappers (donut, bars, cashflow, ecc.)
│   ├── dashboard/           Stat cards
│   ├── landing/             Sito pubblico: DownloadCta, AppPreview, LegalShell,
│   │                        LanguageToggle, os-logos
│   ├── legal/               Testi legali condivisi (privacy/terms/cookie body) + LegalModal in-app
│   ├── layout/              Sidebar, topbar, account-switcher, page-header
│   ├── onboarding/          Welcome nativo, tour guidato (coach-mark), tip pagina
│   ├── pwa/                 Service worker hooks
│   ├── transactions/        TransactionForm, TransactionRow
│   └── ui/                  Primitive shadcn-style (Button, Card, Dialog…)
├── lib/
│   ├── account-context.tsx  Conto attivo selezionato (cross-page state)
│   ├── analytics/           Calcoli derivati decomposti (budget, categories,
│   │                        vendors, compare, summaries, periods) + pending.ts
│   │                        (isPending/isRealized per i movimenti pianificati)
│   ├── color-utils.ts       Light/dark contrast helpers
│   ├── export.ts            Excel export (header/valori/fogli localizzati IT/EN;
│   │                        ri-importabile — vedi docs/i18n.md §5)
│   ├── i18n/                Lingua + valuta (it/en): config, runtime, dictionaries,
│   │                        locale-context, server-locale (public). Guida: docs/i18n.md
│   ├── onboarding/          flags (welcome/tutorial/tip) + steps (modello puro tour)
│   ├── import-strict.ts     Parser strict per import movimenti (con suggestions +
│   │                        `applyManualOverride`; header IT/EN via HEADER_ALIASES)
│   ├── import.ts            Parser categorie/vendors (header IT/EN)
│   ├── ocr/                 OCR scontrini: parse.ts (parser IT puro: totale/data/
│   │                vendor), suggest.ts (suggerimenti categoria+fornitore incrociati
│   │                coi dati utente), preprocess.ts (grigio+contrasto), index.ts (runOcr)
│   ├── recurrence.ts        Date occorrenze per movimenti ricorrenti
│   ├── safe-redirect.ts     safeNext(): valida ?next= (anti open-redirect, §17)
│   ├── schema-fix.ts        SQL fix copy-to-clipboard + open Supabase
│   ├── search.ts            Search query parsing
│   ├── seed.ts              SEED_*, PRIMARY_ACCOUNT_ID, UNKNOWN_VENDOR_ID,
│   │                        getSystemVendorId, localizedVendorName
│   ├── storage/
│   │   ├── index.ts         getRepository: Supabase se configurato, sennò Local
│   │   ├── local.ts         LocalRepository (localStorage)
│   │   └── supabase.ts      SupabaseRepository (Postgres + RLS)
│   ├── store.tsx            StoreProvider + useStore hook (single source of truth)
│   ├── supabase/
│   │   ├── client.ts        Browser Supabase client (singleton)
│   │   ├── server.ts        Server Components/Actions client
│   │   ├── route.ts         Route Handler client (scrive i cookie di sessione)
│   │   ├── admin.ts         Client service_role SOLO server (elimina account)
│   │   └── middleware.ts    updateSession (token refresh + auth gate)
│   ├── theme-context.tsx    Light/dark/auto + persist
│   ├── types.ts             AppState, Account, Category, Vendor, Transaction,
│   │                        BudgetEntry, Repository, BudgetPeriod
│   └── utils.ts             cn(), formatMoney, formatDate, monthName (localizzati)
└── middleware.ts            Next middleware → updateSession
```

**File SQL da lanciare su Supabase** (nella radice del progetto):

| File | Quando lanciarlo |
|---|---|
| `supabase_schema_v2.sql` | Solo se NON l'hai mai lanciato. Crea le tabelle base (accounts, categories, vendors, transactions, budgets) e fa la migrazione v2→v3. **Idempotente** + **safe se già esiste multi_tenant**. |
| `supabase_subcategories.sql` | Migrazione minore per parent_id (incluso anche in v2). |
| `supabase_fix_rls.sql` | Patch RLS storica (preliminare al multi-tenant). |
| `supabase_multi_tenant.sql` | **Lancia QUESTO per attivare l'isolamento per-utente.** Aggiunge `user_id NOT NULL` su tutte le tabelle, fa backfill dei dati esistenti al primo utente, attiva RLS strict (`user_id = auth.uid()`). |
| `supabase_investments.sql` | **Sezione Investimenti (v5).** Crea `investment_portfolios`, `investment_assets`, `investment_transactions` + colonna `transactions.investment_tx_id` + RLS strict per-utente + indici. Additivo/idempotente. Da lanciare per abilitare gli Investimenti in modalità Supabase. |
| `supabase_groups.sql` | **Fase 3 — Collegamenti account (v8), oggi sezione «Condivisione».** Crea `groups`/`group_members`/`group_shares`/`group_share_category_exclusions` + RLS strict + funzioni membership (`fv_create_group`/`fv_join_group`/…) + funzioni di accesso condiviso `fv_group_*` (SECURITY DEFINER, guardate) + funzioni edit (`fv_group_add/update/delete_transaction`) + hardening (revoke fv_* ad anon). **Agg. 2026-07-10 (sharing-v2)**: `fv_category_allowed` (categoria del proprietario ∧ non esclusa) usata da picker+add+update; guardia vendor-del-proprietario; le 4 tabelle gruppo nella publication `supabase_realtime`; default nome gruppo 'Gruppo'. Additivo/idempotente. **APPLICATO live.** |
| `supabase_scan_memory.sql` | **Scan v3 — Apprendimento scansione (v9).** Crea `scan_memory` (impronta esercente per-utente → fornitore/categoria/conto, unique `(user_id, fingerprint)`, FK `ON DELETE SET NULL`) + RLS strict per-utente + indice + `updated_at`/`fv_lww_guard` (LWW multi-device) + publication `supabase_realtime`. Additivo/idempotente. **APPLICATO live.** |
| `supabase_recurring_rules.sql` | **Movimenti ricorrenti come REGOLA (v12).** Crea `recurring_rules` (cadenza + finestra + `active`; `end_date` null = senza fine) + indice UNICO `(series_id, date)` su `transactions` (guardia anti-doppione fra dispositivi) + RLS strict + LWW + publication realtime. Il movimento nasce quando la sua data arriva: NIENTE righe future. Additivo/idempotente. **APPLICATO live.** |
| `supabase_receipts_storage.sql` | **Scontrini su Storage (v10).** Bucket privato `receipts` (path `<user_id>/<tx_id>`, file_size_limit 10 MB) + 4 policy RLS per-utente su `storage.objects`. La colonna `transactions.receipt_image` resta come flag (`@receipt`/null), mai più base64 in tabella. Additivo/idempotente. **APPLICATO live** (+ migrazione dati one-shot col service role: 27 immagini colonna→bucket). |

---

## 4. Concetti chiave del dominio

### Multi-conto (Accounts)
Ogni utente ha N conti. Ogni movimento è legato a un conto.
- `PRIMARY_ACCOUNT_ID` (`00000000-0000-0000-0000-000000000001`) era il
  conto seed globale prima del multi-utente. **Dopo multi-tenant**: questo
  uuid esiste solo per il primo utente. Gli utenti successivi hanno il loro
  account "Principale" con uuid generato (`uuid()`) al primo login.
- `defaultAccountId()` nello store ritorna il primo account dello state
  (non più l'uuid fisso) — funziona correttamente per qualunque utente.

### Categorie
- 2 livelli: `parent_id` self-reference (max 1 livello di nesting, una
  sotto-cat. non può avere sotto-sotto-cat.).
- `kind: "income" | "expense"` separa entrate da uscite.
- Eliminare un padre → figli promossi a top-level (`parent_id = null`).

### Fornitori (Vendors)
- Entità prima classe con id, nome (unique per-utente case-insensitive),
  colore, note.
- Esiste un **Vendor di sistema** "Sconosciuto" (`isSystem = true`) che
  riceve i movimenti senza fornitore esplicito — non è eliminabile né
  rinominabile.
- `UNKNOWN_VENDOR_ID` (`00000000-0000-0000-0000-000000000099`) come per
  PRIMARY_ACCOUNT_ID è legacy: solo il primo utente ha questo uuid. Gli
  altri utenti hanno il loro Sconosciuto con uuid fresco.
- **Per scrivere codice multi-tenant safe**: usa sempre
  `getSystemVendorId(state.vendors)` (vedi `src/lib/seed.ts`) invece
  dell'uuid fisso.

### Movimenti (Transactions)
- `kind: "income" | "expense"`, `accountId`, `categoryId | null`,
  `vendorId | null`, `vendor` (nome denormalizzato, copy of vendors[id].name),
  `amount > 0`, `notes`, `checked` (verificato), `receiptImage`.
- `vendor` è denormalizzato per export e legacy compatibility — viene
  aggiornato automaticamente in `updateVendor` per tenere lo storico
  coerente con eventuali rinomine.

### Budget
- 3 periodi: `monthly | quarterly | yearly`. `monthKey` è la chiave del
  periodo: `"2026-04"`, `"2026-Q2"`, `"2026"`.
- `accountId` può essere `null` = budget **complessivo** (cross-conto).
- Derivazione automatica: se hai un budget yearly e nessuno
  monthly/quarterly per la stessa categoria, il budget yearly viene
  diviso pro-quota (`getDerivedBudget` in `src/lib/analytics.ts`).
- "Budget effettivo" del padre = `directBudget + sum(children.directBudget)`.

---

## 5. Multi-utente (RLS per-utente)

### Architettura
Tutte e 5 le tabelle (`accounts`, `categories`, `vendors`, `transactions`,
`budgets`) hanno una colonna `user_id uuid NOT NULL` con FK a
`auth.users(id) ON DELETE CASCADE`. Le RLS permettono al singolo utente
di vedere/scrivere solo le righe con `user_id = auth.uid()`.

Quattro policy separate per tabella (più granulari di una sola "fv user all"):
- `fv user select` — `using (user_id = auth.uid())`
- `fv user insert` — `with check (user_id = auth.uid())`
- `fv user update` — `using ... with check ...`
- `fv user delete` — `using ...`

### Bootstrap nuovo utente
Quando un utente nuovo fa login per la prima volta e ha `0 accounts + 0
categories + 0 vendors`, `SupabaseRepository.load()` chiama
`bootstrapNewUser(uid)` che crea:
- 1 account "Principale" (uuid fresco, color #3b82f6)
- 1 vendor "Sconosciuto" (uuid fresco, isSystem=true)
- 12 categorie seed (vedi `SEED_CATEGORIES` in `src/lib/seed.ts`)

### Self-heal vendor di sistema
Se un utente ha account o categorie ma NON ha un vendor con
`isSystem = true`, `load()` glielo crea automaticamente (caso edge per
utenti legacy o stato corrotto).

### Regole d'oro per modifiche multi-tenant safe
1. **Nelle insert/upsert dello SupabaseRepository**: includi sempre
   `user_id: await this.userId()`.
2. **Nei row mappers**: NON fare fallback all'`UNKNOWN_VENDOR_ID` legacy
   (cross-user pericoloso) o all'`PRIMARY_ACCOUNT_ID` legacy. Usa sempre
   id già passati dallo store.
3. **Nei componenti che cercano il vendor di sistema**: usa
   `getSystemVendorId(vendors)` da `src/lib/seed.ts`, mai l'uuid fisso.
4. **Negli script SQL**: ogni INSERT seed deve essere wrappata in un
   `do $$ ... end $$` che rileva se la colonna `user_id` esiste e in
   tal caso include `user_id = (select id from auth.users order by
   created_at asc limit 1)`. Vedi `supabase_schema_v2.sql` per esempio.
5. **Le policy RLS si combinano in OR**: se sopravvive una sola policy
   `for X to public using (true)` o anche `to authenticated using (true)`,
   essa SCAVALCA qualunque policy strict. Quando aggiungi le strict
   per-utente, devi droppare TUTTE le policy aperte preesistenti — non
   basta lasciarle e aggiungere le nuove. Vedi `supabase_multi_tenant.sql`
   sezione "Policy storiche da supabase_fix_rls.sql" + il loop dinamico.
6. **Bootstrap nuovo utente**: il segnale critico è "ha 0 accounts". NON
   richiedere "vuoto su tutte e 3 le tabelle" perché un self-heal
   precedente potrebbe aver creato solo il vendor di sistema, lasciando
   l'utente bloccato (0 accounts → nessun account_id valido per le
   transactions → FK violation). Vedi `SupabaseRepository.load()`.

---

## 6. Storage abstraction

Lo `Repository` (`src/lib/types.ts`) è l'interfaccia comune tra Local
(`localStorage`) e Supabase. `getRepository()` (`src/lib/storage/index.ts`)
sceglie automaticamente Supabase se `NEXT_PUBLIC_SUPABASE_URL` e
`NEXT_PUBLIC_SUPABASE_ANON_KEY` sono settati, sennò Local.

Metodi del `Repository`:
- accounts: `upsertAccount`, `deleteAccount`
- categories: `upsertCategory`, `deleteCategory`, `bulkInsertCategories`
- vendors: `upsertVendor`, `deleteVendor`, `bulkInsertVendors`
- transactions: `upsertTransaction`, **`bulkInsertTransactions`**,
  `deleteTransaction`, `deleteTransactionsByVendor`
- budgets: `upsertBudget`, `deleteBudget`
- misc: `load()` (**paginato** su Supabase — vedi sotto), `clearAll()`, `isRemote: boolean`

### Fetch paginato in `load()` — limite PostgREST risolto

PostgREST impone `db-max-rows = 1000` per default: senza paginazione,
`.select("*")` restituisce al massimo 1000 righe e i movimenti più vecchi
spariscono silenziosamente. `SupabaseRepository.load()` chiama
`loadAllTransactionsPaginated()` che:
- Fa round-trip da 1000 righe ciascuno usando `.range(from, to)`
- Ordina con tie-breaking stabile: `date DESC, created_at DESC, id ASC`
  (evita duplicati/mancanze ai confini di pagina)
- Si ferma quando una pagina è "corta" (fine dati) o al cap di **10 000**
  movimenti (protezione client)

**Regola**: se in futuro aggiungi query `.select()` su transactions per
export o report, usa sempre `.range()` in loop oppure accetta il limite
1000 consapevolmente (per query di soli ultimi N movimenti va bene).

### Bulk insert/delete/update atomici (10k+ movimenti supportati)
`bulkInsertTransactions` / `bulkDeleteTransactions` / `bulkUpdateTransactions`
esistono per evitare il pattern "N awaits in sequenza" che su file di
centinaia di righe causava:
- duplicati (se una tab perdeva il focus e ricaricava nel mezzo)
- perdite (state stale che sovrascriveva il nuovo)
- rate-limit Supabase
- lentezza enorme (1000 righe × 50ms/round-trip = 50s)

Implementazione:
- LocalRepository: dedup/filtro interno su id, single write per operazione.
- SupabaseRepository:
  - insert: chunk di **200** righe (limite payload PostgREST + return rows)
  - delete: chunk di **500** id (`DELETE … WHERE id IN (…)`)
  - update: chunk di **500** id (`UPDATE … SET … WHERE id IN (…)`)
  - tutti gli insert ricevono `user_id`. update auto-denormalizza `vendor`
    name dal `vendorId` se cambia solo il vendor.

Lo `store.bulkAddTransactions/bulkDeleteTransactions/bulkUpdateTransactions`
aggiungono:
- **lock `refreshLockRef`** sul refresh-on-focus durante l'operazione (sennò
  un focus a metà ricaricherebbe lo state e rompe l'invariant)
- reload completo dello state alla fine in remote mode (DB = source of truth).

### Lag-free a 10k+ movimenti — la pagina movimenti
Tre tecniche combinate per evitare lag su dataset grandi:

1. **Lazy render con `displayLimit` (PAGE_SIZE=100)**: `transactions/page.tsx`
   non renderizza tutto `filtered` ma solo le prime N righe. Un
   IntersectionObserver alla base della lista incrementa il limit di
   100 alla volta quando l'utente scrolla. Bottone "Mostra tutti i N"
   per chi vuole vedere tutto subito (es. ricerca).
2. **`React.memo` su `TransactionRow`** con custom equality che confronta
   solo i campi visibili (transaction, category id/color/name, account
   id/color/name, selected). Senza memo ogni keystroke nella search
   re-renderebbe tutte le righe in DOM.
3. **Debounce 180ms sulla search**: il `useMemo` del filter non parte ad
   ogni keystroke ma quando l'utente smette di typing per 180ms.

Indici DB rilevanti (vedi `supabase_multi_tenant.sql` + migrazione
`tx_perf_indexes_for_10k`):
- `transactions(user_id)` — RLS lookup
- `transactions(user_id, date desc)` — query principale "tutti i miei
  movimenti per data"
- `transactions(account_id)` — filtro scope conto
- `transactions(vendor_id)` — filtro vendor + bulk-delete-by-vendor
- `transactions(category_id)` — filtro categoria
- `budgets(user_id, month_key, period)` — query principale pagina budget

**Misurazione**: la pipeline pura JS (filter+sort+slice) su 10k righe è
sotto i 5ms anche nel worst-case (tutti i filter "all", sort completo).
Il problema era il render DOM di 1000+ righe — ora limited a 100 al
primo paint.

---

## 7. Auth flow

Password-based via Supabase, tramite **form HTML nativo** che fa POST a una
**Route Handler server-side** (NON XHR client-side). Essenziale per i password
manager: Safari/Apple Keychain offre di salvare la password solo dopo una vera
submit di form + navigazione HTTP (vedi Step C, §11/§17). Flow:
1. User digita email + password su `/login` (form nativo `method="post"`):
   - Tab **Accedi** → POST `/api/auth/signin` → `signInWithPassword`
   - Tab **Crea account** → POST `/api/auth/signup` → `signUp` (minlen 8)
2. La Route Handler autentica lato server e risponde con **redirect 303**:
   - signin OK → 303 a `next`, cookie sessione settati sul redirect (via
     `createRouteClient`, `src/lib/supabase/route.ts`)
   - signup con email confirmation ON → 303 a `/login/check-email`
   - errore → 303 a `/login?error=<code>&mode=…&email=…` (messaggi mappati da
     un `switch`, mai riflessi raw → no XSS reflection)
   - **Nota**: gli input email/password NON sono `disabled` durante la submit
     (un input disabled è escluso dal body della POST nativa → credenziali
     perse). Solo il bottone si disabilita.
3. `src/middleware.ts` (`updateSession`) intercetta ogni request:
   - Refresha il token se serve
   - Se non autenticato e su rotta privata → redirect `/login`
   - Se autenticato e su `/login` → redirect `/` (home)
4. I client `@supabase/ssr` leggono i cookie automaticamente, l'utente è
   `authenticated` per le RLS.

**Public signup attivo** (da maggio 2026). Chiunque conosca l'URL può
registrarsi. RLS multi-tenant strict (vedi §5) garantisce l'isolamento
dati. Per chiudere le registrazioni (es. per moderazione):
Supabase Dashboard → Authentication → Providers → Email → `Enable signups` OFF.

**Allowlist middleware**: pubbliche SOLO (match esatto, no prefix): `/login`,
`/login/check-email`, `/auth/signout`, `/api/auth/signin`, `/api/auth/signup`.
Gli ultimi due sono gli endpoint POST del form di auth → devono restare
raggiungibili senza sessione. Sono inoltre pubbliche le pagine del gruppo
`(public)` — `/scarica` (landing + installazione PWA), `/privacy`, `/cookie`,
`/termini`, `/delete-account` — che NON montano lo Store. Sono **bilingui IT/EN**
e server-rendered (`ƒ` dynamic): la lingua è letta lato server da
`getPublicLocale()` (cookie `fv-locale` + `Accept-Language`; vedi `docs/i18n.md`).
`POST /api/account/delete` NON è nell'allowlist (richiede sessione — vedi §17).

**Open-redirect protection**: il parametro `?next=` è validato da `safeNext()`
(`src/lib/safe-redirect.ts`, helper condiviso client+server). Accetta solo path
interni: blocca `//host`, `/\host`, URL assolute e i trick di normalizzazione
dot-segment (`/..//host` → `//host`). Vedi §17.

---

## 8. Tema (light/dark)

`src/lib/theme-context.tsx` gestisce 3 stati: `light | dark | auto`.
- Persiste su localStorage
- `auto` rispetta `prefers-color-scheme` di sistema
- Toggle in topbar (mobile) + popover sidebar (desktop)
- Tutte le palette sono in CSS vars (`globals.css`): `--primary`, `--income`,
  `--expense`, `--warn`, `--muted-foreground`, ecc. + le varianti `*-soft`
  per gli sfondi tinted.

**Sito pubblico dark-aware** (giugno 2026): la landing `/scarica` e le pagine
legali (`src/app/(public)/*`) sono art-directed con colori espliciti (hex) MA
con i `dark:` variant di Tailwind → seguono il tema (default `system`), con un
`ThemeToggle` (sole/luna) nell'header pubblico. **Quando modifichi questi file,
aggiungi sempre il `dark:` corrispondente** (la classe `.dark` è su `<html>`,
gestita dal theme-context). Restano volutamente chiari: il mockup
`app-preview.tsx` (screenshot del prodotto) e i chip colorati delle feature.
La prosa legale ha `.dark .legal-prose` in `globals.css`.

**Regola colori categorie/vendors**: NON usare mai `color ?? "currentColor"`
come fallback — in dark mode `currentColor` eredita il foreground (= bianco)
e i pallini delle categorie spariscono. Usa invece
`pickColor(entityId, color ?? undefined)` da `src/components/charts/colors.ts`
che genera un colore deterministico dal hash dell'id se quello esplicito
manca.

---

## 9. Comandi utili (cheat sheet)

### Avvio dev
```bash
cd /Users/lollo/Desktop/Budget_Famiglia
npm run dev
# Apri http://localhost:3000 → login con magic link
```

### Pre-deploy check
```bash
cd /Users/lollo/Desktop/Budget_Famiglia
node_modules/.bin/tsc --noEmit -p .   # type check
npm run build                          # build production
```

### Push a main (auto-deploy Vercel)
```bash
cd /Users/lollo/Desktop/Budget_Famiglia
git add src/
git commit -m "..."
git push origin main
```

### Reset completo dei dati (modalità Local)
Apri DevTools → Console:
```js
localStorage.removeItem("familyvault.v3");
localStorage.removeItem("familyvault.v2");
location.reload();
```

### Reset completo dei dati (modalità Supabase)
SQL Editor:
```sql
truncate table public.transactions, public.budgets,
              public.categories, public.vendors restart identity cascade;
delete from public.accounts;
```
Poi rilancia `supabase_schema_v2.sql` per ricreare i seed (in mode
multi-tenant li seedda al primo utente).

---

## 10. Modificare il codice in sicurezza — checklist

Prima di accettare modifiche da Claude o da te stesso:

### 1. Mai introdurre fallback hardcoded a `UNKNOWN_VENDOR_ID` o `PRIMARY_ACCOUNT_ID`
Sono uuid del primo utente. Per altri utenti puntano a righe non
accessibili (RLS bloccca, FK fallisce, o cross-user data leak). Usa
sempre i lookup dinamici (`getSystemVendorId`, `state.accounts[0]?.id`).

### 2. Mai toccare le RLS policy a mano nel codice TS
Sono gestite via SQL. Se devi cambiare le regole di accesso, modifica
`supabase_multi_tenant.sql` e fallo girare di nuovo (idempotente).

### 3. Per ogni mutation che inserisce/aggiorna su Supabase
Devi includere `user_id: await this.userId()`. Vedi gli esempi in
`SupabaseRepository.upsertAccount`, `upsertVendor`, ecc.

### 4. Nei componenti, sempre passa il vendor di sistema dinamicamente
```tsx
const systemVendorId = getSystemVendorId(store.vendors);
// ...
<Form defaultVendorId={systemVendorId} />
```

### 5. Per import di massa, usa `store.bulkAddTransactions`
NON fare `for (const r of rows) await store.addTransaction(r)`. È N volte
più lento E rompe quando il refresh-on-focus si attiva nel mezzo.

### 6. Per i pallini colorati delle categorie nel rendering
Usa `pickColor(category.id, category.color ?? undefined)` in modo che
le categorie senza colore esplicito non appaiano bianche in dark mode.

### 7. TypeScript STRICT — il `tsc --noEmit` deve passare prima di committare
Nessun `any` implicito, nessun `// @ts-ignore` senza una nota chiara.

### 8. Test della build production
`npm run build` deve completare senza errori prima del push. Vercel
fallisce il deploy se la build fallisce.

### 9. Le 5 tabelle Supabase
`accounts`, `categories`, `vendors`, `transactions`, `budgets`. Se ne
aggiungi una NUOVA: deve avere `user_id uuid NOT NULL` + FK a
`auth.users(id) ON DELETE CASCADE` + RLS policy strict per-utente +
indice su `user_id`. Vedi `supabase_multi_tenant.sql` come template.

### 10. Mai cancellare i 2 file SQL di migrazione storica
`supabase_schema_v2.sql` e `supabase_multi_tenant.sql` documentano lo
stato del DB. Se modifichi lo schema, aggiungi un NUOVO file
(`supabase_v5_*.sql`) — non riscrivere quelli esistenti, sennò perdi
la storia per chi deploya da zero.

---

## 11. Ultime modifiche rilevanti (log)

| Data | Commit | Cosa |
|---|---|---|
| 2026-07-26 | **Toolchain Android installata + PARITÀ OCR VERIFICATA su emulatore** | **Branch main.** Il blocco di rete era **transitorio**: `dl.google.com`/`services.gradle.org`/`maven.google.com` sono tornati raggiungibili, quindi la toolchain è stata installata **e la build eseguita per davvero**. Ambiente: `openjdk@21` + `android-commandlinetools` (SDK 36, build-tools 36, emulator, system-image arm64) — entrambi i JDK sono *keg-only*, il `java` di sistema resta Java 8. ⚠️ **Serve JDK 21, non 17**: i plugin Capacitor 8 lo pretendono (con la 17 la build si ferma su `capacitor-filesystem`). **Conflitto risolto**: le dipendenze di test tiravano `kotlin-stdlib-jdk7/-jdk8:1.6.21` accanto a `kotlin-stdlib:1.8.22` → centinaia di "Duplicate class"; esclusione in `allprojects` del `build.gradle` di **root** (nel solo `:app` NON basta: i duplicati entrano dai moduli dei plugin). **PARITÀ MISURATA** con `MlKitOcrInstrumentedTest` (nuovo, in `androidTest`) su emulatore API 36 + fixture dello scontrino Mc reale, dando i box al VERO estrattore TS: **importo 9,30 ✓ · data 2026-07-19 ✓ · P.IVA ✓ · esercente "McDonald's Lipomo" ✓** — identico a iOS. **Due scoperte del test**: (1) quando il motore raggruppa già le righe NON va rifatto il clustering dai box — nuovo flag **`lineGrouped`** dal plugin, sennò il fornitore degradava da "McDonald's Lipomo" a frammenti di colonne diverse (Vision continua a richiedere `reconstructText`); (2) **la risoluzione conta**: la stessa foto ridotta a 1600px fa leggere **30,60** invece di 9,30 → la fixture resta a 4032×3024 (JPEG q88) e l'app non ridimensiona prima dell'OCR. Il test contiene **gate di qualità** (importo/data/P.IVA/esercente): se una futura versione di ML Kit peggiora, fallisce da solo. APK 51 MB (librerie OCR native ×4 ABI; su Play l'AAB si splitta → ~15-20 MB per l'utente). Fuori tema ma risolto: la build web era rotta da un attributo di **quarantena macOS** sul binario `@next/swc-darwin-arm64` (`xattr -dr com.apple.quarantine node_modules/@next`). **Resta da provare su device reale**: fotocamera dal vivo, biometrico, share sheet. |
| 2026-07-26 | **OCR nativo su Android (ML Kit) — parità di scansione con iOS** | **Branch main.** Misurato che su Android la scansione NON era pari a iOS: sullo scontrino McDonald's reale Apple Vision legge **9,30**, Tesseract **perde del tutto l'importo** e sbaglia l'anno (produce righe tipo `"ji « i 1 RO SAD"`) — è la qualità di riconoscimento, non i box. **(1)** Collegati i box di Tesseract all'estrattore per-riga (`tesseractWords` in `ocr/index.ts`, normalizzazione sull'estensione massima dei box perché `Page` non riporta le dimensioni): utile a web+Android, **verificato** su scontrino sintetico a colonne (box 9,30 = testo 9,30), e su OCR illeggibile torna `null` → nessuna regressione. **(2)** Nuovo **`MlKitOcrPlugin.java`**: ML Kit Text Recognition v2 **bundled** (modello nell'APK, offline dal primo avvio), registrato col **nome JS `VisionOcr` identico a iOS** → **zero modifiche al JavaScript**; box a livello di parola; **orientamento EXIF** gestito con `android.media.ExifInterface(InputStream)` (API 24 = minSdk, nessuna dipendenza in più) e lati scambiati a 90°/270°; registrato in `MainActivity.onCreate` prima di `super` (i plugin locali non sono auto-scoperti). **Bug trovato rileggendo**: `String.join` su Android esiste **solo da API 26** mentre minSdk è 24 → crash su Android 7, sostituito con `TextUtils.join`. ⚠️ **Verificato**: sintassi javac 17 pulita, nessuna API oltre minSdk 24, contratto JS combaciante. ⚠️ **NON verificato**: compilazione reale e qualità OCR sul dispositivo — `dl.google.com`, `services.gradle.org`, `maven.google.com` e `repo1.maven.org` sono **tutti bloccati** dall'ambiente agent, quindi SDK/Gradle/ML Kit non sono scaricabili. Primo test da fare sul device: badge motore = "Vision" e totale 9,30 sullo scontrino Mc. |
| 2026-07-26 | **Piattaforma ANDROID (Capacitor) — progetto generato e configurato** | **Branch main.** Aggiunta la seconda piattaforma nativa: `npx cap add android` sullo STESSO bundle `out/` di iOS → non è una TWA/PWA impacchettata ma la stessa app nativa offline-first. Progetto in **`android/`** (committato, 55 file; il bundle web sincronizzato è escluso da `.gitignore` come su iOS). `applicationId` `app.iVault`, nome "BudgetBase". **Tutti e 5 i plugin npm supportano Android**, biometrico incluso → il blocco app c'è anche qui. **Icone**: adattive (foreground dal logo + sfondo nero via `ic_launcher_background`) + legacy/round alle 5 densità + 11 splash, rigenerati da `LOGO FINITO.icon` con Swift/CoreGraphics (trim del bbox → fit → composizione). **Due trappole risolte**: (1) Capacitor genera `styles.xml` che referenzia `@color/colorPrimary` **senza creare `colors.xml`** → la build sarebbe fallita, file creato coi colori del brand; (2) **NON dichiarare `permission.CAMERA`**, di proposito: la scansione usa `<input type=file capture>` e `BridgeWebChromeClient.isMediaCaptureSupported()` apre la fotocamera direttamente se il permesso NON è dichiarato, mentre se lo dichiari lo pretende a runtime e senza consenso la cattura fallisce (verificato nel sorgente del plugin). **Hardening manifest**: `allowBackup=false` + `dataExtractionRules` che escludono tutto (il backup Google avrebbe portato fuori dal dispositivo il token di sessione nelle SharedPreferences e i movimenti locali) e `usesCleartextTraffic=false`. I 3 plugin Swift iOS-only degradano già bene: OCR→Tesseract, export→share sheet, credenziali→no-op. Nuovi script `sync:ios`/`sync:android`/`sync:native`. ⚠️ **NON ancora compilato**: su questa macchina ci sono solo Java 8 e nessun SDK Android (serve Android Studio, che porta SDK+JDK 17). Verificato: XML tutti ben formati, nessun keystore/segreto nel commit, tsc+lint+build web+sync Android OK. |
| 2026-07-24 | **Viewer legale: safe-area + tasto Indietro + linguette corte** | **Branch main.** Aprendo le policy da Impostazioni (o dal benvenuto) le scritte in alto risultavano **tagliate** e non c'era modo di **tornare indietro**: stessa causa unica — `LegalModal` è `fixed inset-0` **senza compensazione safe-area**, quindi l'intestazione (titolo + tasto chiudi) finiva SOTTO la status bar/notch → titolo mozzato e la X irraggiungibile. **Fix**: `pt-[calc(0.75rem+env(safe-area-inset-top))]` sull'header (+ `pb` safe-area sul contenuto scrollabile); la **X è diventata un «← Indietro»** esplicito a sinistra (affordance chiara richiesta dall'utente; Esc continua a funzionare); nuove **`LEGAL_TAB_LABELS`** in `legal-meta.ts` (Privacy/Cookie/Termini — EN Terms) perché i titoli interi ("Termini e Condizioni") sforavano la larghezza del telefono e sembravano tagliati (il titolo esteso resta nell'header). **Verificato sul SIMULATORE iPhone 17 Pro** (notch reale): header sotto la status bar, titolo intero, 3 linguette che entrano, cambio documento OK, «Indietro» che riporta davvero alla schermata precedente. tsc, lint ✔, build, build:native. |
| 2026-07-24 | **Entitlement Associated Domains anche su Debug** | **Branch main** (`db5f449`). Pianificato al 2026-07-14 per l'iscrizione al Developer Program. ⚠️ **Al momento Apple risponde ancora "Personal development teams … do not support the Associated Domains capability"** per il team `D47HTX9XTP` (profilo su disco: **scadenza 7 giorni** = firma da team personale gratuito, senza associated-domains): l'iscrizione **non risulta attiva lato Apple**, quindi **sia il build su device sia l'archive falliscono** (l'archive falliva già prima: Release aveva già l'entitlement). Non è un problema di codice. **Quando si attiva**: verificare il **Team ID** — se diverso da `D47HTX9XTP` va aggiornato in coppia `DEVELOPMENT_TEAM` (pbxproj) **e** `public/.well-known/apple-app-site-association`, sennò il popup password non funziona. Per buildare su device prima dell'attivazione: `git revert db5f449`. |
| 2026-07-22 | **Hotfix v7h — prezzo sballato SOLO aprendo il grafico: anche il route history ISIN-primary** | **Branch main.** Il v7g aveva sistemato il route quote ma il 49,91 tornava **solo aprendo il grafico** (fuori dal grafico i dati erano giusti). Causa: il route **`/api/market/history`** provava **Twelve Data PER PRIMO col simbolo** — su un simbolo ambiguo TD tornava storico E PREZZO di un ALTRO strumento (49,91) e, siccome rispondeva (serie non vuota), justETF (42,32) NON veniva mai interrogato; poi la pagina asset applica `h.price` con `applyQuotes` → il prezzo sbagliato si propaga OVUNQUE (dashboard/indice inclusi). Ecco il "solo quando apro il grafico". **Fix**: history route reso **ISIN-primary + anti-transitorio** come il quote route — per gli ISIN: justETF PRIMARIA (niente TD sul simbolo); se justETF ritorna 404 (fondo) → EODHD `.EUFUND` → TD ultima spiaggia; se justETF è giù per un ISTANTE (transitorio, `isJustEtfNotFound(e)===false`) → NIENTE fonte alternativa → grafico vuoto per un attimo, MAI un 49,91. Nessun ISIN → TD come prima. justETF performance-chart verificato live (IE00B4L5Y983 → 40 punti, latestQuote 125,75 = uguale a `/quote`). Server-side → attivo SUBITO anche sull'app installata. Verificato: tsc, lint ✔, fixture, build, build:native. |
| 2026-07-22 | **Hotfix v7g — prezzo investimenti STABILE (fine "49,91 invece di 42,32")** | **Branch main.** Prezzo che ballonzolava tra il valore giusto (42,32, justETF) e uno diverso (49,91) a ogni chiusura/riapertura, "si sistema dopo qualche secondo". Causa: nel route `/api/market/quote`, quando justETF (`getQuoteByIsin`) falliva per un ISTANTE (timeout/5xx/rete) si cadeva su **EODHD `getQuoteByIsinEodhd` = `previousClose`** (chiusura del giorno prima / listing diverso = 49,91). Il grafico invece era sempre giusto perché usa il percorso history (justETF). **Fix**: (1) `justetf.ts` — `je()` con **1 retry** sui blip transitori + classe `JustEtfError{notFound}` che distingue il **404** (ISIN non-ETF → è un fondo, lecito provare EODHD) dal **transitorio** (timeout/5xx → NON cambiare fonte); `getQuoteByIsin` ritorna `null` solo sul 404 e **rilancia** sul transitorio. (2) Route quote — per gli ISIN: se justETF dà un prezzo lo usa; se ritorna `null` (404/fondo) prova EODHD→TD; se **lancia (transitorio) NON usa fonti alternative** → nessun prezzo per quell'item → il client **tiene l'ultimo valore buono** (mai un 49,91 da una fonte secondaria). Deterministico: sempre justETF o niente. Server-side → agisce **subito anche sull'app installata** (route remoto). Verificato: tsc, lint ✔, fixture, build, build:native; justETF /quote live (IWDA→125,75). Nota: il grafico/history non era intaccato (l'EODHD-fund torna vuoto per gli ETF) → lasciato com'è. |
| 2026-07-20 | **Hotfix v7f — fornitore radice = FALLBACK + bilingue (IT/EN)** | **Branch main.** Rifinitura del v7e su richiesta utente: (1) il match per RADICE deve scattare **solo come ultima spiaggia** → `matchUserVendor` ora è a DUE passate: passata 1 = metodi primari (esatto/substring/squash/token/Levenshtein), e SOLO se nessun vendor aggancia, passata 2 = `stemVendorMatch` (radice). Un match primario batte sempre la radice (test: "Gelateria Mario" vince su "Gelato"). (2) Lo stemmer `italianStem`→**`wordStem`** ora è **bilingue**: oltre ai suffissi IT aggiunge EN (`shop`/`store`/`house`/`ery`/`ary`/`ist`/`ing` + plurali `s`/`es`/`ers`/`y`) → book/bookshop/bookstore→"book". Radice sempre ≥4. Test: 4 derivati IT + 2 EN + priorità-primaria + guardia panetteria≠gelato. Verificato: fixture all green, tsc, lint ✔, build, build:native. ⚠️ JS impacchettato → rebuild Xcode. |
| 2026-07-20 | **Hotfix v7e — fornitore per PAROLE DERIVATE (gelato↔gelateria), sync-banner flottante, no tastiera all'apertura dei dialog** | **Branch main.** **(1) Fornitore derivato**: l'utente vuole che "Gelato" agganci uno scontrino "GELATERIA" perché una è il DERIVATO dell'altra (non per somiglianza di caratteri — preferenza esplicita). Nuovo stemmer in `suggest.ts` (poi reso fallback+bilingue nel v7f): riduce i token alla radice commerciale togliendo suffissi di mestiere/luogo/prodotto (`eria`/`tteria`/`ificio`/`aio`/`ista`/`iere`/…) + desinenza di genere/numero, solo se la radice resta ≥4 → gelato/gelateria→"gelat", pizza/pizzeria→"pizz", macelleria/macellaio→"macell", libro/libreria→"libr". 5 test nuovi (4 derivati + guardia panetteria≠gelato). **(2) Sync-banner spostava i bottoni**: era un blocco `mb-4` nel flusso → apparendo/sparendo spingeva giù i bottoni sotto = misclick. Ora **`fixed`** (pillola flottante in basso, safe-area, `pointer-events-none`): non muove più nulla. **(3) Tastiera all'apertura dei dialog** (~20%, "il menu finisce troppo in alto"): l'`autoFocus` su un input faceva aprire la tastiera iOS → il dialog centrato veniva spinto su. Nuovo `isCoarsePointer()` in `utils.ts`; `DialogContent` fa `onOpenAutoFocus preventDefault` su touch (copre i form che si affidano al focus-default di Radix: movimento, conto) e l'`autoFocus` esplicito di vendor/category/new-portfolio è `&& !isCoarsePointer()`. Desktop invariato; i popover quick-create e la search-combobox (focus voluto dal tap) restano. Verificato: fixture OCR (all green), tsc, lint ✔, build, build:native. ⚠️ Tutto JS impacchettato → rebuild Xcode per il device. |
| 2026-07-20 | **Hotfix v7d — prezzi investimenti: ISIN-primary (fine 399,99 + valori "fissi"), guardia recovery-safe, box data iOS** | **Branch main.** Diagnosi definitiva del "399,99 € + valori che non cambiano mai se non aprendo/aggiornando il GRAFICO": il **route `/api/market/quote`** provava **Twelve Data PRIMA** per tutti; su un ISIN EU con simbolo ambiguo (es. suffisso ".MI") TD restituiva il prezzo di un ALTRO strumento (il 399,99) e, siccome RISPONDEVA, il fallback per-ISIN (justETF/EODHD) non partiva mai → prezzo sbagliato e "bloccato"; per gli asset EU non-su-TD invece tornava NULLA → indice/dashboard fermi. Il grafico funzionava perché usa `getHistory` (justETF per ISIN). **Fix**: nel route gli item **con ISIN usano la fonte per-ISIN come PRIMARIA** (justETF→EODHD→TD ultima spiaggia), TD solo per i ticker senza ISIN → stessa fonte affidabile del grafico ⇒ 399,99 sparito e valore attuale/guadagno potenziale si aggiornano davvero (al mount, al resume, ogni 5 min, via `useLiveQuotes`). justETF quote per ISIN verificata live (IWDA→125,75). **Guardia `applyQuotes` resa recovery-safe**: ancorata al COSTO MEDIO (stabile, dai trade) e NON a lastPrice — ancorandola a lastPrice un 399,99 già incastrato bloccava pure il ritorno al prezzo giusto (calo >×4 scartato); ora margine ×15 sul costo medio (garbage fuori, guadagni reali dentro, recovery ok). **Box data iOS**: `<input type="date">` imponeva metriche native più alte di `h-10` e sforava sul campo "prezzo di esecuzione" → nel componente `Input` condiviso, per `type="date"`, `appearance-none` + normalizzazione `::-webkit-date-and-time-value` (vale per tutti i date-picker). **"Valore attuale" spiegato**: hint sotto le 3 card ("Quanto valgono ora i titoli"/"Se vendessi tutto adesso"/"Dalle vendite già fatte"). Verificato: tsc, lint ✔, fixture, build, build:native. ⚠️ Il fix prezzi è **server-side (Vercel)** → agisce SUBITO anche sull'app già installata (il route è remoto); il box-data è JS impacchettato → rebuild Xcode per il device. |
| 2026-07-20 | **Hotfix v7c — TOTALE dai BOX (fine "30,30 €") + scudo click nel tour Investimenti** | **Branch main.** Ancora un importo sbagliato sul Mc (**30,3 €**): su foto inclinate il clustering testuale incollava i centesimi "30" di DUE righe adiacenti ("9.30" totale + "9.30" pagamento) → "30 30" → merge "30.30". Basta band-aid sul testo: **`extractTotalFromWords` in `parse.ts`** legge il totale DIRETTAMENTE dai box come un umano — keyword ("TOTALE"/"IN Totale EURO"/…) → frammenti sulla SUA riga fisica (banda ancorata al box keyword, tol `max(0.005, 0.75×min(h))` — col max le righe sotto rientravano) → euro+centesimi uniti SOLO se consecutivi e adiacenti in X (`INT_FRAG`+`CENTS_FRAG`, gap ≤2.5×h, euro<1000) → esclusioni (%/IVA/subtot) valutate sull'INTERA riga; incrocio con cassa (pagato−resto) in box-space; `runOcr` usa `boxTotal ?? parsed.total` (`native-ocr.ts` ritorna `{text, words}`). Il trap-header "TOTALE" di colonna e l'anno non agganciano più nulla per costruzione. `layout.ts` resta puro (l'estrattore vive in parse.ts con import type-only di OcrWord: i fixture Node caricano i .ts direttamente, un value-import `./parse` senza estensione non risolve). **6 test nuovi**: box VERI del Mc (altezze reali) → 9,30; centesimi orfani cross-riga → 9,30 dalla cassa (MAI 30,30); anno mai importo; header-trap; importo intero nel frammento. E2E sull'intera scansione reale: box=9,30 ✓. **(2) Tour Investimenti**: cliccare "Nuovo portafoglio" indicato dalla freccia apriva il dialog SOTTO l'overlay (z-50<z-55) = "tutto buggato" → prop **`shield`** nella CoachMark (il buco è coperto da un div pointer-events-auto trasparente: target visibile ma NON cliccabile, pagina ferma, si naviga solo con Avanti/Indietro/Chiudi), il tour la passa; il tour principale resta interattivo com'era. Verificato: fixture OCR (all green) + onboarding, tsc, lint ✔, build, build:native. ⚠️ JS impacchettato → rebuild Xcode sul device. |
| 2026-07-19 | **Hotfix v7b — data≠importo (totale "2026,10 €"), tour clampato/senza ping largo, passo scan al tocco fotocamera** | **Branch main.** Feedback utente sul v7, 3 bug: **(1) Mc letto "2026,10 €"** — riprodotto ESATTO: `mergeSplitCurrency` fondeva l'anno con l'orario ("19/07/**2026 10**:00"→"2026.10") e il parser lo prendeva come importo (per keyword-riga incollata o fallback max). Fix a due strati: il merge NON tocca cifre adiacenti a `\d / -` né seguite da `:` (guardie manuali, no lookbehind per il WebView); e in `amountsOnLine` **date e orari vengono CANCELLATI dalla riga prima di cercare gli importi** (`DATE_IN_LINE_RE`/`TIME_IN_LINE_RE`) + guardie prima/dopo il match (run di codici "2543-0030", ":00"). 5 test di regressione sul caso esatto; E2E coi box veri del Mc ancora 9,30 ✓. **(2) Tour Investimenti**: su Mac l'anello `animate-ping` (scala ×2) sui target LARGHI (sezioni) invadeva lo schermo → nuova prop **`pulse`** nella CoachMark, il tour la passa false (anello fermo; il tour principale coi bottoni resta com'era); su telefono il fumetto del passo 4 finiva oltre il fondo (Avanti incliccabile): l'altezza era ASSUNTA ~176px ma i testi lunghi sforavano → **altezza misurata** (`useLayoutEffect` su title/body/footer) e **posizione clampata** nella viewport (sotto→sopra→clamp). **(3) Passo Scansiona**: la fotocamera è un foglio NATIVO (né route né dialog DOM) → aprire/chiudere la camera non avanzava e il tour richiedeva ancora il click. Ora il tocco su fotocamera O galleria (`page-scan-cta`/`-alt`, listener capture) completa il passo; resta anche l'avanzamento all'uscita pagina. Verificato: fixture OCR all green + onboarding, tsc, **lint ✔ 0 warning**, build, build:native. ⚠️ Fix OCR = JS impacchettato → serve rebuild Xcode sul device (come per v7). |
| 2026-07-19 | **Batch fix v7 — OCR "riga vera" (importo esatto), fornitore tollerante, investimenti (guardia prezzi + live visibile + tutorial), filtri digitabili** | **Branch main.** **(1) IMPORTO SCONTRINI (priorità assoluta utente; Mc reale: letto 1,30/5,20 invece di 9,30)**: Apple Vision restituisce un'osservazione per FRAMMENTO, non per riga — su layout a colonne l'etichetta "IN Totale EURO" e il suo "9,30" finiscono su righe diverse (e euro/cent pure spezzati: "9"+"• 30") → il parser prendeva un articolo o il subtotale. Nuovo **`src/lib/ocr/layout.ts`** (`reconstructText`: cluster dei box per Y con tolleranza ≈60% dell'altezza mediana, ordina per X, `mergeSplitCurrency` con lookahead anti-P.IVA) + **`VisionOcrPlugin.swift` ora ritorna anche i bounding box** (`lines[]`; retro-compat: senza box si usa `text`) + `native-ocr.ts` ricostruisce le righe; `parse.ts`: l'importo della keyword-totale può stare fino a 3 righe sotto (salta le righe-aliquota, si ferma su keyword/escluse). **PROVATO sullo scontrino vero** (`Scontrini/…HEIC`, harness Swift Vision identico al plugin): raw=5,20 ✗ → ricostruito=**9,30 ✓** + data/P.IVA ok. **(2) FORNITORE tollerante come le categorie**: `matchUserVendor` confronta anche le forme SENZA spazi ("Mc donald"↔"McDonald's"), token per contenimento (≥5) e 1 refuso OCR (Levenshtein ≤1, ≥5) — prima SOLO token identici → "Sconosciuto" troppo spesso. **(3) Guardia "399,99"**: `applyQuotes` scarta le quote implausibili (>×4/<÷4 dall'ultimo prezzo live; >×20 dal costo medio quando è il primo prezzo) — un simbolo ambiguo su Twelve Data poteva cachare in `lastPrice` il prezzo di un ALTRO strumento, che restava "bloccato" fino alla quote buona dopo. **(4) PREZZI LIVE percepibili**: nuovo **`src/lib/investments/use-live-quotes.ts`** (fetch al mount, al **resume nativo** (`appStateChange`)/`visibilitychange` web — riaprire l'app aggiorna DAVVERO — e ogni 5 min se visibile) + riga **"Prezzi aggiornati: HH:MM" + bottone Aggiorna** sotto le card. **(5) Etichette P&L comprensibili**: Valore attuale / **Guadagno potenziale** / **Guadagno incassato** (EN: Current value/Potential gain/Realized gain). **(6) TUTORIAL INVESTIMENTI dedicato**: **`investments-tour.tsx`** — 7 passi APPROFONDITI (cos'è, portafogli, operazioni+cassa collegata, aggiornamento prezzi, card, DOVE stanno i dati: qui o card Dashboard, non tra i Movimenti), riusa la CoachMark con ancore `data-invtour` (fallback fumetto centrato), Avanti/Indietro/Chiudi, nessun inserimento richiesto; parte alla PRIMA visita di /investments (MAI insieme al tour principale: aspetta che finisca; flag per-utente `fv.invtour.done.<uid>`), si azzera con «Rivedi il tutorial» (Impostazioni); sostituisce il PageTip investimenti (chiavi tip → invtour). **(7) Passo Scansiona del tour**: nuovo advance **`leaveRoute`** — raggiunta /scan e poi lasciata → il tour COMPLETA da solo (spot non più blocking: la nav era dietro al dim, obbligava «Salta»). **(8) Filtri Movimenti DIGITABILI**: nuova **`filter-combobox.tsx`** (chiuso = trigger identico ai Select; al clic DIVENTA barra di ricerca in-place con cursore + tendina ordinata per SOMIGLIANZA esatto>inizia>inizio-parola>contiene>sottosequenza, frecce+Invio) per categoria e fornitore; la ricerca categoria trova anche le **SOTTOCATEGORIE** ("Padre ↳ Figlia", imposta padre+figlia insieme, ref-guardia sull'effetto che azzerava la figlia); **"Sconosciuto" nel filtro fornitori** ora matcha anche i movimenti con `vendorId null` (import storici; esclusi i movimenti-investimento, senza fornitore per scelta). Verificato: fixture OCR all green (+12 nuovi: merge/layout/box reali Mc/vendor tolleranza+guardia falsi positivi) + fixture onboarding, tsc, lint, build web, build:native, **xcodebuild sim VERDE**. ⚠️ Box OCR = codice nativo → serve rebuild Xcode sul device (fino ad allora il JS usa `text` come prima). |
| 2026-07-19 | **Nuovo logo BudgetBase (monogramma $B) — sfondo nero, icone/splash/PWA/in-app** | **Branch main.** Logo finito fornito dall'utente (`LOGO FINITO.icon`: mark verde `$` + 2 `B` bianche, PNG trasparente 384×512). Sfondo scelto dall'utente = **nero pieno #000** (le B bianche NON sono background, restano foreground → il bianco puro era escluso, ci sparivano; navy/nero/gradiente-blu mostrati come anteprima, scelto nero). Render via Swift/CoreGraphics (scratchpad `render.swift`: trim bbox del mark → fit con padding → compose su sfondo; path **opaco senza alpha** per iOS/apple-touch = App Store-safe). **Sostituiti 11 file**: iOS `AppIcon-512@2x.png` 1024² (opaco), **Splash** 2732² ×3 (era un placeholder blu "X" stantìo → nero + mark centrato a misura da splash; storyboard `scaleAspectFill` copre lo schermo, nessun margine bianco), PWA `icon-192/512` + `icon-maskable-192/512` (padding safe-zone), `apple-touch-icon` 180² (opaco), `icon-mark.png` (tile in sidebar/login/mobile-drawer/header pubblico), favicon via metadata (192/512). **`sw.js` `VERSION` v1.5.0→v1.6.0** (APP_SHELL precache `/icons/icon-192.png` → i PWA installati ripescano l'icona nuova). **Zero modifiche logiche** (solo asset + 1 riga SW). ⚠️ **iOS**: serve rebuild Xcode per far comparire icona+splash sul device (gli asset nativi non entrano nel build web). Nota: il `.icon` dell'utente contiene un layer jpg "Notebook" residuo + fill blu di Icon Composer (ignorati: l'app compila l'icona dal catalogo PNG, non dal `.icon`). I 2 `.icon` restano untracked (sorgenti di design). |
| 2026-07-15 | **Batch fix v6 — salvataggio file nativo, tutorial "a chiusura menu", investimenti separati, colori confronti** | **Branch main (`204feb0`, deployato)**. **(1) Export/template SALVANO davvero nel nativo**: i template usavano `XLSX.writeFile` (= `<a download>`, no-op nel WebView) e lo share sheet era la UX sbagliata («cosa da condividere, non da salvare») → nuovo helper condiviso **`src/lib/xlsx-save.ts` `saveWorkbook`** (web=download; nativo=file in cache + **pannello di salvataggio di sistema** via nuovo **plugin locale `FileExporterPlugin.swift`**, `UIDocumentPickerViewController(forExporting:asCopy:true)` — su Mac è "Salva con nome", su iPhone "Salva in File"; fallback share sheet se il plugin manca; registrato in `MainViewController`, pbxproj aggiornato). Template async + errori a toast (`common.exportFailed`). **(2) NUOVO: Esporta movimenti** in cima a `/transactions` (esporta la lista FILTRATA, foglio Movimenti ri-importabile estratto in `buildMovimentiSheet`, condiviso con l'export completo). **(3) Investimenti GESTITI A PARTE**: niente categoria/fornitore (form + edit ripuliti, store forza null su trade+cassa; titolo riga Movimenti = **nome asset** + badge Investimento; l'edit normalizza anche i trade storici); **dettaglio operazione**: matita sulla riga → **`edit-trade-dialog.tsx`** con `store.updateInvestmentTransaction` (upsert per id + **ricalcolo cassa in-place**, stesso id = zero doppioni; no-op negli scope condivisi). **(4) Tutorial**: passo **Fornitori** aggiunto; conto/categoria/fornitore/movimento avanzano **alla CHIUSURA del dialog "aggiungi"** (creato O annullato — MAI al cambio pagina, richiesta esplicita; event-bus tx-created ELIMINATO da steps/store); rilevamento dialog esclude i popover Radix (`[data-radix-popper-content-wrapper]` — il popover del tema è `role="dialog"` e avrebbe fatto avanzare il tour); «In seguito» sul passo movimento; **coach-mark FLUIDO** (niente `key` remount per spot + transizioni CSS 220ms `GLIDE` su anello/freccia/fumetto). **(5)** Login: rimosso «Usa una password salvata» (resta l'auto-prompt). **(6)** LegalModal: **scroll-lock** del body (Impostazioni non scorre più sotto). **(7)** Dialog duplicati import: bottoni `whitespace-normal h-auto` (le etichette lunghe sfondavano lo schermo: Button è nowrap) + `overscroll-contain`/`-webkit-overflow-scrolling` sul DialogContent condiviso (scroll touch iOS). **(8)** Import: spinner «Lettura del file…» sul bottone durante il parsing + rotelline su Importa/Salta duplicati. **(9) Confronti col colore GIUSTO**: in `MultiDeltaCard`/`CompareAmountsRow`/`ComparePeriodLegend` il delta era **vecchio − corrente** (entrate cresciute = ROSSO) → ora **baseline − periodo** (% sul periodo di confronto); stat card dashboard: `trend.goodWhenPositive` (spese +X% = rosso). Verificato: fixture 11/11, tsc, lint, build web+nativa, **xcodebuild sim VERDE** (FileExporter compilato). ⚠️ Il pannello di salvataggio è codice NATIVO → serve rebuild Xcode sul device/Mac. |
| 2026-07-14 | **Password nel GESTORE DI SISTEMA (app Password / iCloud Keychain) — Associated Domains** | **Branch main (`4d73345`)**. Su richiesta utente («l'app password deve funzionare come per tutti i siti/app») le credenziali del nativo passano dal Keychain privato al **gestore password di sistema, associato al dominio**: (1) **AASA** in `public/.well-known/apple-app-site-association` (`webcredentials` → `D47HTX9XTP.app.iVault`), servito `application/json` via headers() e **escluso dal middleware** (matcher); (2) **entitlement** `com.apple.developer.associated-domains` (`webcredentials:budget-sooty-theta.vercel.app` + `?mode=developer`) in `App/App.entitlements`; (3) nuovo **plugin locale `SharedWebCredentialsPlugin.swift`** (`request`=ASAuthorizationPasswordRequest → foglio di sistema "password salvate"; `save`/`remove`=SecAddSharedWebCredential — deprecata ma UNICA API per scrivere shared web credentials da un'app, i form nel WKWebView con scheme custom non triggherano il salvataggio automatico), registrato in `MainViewController.capacitorDidLoad()`; (4) `native-credentials.ts` riscritto (request/save/removeSharedCredential + `generatePassword`), **RIMOSSO il flusso Keychain custom** (via bottone «Accedi con Face ID», via `biometricKindAvailable`; il Blocco biometrico app-lock resta) con pulizia one-shot della voce legacy; login: **foglio auto-proposto all'arrivo** (delay 400ms, cancellato se il benvenuto forza signup) + bottone «Usa una password salvata»; save al signin/signup, update al reset, remove all'eliminazione account. Privacy aggiornata (14/07). **⚠️ GATE APPLE: Associated Domains NON esiste sui team personali gratuiti** ("Personal development teams do not support the Associated Domains capability") → **`CODE_SIGN_ENTITLEMENTS` è SOLO su Release**; le build Debug (device/Mac di oggi) compilano senza entitlement e il flusso **degrada in silenzio** (foglio non appare, save no-op con warn). **All'iscrizione al Developer Program (99$, comunque necessaria per l'App Store): aggiungere `CODE_SIGN_ENTITLEMENTS = App/App.entitlements` anche a Debug** e il popup funziona anche in sviluppo. Verificato: tsc+lint+build+build:native, xcodebuild sim+Mac VERDI, smoke simulatore (bottone a schermo, auto-prompt silenzioso), AASA live con content-type corretto. |
| 2026-07-14 | **App su macOS (Designed for iPad) + fix creazione/selezione categoria-fornitore dal form** | **(1) macOS**: l'app nativa ora gira anche su Mac Apple Silicon come **"iPhone/iPad app on Mac"** — `SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = YES` (+ `SUPPORTS_MACCATALYST = NO`: Catalyst NON supportato da Capacitor) nel pbxproj del target App; in Xcode compare la destination **«My Mac (Designed for iPad)»** → Run. Il Mac dell'utente è stato registrato nel provisioning profile (via `-allowProvisioningUpdates -allowProvisioningDeviceRegistration`); build VERDE per la destination Mac (Debug+Release) e per il simulatore (no regressioni). ⚠️ Gotcha: un'app iOS dev-signed NON si lancia con `open`/doppio clic su macOS ("incorrect executable format", vale anche via .ipa) — il Run su Mac passa SOLO da Xcode; in `~/Applications` restano vecchie **PWA Safari** dell'utente (`iVault.app`/`FamilyVault.app`, brand vecchio) da rimuovere/reinstallare dal sito. **(2)** `c77daaa`: dalla pagina Movimenti NON si creavano più categorie/fornitori col «+» — **form annidato** (popover un-portaled per lo scroll iOS = `<form>` dentro il `<form>` del movimento, HTML invalido: il submit interno collassava il dialog senza creare nulla) → popover a `<div>`+onClick/Enter; in più la modalità «nuovo padre» ora ha la **sotto-categoria OPZIONALE** (si crea la categoria sola). **(3)** `2400766`: la categoria/fornitore appena creati col «+» **restano selezionati** — il colpevole NON era un doppio mount (artefatto: la console del browser-tool DUPLICA i log) ma **Radix Select controlled che emette `onValueChange("")`** quando il value non ha ancora un SelectItem (l'id nuovo arriva un render prima delle liste aggiornate) → guard `if (!val) return` sui Select categoria/fornitore (transaction-form + investment-form) + effetto vendor-exists che scatta solo al cambio LISTA (values via updater, non nelle deps). **E2E VERDE dal browser** (utente di prova, poi eliminato): dashboard → Nuovo movimento → «+» categoria «FixCat» e «+» fornitore «FixVendor» restano selezionati → salvataggio RESTA in dashboard senza reload (marker JS sopravvive) → movimento in DB con entrambi collegati. Regole: mai `<form>` in `<form>`; Select Radix controlled + item creati al volo → ignorare `""`. |
| 2026-07-12 | **Bug-fix v5 — scan diretto, safe-area scroll, Face ID login, reset password, scontrini su Storage** | **Branch `feature/bugfix-v5`** (prima di questo giro: `feature/scan-v3` MERGIATO su main e DEPLOYATO, verificato live). **(1)** Scan: via la schermata "Salvato!" post-salvataggio — si torna dritti a "capture", resta il toast (stage `saved` rimosso + 4 chiavi i18n orfane ×2 lingue). **(2)** Topbar mobile: lo `sticky top-0` allo scroll finiva SOTTO la status bar iOS → `-mt`/`pt` compensati con `env(safe-area-inset-top)` (lo sfondo dell'header ora maschera l'area della status bar; a riposo identico a prima). **(3) Password nel NATIVO**: il password manager iOS NON funziona nel WKWebView (origin `capacitor://` non associabile a un dominio — limite piattaforma) → **Keychain via il plugin biometrico già in uso**: nuovo **`src/lib/native-credentials.ts`** (set/get/delete + `generatePassword` stile Safari), salvataggio automatico al login/signup riusciti, bottone **«Accedi con Face ID»** (verifyBiometric → credenziali → signInWithPassword; password non più valida → pulizia voce + fallback manuale), **«Genera una password sicura»** in signup (solo `IS_NATIVE_BUILD`); pulizia credenziali all'eliminazione account. **(4) Reset password**: link **«Password dimenticata?»** nel login (vista dedicata, `resetPasswordForEmail` client-side; nativo → `REMOTE_BASE/login/reset`) + nuova pagina **`/login/reset`** che gestisce TUTTE le forme del link (`token_hash`→verifyOtp, `#access_token`→setSession, `?code`→exchange, sessione già consumata) + middleware (`/login/reset` pubblica ED esente dal redirect degli autenticati) + paracadute **`RecoveryRedirect`** nel root layout (link recovery atterrato sulla pagina sbagliata → rimbalzo col fragment). **E2E VERDE** su Supabase reale (utente di prova + `admin.generateLink`, zero email): verifyOtp→updateUser→vecchia password rifiutata→nuova ok→token one-shot; utente eliminato. **(5) Scontrini su Supabase STORAGE (v10)**: la colonna `receipt_image` ora contiene SOLO il marker `@receipt`, il file vive nel bucket privato **`receipts`** (`<uid>/<txId>`, RLS per-utente, `supabase_receipts_storage.sql` **APPLICATO live**) → **il load() non scarica più i base64** (risolto il ⚠️ di Scan v4: pull leggero anche con centinaia di scontrini) e il Postgres (500 MB free) non si riempie — lo Storage ha 1 GB dedicato (~5000 scontrini compressi). `pushReceiptImage` PRIMA della scrittura riga (upsert idempotente; il flush della coda continua a swappare marker→dataURL per dare al remoto il file), cleanup best-effort su delete/bulkDelete/deleteByVendor/clearAll + storage purge in `/api/account/delete`; **27 immagini migrate** una-tantum col service role (0 base64 residui). **E2E RLS VERDE**: upload/download propri ok, cartella altrui rifiutata (write RLS, read not-found). **(6)** Nuova **`docs/supabase-email-setup.md`**: template email branded pronti da incollare (conferma + **recovery con link `token_hash`**, cross-browser) e passi Dashboard (redirect allowlist ⭐obbligatoria, SMTP custom via Resend per mittente "BudgetBase") — la config GoTrue NON è raggiungibile con le nostre chiavi/MCP. Log Xcode "rossi" dell'utente diagnosticati **benigni** (unsafeForcedSync/RBS Client-not-entitled/ScreenTimeAgent = rumore WebKit/sistema; tempi di lancio processi = simulatore). Verificato: fixture 60+17 verdi, tsc, lint, build web, build:native, xcodebuild, smoke simulatore (login col nuovo link a schermo). Dominio sito: liberi `budgetbase.it` (registrar esterno), `getbudgetbase.com`/`usebudgetbase.com` ($11.25/anno su Vercel); presi .app/.com/.io/.co/.net/.eu. |
| 2026-07-12 | **Scan v4 — niente limite scontrini, memoria per tipologia, parser hardening** | **Branch `feature/scan-v3`**. **(1) NIENTE PIÙ "quota exceeded"** (stile WhatsApp): le immagini scontrino NON vivono più nel JSON di stato (localStorage ~5 MB → tetto ~25 scontrini anche compresse) ma in uno **store dedicato** — **`src/lib/storage/receipt-images.ts`**: file `Documents/receipts/<txId>` su nativo, **IndexedDB** (`fv-receipts`) su web; nello stato resta il marker `@receipt`. Cablaggio: `local.ts` (stash all'upsert/bulk, delete immagine alle cancellazioni, clearAll, **migrazione legacy in `load()`**), `sync.ts` (pull → immagini nello store + marker nel JSON, con cache `hasReceiptImage`; **flush → swap marker→dataURL** prima del push così gli EDIT non sovrascrivono il cloud; `purgeLocalData` pulisce), paracadute in `toTxRow` (mai il marker in DB). Il cloud (colonna `receipt_image`) resta invariato = backup. **(2) MEMORIA PER TIPOLOGIA** (non più solo scontrino identico): `suggest.ts` fa lookup memoria **anche per vendorId risolto dal fuzzy** (riga più recente per `updatedAt`) quando l'impronta di questo scontrino non è mai stata vista; la scan page **impara anche l'impronta del nome del fornitore SCELTO** (`name:<vendorNameKey(values.vendor)>`) → qualunque scontrino Esselunga aggancia la memoria. **(3) Parser hardening**: keyword TOTALE **fuzzy per confusioni OCR** (`T0TALE`/`TDTALE`/`7OTALE` via confusion-class, ≥3 lettere vere — era il "prezzo a caso": senza keyword si finiva nel fallback max); esclusioni `TOT. IVA` + righe **PUNTI fedeltà**; data con **anno incollato all'orario** (`10/07/2615:42` → 2026-07-10). Cookie policy: IndexedDB (web) + file nell'area dati (nativo) per le immagini; `LEGAL_UPDATED` 12/07. Verificato: fixture **60 verdi** (11 nuove) + tsc + lint + build + build:native + app sul simulatore. ⚠️ Il pull scarica ancora TUTTE le immagini dal cloud a ogni load (pesante con centinaia di scontrini): eventuale spostamento su Supabase Storage = lavoro futuro. |
| 2026-07-12 | **Bug-fixing (12 fix) + rebrand → BudgetBase** | **Branch `feature/scan-v3`** (`8e9fc19`). **(1) PRIORITÀ scontrini "quota exceeded"**: l'immagine veniva salvata NON compressa (3-7 MB base64) nello stato → overflow del localStorage del WebView. Ora `compressReceiptImage` (JPEG ~1280px) in `ocr/preprocess.ts`, chiamata in `scan/page.tsx` **al salvataggio** (l'OCR resta a piena qualità). **(2)** Pulsante **"torna su"** flottante (`components/ui/back-to-top.tsx`) nei Movimenti. **(3)** Filtri Movimenti **anno/mese a cascata** (anno→solo i suoi mesi; mese→blocca l'anno). **(4)** **Ricerca per prezzo esatto** (`parsePriceQuery`/`sameAmount` in `search.ts` + fixture `test-search-price.ts`): un numero puro filtra per importo identico, non più fuzzy. **(5)** Aggiunta da dashboard **resta in dashboard** (nuovo `AddTransactionDialog` in-loco; handler quick-create estratti in `use-quick-create.ts`, riusati anche da `transactions/page.tsx`). **(6)** Form movimento: **"+" per la categoria padre** (via la scritta blu). **(7)** **Popover crea categoria/fornitore scrollabili su iOS**: rimosso `Popover.Portal` (restano nel nodo scroll-lock del Dialog → react-remove-scroll non blocca il touch) + `overscroll-contain`, come già fa `investment-form`. **(8)** Report: **Top fornitori** (mensile+annuale) sotto tendina su mobile (`MobileCollapsibleCard`). **(9)** Report: **confronto MENSILE** (come trimestre/anno) — stato `cmpMonthA/B` in `ui-state-context`, dati/selettori/render/i18n. **(10)** Nativo: **rimbalzo elastico iOS** (`MainViewController`: `bounces`+`alwaysBounceVertical`). **(11) Rebrand `iVault`→`BudgetBase` ovunque visibile** (UI, sito, manifest, SW, nomi file Excel, Info.plist display name + permission strings). **Bundle id `app.iVault` INVARIATO** (identità Apple registrata). **(12)** Email verifica → **`/login/confirmed`** ("Email confermata"→login), non più il sito marketing (signup route + middleware allowlist). Verificato: tsc+lint+build+build:native + 2 fixture; app nativa buildata/installata sul simulatore (rebrand a schermo). **User-side**: SMTP/template email + redirect-allowlist `/login/confirmed` su Supabase Dashboard; dominio sito = DNS/Vercel; rebuild nativo per portare i fix native sul telefono. |
| 2026-07-11 | **Scan v3 — parser affidabile, identità esercente, apprendimento** | **Branch `feature/scan-v3`** (`85675f7`). **Parser (`parse.ts`)**: le percentuali IVA non vengono mai prese come importo; totale per **aritmetica di cassa** (pagato−resto); **data** con correzione confusioni OCR + orario + plausibilità; **P.IVA** con checksum. **Suggerimenti (`suggest.ts`) a 3 livelli**: (1) **memoria correzioni** (fingerprint `piva:<11>`/`name:<norm>` → fornitore/categoria/conto dominanti), (2) **storico fornitore** (categoria/conto più usati), (3) **regole** (dizionario ~110 insegne, 20 tipi esercente). **Nuova entità sincronizzata `ScanMemory`** (local + supabase + sync + realtime + LWW) + **`supabase_scan_memory.sql` (v9, applicata live)** — non salva l'immagine dello scontrino. **Scan page**: conto pre-compilato, badge Imparato/tipo esercente/conto, **apprendimento al salvataggio**; i18n IT/EN. **Privacy aggiornata** (disclosure memoria esercente→categoria/conto, IT+EN, data 11/07). Verificato: fixture `scripts/test-ocr-parse.ts` (49 verdi) + tsc + lint + build + build:native. |
| 2026-05-10 | `ea5f1f8` | Fix limite 1000 tx (pagination load), modale import editabile, badge errori navigabile |
| 2026-06-08 | Step C | Auth via form nativo → Route Handlers `/api/auth/{signin,signup}` + 303 redirect (fix salvataggio password Safari/Keychain). Nuovo `src/lib/supabase/route.ts`. Hardening open-redirect dot-segment in `src/lib/safe-redirect.ts` (helper condiviso) |
| 2026-06-08 | Step D | App "scaricabile" via **PWA installabile** (scelta vs Electron per restare semplice + zero rischi). Nuova route group `(public)`: landing `/scarica` (hero Fraunces, `DownloadCta` con `beforeinstallprompt` + modale istruzioni per Safari, mockup app) + pagine legali GDPR `/privacy` `/cookie` `/termini`. Generati i PNG icona PWA mancanti (192/512/180) da `icon.svg`. Font display Fraunces. Middleware allowlist esteso alle 4 route pubbliche |
| 2026-06-08 | Rebrand | **FamilyVault → iVault** ovunque (UI in-app, metadata, policy, nomi file export, manifest, SW); rimosso "famiglia/familiare" → copy "budget personale". Nuovo **logo cassaforte/vault** (`icon.svg` + PNG rigenerati, SW `v1.2.0`). **Front-door**: `/` non-loggato → `/scarica` (in `src/lib/supabase/middleware.ts`). **Install 1-clic** su Chrome/Edge (`beforeinstallprompt` qualunque bottone). Chiavi `familyvault.*` invariate. Deploy verificato live (`/`→307→`/scarica`, manifest `iVault`) |
| 2026-06-09 | Polish iVault | **Logo → grafico di crescita** (barre + linea/freccia; il vault è stato scartato). `icon.svg` ora **adattivo light/dark** (`prefers-color-scheme`), PNG 192/512/180 rigenerati. **DownloadCta**: su iPhone/Android un solo bottone «Installa l'app» (desktop invariato) + istruzioni iOS/Android dedicate. **PWA `start_url` → `/login`** (l'app installata apre il login). **Dark mode del sito pubblico** (landing + legali con `dark:` variant + `ThemeToggle` nell'header; vedi §8). **`eslint.ignoreDuringBuilds: true`** in `next.config.mjs` (vedi §2/§12). SW `v1.3.0`. |
| 2026-06-30 | i18n Excel | **Export Excel localizzato IT/EN** (`export.ts`): intestazioni, valori (Entrata/Uscita, Sì/No), nomi foglio, "Complessivo", periodi e mesi seguono la lingua attiva; le intestazioni riusano `import.col*` → il file resta **ri-importabile**. **Import accetta header in inglese** anche per categorie/fornitori (`import.ts`: token `category`/`type`/`vendor`/`supplier`/`description`) — fix: prima un file categorie EN con colonna `Type` ignorava il tipo (tutto → uscita). Nuove chiavi `export.*`/`common.yes-no` nei dizionari. **Nuova guida `docs/i18n.md`** (architettura, come tradurre, come aggiungere una lingua, buchi noti). Round-trip EN verificato con `xlsx` reale. |
| 2026-07-02 | Fix menu movimento | **Dialog "Nuovo movimento" non si chiude più** selezionando/creando fornitore o categoria dai popover (SearchPicker/quick-create): guardia `onInteractOutside` su `[data-radix-popper-content-wrapper]` in `DialogContent`. UX mobile: `overflow-x-hidden` (no swipe orizzontale), SearchPicker adattivo all'altezza disponibile + niente auto-focus su touch (la tastiera copriva il popover). |
| 2026-07-02 | Sito pubblico bilingue | **`(public)` ora IT/EN** via `getPublicLocale()` (cookie `fv-locale` + `Accept-Language`) + `LanguageToggle`; LocaleProvider auto-detect lingua browser (app↔sito in sync). Legali tradotte + clausola "prevale l'italiano". Rotte pubbliche ora `ƒ` dynamic. Nuovi: `src/lib/i18n/server-locale.ts`, `components/landing/language-toggle.tsx`. |
| 2026-07-02 | Eliminazione account | **`POST /api/account/delete`** (origin-check, uid dalla PROPRIA sessione, `src/lib/supabase/admin.ts` service_role → `auth.admin.deleteUser`, cascade + signOut) + Impostazioni "Zona pericolosa" (type-to-confirm) + pagina pubblica `/delete-account`. Requisito App Store/Play. Richiede `SUPABASE_SERVICE_ROLE_KEY` (impostata in `.env.local` + Vercel prod/dev). |
| 2026-07-02 | Store readiness + battlecard | Manifest `id` + icone `maskable` 192/512. Nuova `docs/app-store-checklist.md` (requisiti/gap store). Battlecard competitiva (`iVault-battlecard-2026-06-30.html`). |
| 2026-07-04 | Sezione Investimenti (v1) | **Nuova sezione `/investments`** (branch `feature/investments`): portafogli + asset + operazioni buy/sell con **movimento di cassa collegato** (`transactions.investment_tx_id`, escluso da spese/budget/categorie via `isInvestmentCash` ma incluso nel saldo). **P&L a costo medio** (`src/lib/investments/{pnl,holdings}.ts`). **Proxy Yahoo** `/api/market/{search,history,quote}` (`src/lib/market/`) con fallback `last_price`/`manual_price`. **Grafico** prezzo con marker buy/sell (recharts, `asset-price-chart.tsx`). Card Investimenti in dashboard + badge read-only nei Movimenti. Multi-valuta v1: valore nativo + totale base "≈" con ultimo `fx_rate` manuale. SQL `supabase_investments.sql`. Spec/piani in `docs/superpowers/`. |
| 2026-07-04 | Ricerca/prezzi → Twelve Data | **Yahoo bloccava gli IP datacenter (429)** → l'intera ricerca titoli e i prezzi erano rotti in produzione. Migrato il market layer a **Twelve Data** (`src/lib/market/twelvedata.ts`; `symbol_search` senza chiave, `price`/`time_series` con `TWELVE_DATA_API_KEY` server-only su Vercel). Ricerca "intelligente" (partial/case-insensitive). Fix mobile overlap data/prezzo, campo Cambio solo se valuta≠base, freccia indietro, note portafoglio, colore portafoglio, flusso crea+aggiungi. |
| 2026-07-04 | **App iOS nativa offline-first** | **Branch `feature/native-offline`**: da guscio WKWebView a **vera app Capacitor** offline (bundle statico `out/`, `ios/`). **Local-first + sync** (`SyncRepository`+coda+`supabase_sync.sql` v6). Auth client-side + `AuthGate`. **Face ID** (`@capgo/capacitor-native-biometric`) + **export via Share sheet**. Rotte dinamiche → query-param (`/investments/portfolio?id=`, `/investments/asset?…`, `/reports/month?key=`) per l'export statico. Fix bug FK `migrateToV3` (id vendor legacy vs fresco). Vedi §12 + stato in cima. |
| 2026-07-05 | **Sync multi-dispositivo** | **Branch `feature/multi-device-sync`**: **LWW per-riga per ora di modifica** — `updatedAt` su tutte le 6 entità config (types+mapper), timbrato all'edit nello `store.tsx`; guardia DB `fv_lww_guard` (`supabase_sync.sql` v7) rifiuta le UPDATE con `updated_at` più vecchio (retro-compat null/uguale→bump). **Supabase Realtime**: `StoreProvider` si iscrive a `postgres_changes` sulle 8 tabelle → refresh debounced (1.5s); **`realtime.setAuth(jwt)`** obbligatorio (anon+RLS strict = nessun evento). Vale web+nativo. Verificato: guardia LWW (stale rifiutato/newer applicato) + consegna Realtime (evento INSERT RLS-filtered). |
| 2026-07-05 | Fix Face ID + Investimenti (Fase 1) | **Face ID app-lock**: stop al loop infinito (guardia `checkingRef` sugli `appStateChange` della sheet biometrica), preferenza **per-utente** (`fv.applock.enabled.<uid>`, non più device-level) + pulizia vecchia chiave globale, via di fuga "Esci" nell'overlay (`app-lock.ts`/`app-lock-gate.tsx`). **Investimenti**: ricerca per **ISIN** (→ 1 risultato) e **suffisso Yahoo** (`SLVR.MI`→Milano) in `market/twelvedata.ts`; **grafici/prezzi EU via justETF** (`market/justetf.ts`, fallback quando TD free non copre le borse EU) con campo ISIN modificabile; scroll mobile della lista risultati; **`/api/market/*` reso pubblico** nel middleware (l'app nativa lo chiama senza cookie). `investment_assets.isin` (SQL live). E2E 5/5 su dev reale. |
| 2026-07-05 | Investimenti (Fase 1b) — prezzi live + ISIN auto | **Prezzi "sul momento" accanto ai risultati di ricerca** (`market/search.ts` `searchWithPrices`: USA→Twelve Data `/price` batch, EU con ISIN→justETF; best-effort, cap 12). **Auto-risoluzione ISIN alla selezione** di un titolo EU (`market/isin-resolver.ts` + `/api/market/resolve`) così grafico/prezzo partono senza incollarlo a mano — **opzionale**, via EODHD (`EODHD_API_KEY` server-only; senza chiave degrada con grazia → `{isin:null}`). **Campo ISIN inline** nel form operazione (precompilato se risolto, sempre modificabile). Diagnosi in prod (sonda temporanea, poi rimossa): **Yahoo = 429 dagli IP Vercel** (confermato morto), **justETF + OpenFIGI = 200** (raggiungibili); **nessun resolver ticker→ISIN gratuito/keyless** da datacenter → EU affidabile solo per ISIN. Verificato in locale: AAPL→308.22 USD, ISIN JE00B1VS3333→49.56 EUR, resolve senza key→null. **EODHD ora attiva (`EODHD_API_KEY` su Vercel Prod+Dev)** + **mappa curata** per i ticker EU ambigui: verificato in **prod** SLVR.MI→`GB00B15KY328`/**44.52 EUR** (WisdomTree Silver, via curated) e IWDA→IE00B4L5Y983 (via EODHD confident); SLVR ambiguo senza mappa→null (mai indovina). |
| 2026-07-05 | Fase 2 — Scansione scontrini | **OCR riscritto** in modulo `src/lib/ocr/` (`parse.ts` puro+testabile, `suggest.ts`, `preprocess.ts`, `index.ts`; ex `ocr.ts` rimosso). **TOTALE affidabile**: parser IT con priorità keyword (TOTALE COMPLESSIVO/DA PAGARE > TOTALE € > TOTALE > IMPORTO) ed **esclusioni** (SUBTOTALE/IVA/SCONTO/RESTO/CONTANTE/CARTA…), importo IT/EN (`1.234,56`), fallback max su righe non-pagamento. **Data** gg/mm/aaaa (e `-`/`.`/`yy`) plausibile. **Suggerimenti incrociati coi dati UTENTE**: fornitore per match fuzzy sui vendor esistenti + **categoria** per concetto merceologico (Esselunga→spesa, farmacia→salute, ENI→trasporti, Enel→bollette, ristorante→tempo libero…) mappato alla categoria di spesa dell'utente. **Preprocessing** immagine (grigio+contrasto+upscale) pre-Tesseract. Scan page: pre-compila totale/data/fornitore/**categoria** + badge, **tutto modificabile**. Verificato: 14 test parser + 8 suggerimenti verdi, build web+native. **ML Kit nativo = Stage 2** (Tesseract resta, richiede rete al 1° uso). |
| 2026-07-05 | Fase 2b — OCR nativo Vision + fix camera + parser v2 | **Fix crash fotocamera iOS**: mancava `NSCameraUsageDescription` in `Info.plist` (iOS termina l'app se la webview apre la camera senza purpose string) → aggiunta + `NSPhotoLibraryUsageDescription`. **OCR NATIVO Apple Vision** (`ios/App/App/VisionOcrPlugin.swift` `CAPBridgedPlugin` "VisionOcr" + `src/lib/ocr/native-ocr.ts`): su iOS `runOcr` usa Vision (accurate, it-IT+en-US, on-device/offline) con **fallback Tesseract** su web/errore. Plugin aggiunto al target App nel pbxproj (il progetto NON usa gruppi sincronizzati → riferimenti espliciti) + **compile-check `xcodebuild` OK**. **Parser/suggerimenti v2** (diagnosi su 9 scontrini reali, OCR harness): vendor per **dizionario insegne** (Mediamarket→MediaWorld) + **skip banca/circuito** (Intesa/Visa → esercente vero, es. Patentando) + filtro rumore OCR (`looksLikeName`); categoria **bar≠ristorante**, **priorità sottocategorie** (Esselunga→sottocat. "Spesa"), mapping **conservativo** (elettronica/abbigliamento → nessun suggerimento se manca la categoria). I totali/date errati sui 2 Esselunga erano **OCR garbled** di Tesseract → risolti da Vision. |
| 2026-07-05 | Fase 2c/2d — data da num. fiscale + **registrazione plugin Vision** | **Data**: `extractDate` (parse.ts) ora, se non c'è una data stampata, ricava il ggmmaa dal **numero documento fiscale** (Esselunga: `1036 290625`→29/06). **Badge motore OCR "Vision/Tesseract"** nella scan (diagnostica). **BUG RISOLTO** (prezzo/data errati Esselunga = badge diceva "Tesseract"): **il plugin Vision NON si registrava** → ogni scan cadeva su Tesseract. **`CAPBridgedPlugin` si auto-registra SOLO per i plugin-pacchetto** (npm) elencati in `capacitor.config.json`; i plugin **LOCALI** vanno registrati a mano → nuovo **`ios/App/App/MainViewController.swift` (`: CAPBridgeViewController`)** che in `capacitorDidLoad()` fa **`bridge?.registerPluginInstance(VisionOcrPlugin())`** (⚠️ `registerPluginType` è NO-OP con auto-register ON), + `Main.storyboard` customClass→`MainViewController`. **Verificato nel simulatore** (`simctl` + `log stream`: `load()` chiamato) + path base64→CGImage→Vision (99 righe). |
| 2026-07-06 | **Fase 3 — Collegamenti account (famiglia)** | **Branch `feature/family-groups`** (mergiato). Gruppi condivisi con N membri, invito via **codice/link**. Ognuno sceglie in **"Cosa condivido"** quali **conti/portafogli** mostrare (permesso **view/edit**, con **categorie da nascondere**); **"Dal gruppo"** = vista combinata sola-lettura (o modifica) con etichetta proprietario. **Approccio B** (`supabase_groups.sql`): RLS dati INVARIATE (sync offline intatto), accesso condiviso via **funzioni `fv_*` SECURITY DEFINER** (guardate da appartenenza + share; categorie/asset solo se referenziati; movimento resta dell'owner del conto). Pagina `/family` + `groups/{client,shares,shared-data,shared-edit}.ts` + `components/family/*`. **Verificato E2E** (utenti simulati, transazioni rolled-back): membro vede solo il condiviso, esclusa nascosta, non-membro nulla, edit-permission rispettata. **Review sicurezza**: `fv_*` revocate ad **anon** (solo authenticated); RLS strict sulle 4 tabelle. Gotcha: applicare `create function` SENZA test raising nella stessa transazione (sennò rollback della funzione). |
| 2026-07-06 | **Fase 4 — Onboarding & Tutorial** | **Branch `feature/onboarding-tutorial`**. Benvenuto **solo-nativo** (2-3 slide + accettazione termini/cookie, `WelcomeGate` sul `/login`; link legali via `REMOTE_BASE` perché `build:native` esclude `(public)`) + **tutorial guidato** al primo accesso (coach-mark `src/components/onboarding/coach-mark.tsx` che **naviga da sé** alla pagina di ogni passo — **Conti→Categorie→Movimento→Scansiona** — e ne evidenzia la CTA; il passo movimento avanza sull'evento reale **`tx-created`** emesso da `store.addTransaction`; **ripresa** da flag per-utente; **auto-completa in silenzio** chi ha già movimenti; uscita di sicurezza). **Tip per-pagina** prima visita (`PageTip`, soppresso durante il tour) su budget/report/investimenti/fornitori/importa/famiglia. Sezione **Impostazioni** "Tutorial e suggerimenti" (rivedi/reimposta). Modello puro **`src/lib/onboarding/steps.ts`** (+ fixture `scripts/test-onboarding-steps.ts`, Node 25 strip-types) + flag **`flags.ts`** (Preferences/localStorage, per-utente). i18n `onboarding.*` IT/EN. Verificato: fixture + `tsc` + `build` + `build:native` verdi. Nota: la decisione "l'utente tocca il menu" è stata ribaltata in **auto-navigazione** perché nel nativo la nav è in un drawer chiuso (`MobileDrawer`). |
| 2026-07-06 | **Fase 4b — Onboarding v2 (feedback su device)** | Dopo test reale: **il tour ora GUIDA i click di navigazione** (niente più auto-`router.push` che disorientava) — il coach-mark indica **menu → voce → CTA** (mobile: hamburger `nav-menu` + voce `drawer-nav-*`; desktop: `side-nav-*`) e avanza quando l'utente naviga davvero; la Topbar emette `ivault:drawer` per far spostare lo spot all'apertura del menu. **Stile "gioco gratuito"**: dim molto più leggero (nero 25%), **anello che pulsa** (`animate-ping`) + **freccia che rimbalza** sul target; il coach-mark traccia il target in continuo (rAF) e ha modalità `blocking`/non-bloccante (il passo movimento è non-bloccante così il dialog "Nuovo movimento" resta usabile). **Rimosso** il bottone "Esci dal tutorial". **Pallino che pulsa** accanto alle voci di nav mai visitate (`NavVisitedProvider` + `fv.navseen.<uid>`, marcate a ogni navigazione; "Reimposta i suggerimenti" li ripristina subito via evento). Verificato: fixture + `tsc` + `build` + `build:native`. |
| 2026-07-06 | **Fase 5 — Revisione policy/legale** | Testi legali estratti in **moduli condivisi client-renderable** (`src/components/legal/*`: `legal-meta`, `privacy-body`, `terms-body`, `cookie-body`) — un solo punto di verità per web e app. **Contenuti aggiornati** alle funzioni reali: Investimenti + **provider dati di mercato** (Twelve Data/justETF/EODHD/OpenFIGI, ricevono solo simbolo/ISIN), **condivisione Famiglia**, **biometria** (gestita dall'OS, nessun dato biometrico trattato dall'app), **app nativa/offline/sync Realtime** + archiviazione locale (Capacitor Preferences), **OCR on-device** (Apple Vision), stato onboarding. **Titolare: Lorenzo Filipetta**; contatto `lollofilipetta@gmail.com`; data 6 lug 2026. **Viewer legale IN-APP** (`legal-modal.tsx`, barra Privacy/Cookie/Termini): Welcome e Impostazioni aprono i documenti dentro l'app, non più via URL esterno (`REMOTE_BASE`). Verificato tsc+build+build:native. |
| 2026-07-06 | **Fase 7 — Review codice (R1–R4)** | **Branch `feature/code-review`**. Diagnosi log Xcode (docx utente): rumore WebKit benigno + 2 errori veri, risolti. **R1**: React #418/#423 = hydration mismatch dei gate (`isNative()` nello stato iniziale ≠ pre-render) → nuova costante di build **`IS_NATIVE_BUILD`** (`NEXT_PUBLIC_BUILD_TARGET` da build-native.mjs) in AuthGate/WelcomeGate — il bundle nativo pre-renderizza lo splash (verificato `aria-busy` in out/); ERROR syncqueue al 1° avvio → `readdir` memoizzato in driver.ts (niente plugin-call rifiutate). **R2**: DRY navigazione — `isNavActive` unica in nav-items.ts + `nav-common.tsx` (NavLinks/NavFooter/useSignOut/useSessionEmail); Sidebar 140→40, Drawer 200→116. **R3**: 13 chiavi i18n orfane rimosse (×2 lingue, verificate anche contro `t(\`...\`)` dinamici) + factory `userStringSet` in flags.ts. **R4**: **ESLint funziona di nuovo** → 5 finding fixati (2 apostrofi + 3 exhaustive-deps con deps PROVATE stabili) → **`ignoreDuringBuilds` RIMOSSO, lint di nuovo gate di build**. Regola d'oro: zero modifiche funzionali; ogni batch verificato tsc+build(+native). **R5**: scansioni sistematiche — zero console.log residui; **9 simboli morti rimossi** (PERIOD_* soppiantate dall'i18n, inferKind, startOfMonth/endOfMonth, RepoEvent…); **ZERO `any` nel codebase** (35→0): row-interface esportate dai mapper e riusate da supabase.ts + RPC gruppi (`Owned<T>`), interfacce minime per i JSON esterni (TdSymbol/TdBar/JePoint/EodhdHit — il tipo ha scovato subito un campo non dichiarato), helper `errorMessage()` in utils per i 6 `catch` fotocopia, `TransactionFormValues` nello scan. Verifica finale: fixture+tsc+lint+build+build:native verdi; errori Xcode confermati spariti su device dall'utente. |
| 2026-07-07 | **Fase 7b — Lettura integrale delle grandi pagine** | **Branch `feature/code-review-pages`**. Su richiesta utente: lettura umana riga-per-riga dei 4 hotspot — **reports (1583), transactions (1403), transaction-form (1390), import (1165)** → tutti **promossi** (decomposizione di giugno solida, logica corretta, i18n completa; nessuna ristrutturazione necessaria). **Finding vero e FIXATO**: la regola §8/§10.6 (`pickColor`, mai `color ?? "currentColor"` — pallini bianchi/invisibili in dark mode) era violata in **18 punti** su 10 file (filtri movimenti, transaction-form ×5, search-picker, bulk-edit, share-config, review-cells, category-breakdown, top-vendors, investment-form ×4) → tutti a `pickColor(id, color ?? undefined)`; in review-cells (niente id in scope) chiave hash = nome risolto. **Log Xcode "unsafeForcedSync … Swift Concurrent context"**: diagnostico di WebKit/framework Apple su iOS 18+, il nostro Swift non usa Swift Concurrency (solo GCD) → benigno, nessuna azione. Findings per Fase 6 in §12 (i18n attributi). Verificato fixture+tsc+lint+build+build:native. |
| 2026-07-07 | **Fase 6 — Bug-fixing autonomo** | **Branch `feature/bugfix-fase6`**. **(1) BUG TIMEZONE (il più serio)**: `new Date("yyyy-mm-dd")` è mezzanotte UTC ma i getter usati erano LOCALI → per utenti a ovest di UTC il 1° marzo finiva in febbraio (monthKey/yearKey/formatDate/getPeriodKey/txInPeriod + siti in dashboard/transactions/reports). Nuovo **`parseIsoDate`** (mezzanotte locale, idioma di recurrence.ts) + fast-path a slice; **PROVATO sui moduli reali compilati** con `scripts/test-date-helpers.sh` → 11/11 in New_York/Rome/Auckland; in Italia comportamento invariato. Il grafico asset resta in base UTC (coerente con le serie API). **(2) `flushDurableMirror` CABLATA** (finding Fase 7): flush del mirror durevole su `appStateChange`→background nel costruttore di SyncRepository (il debounce 800ms poteva perdere l'ultima scrittura alla sospensione iOS). **(3) i18n completata**: toast di settings (export/ricarica) + 5 title/aria dell'import + campo `{p.field}` nella modale correzioni + aria stat-card + title review-cells → tutti `t()` con chiavi IT+EN nuove/riusate. **(4) Errori uniformi**: 25+ siti `String(e)`/`String((e as Error)?.message ?? e)` → `errorMessage(e)`. **Caccia pattern estesa senza altri finding**: sort su array locali ✓, JSON.parse tutti try-guarded ✓, parseInt sempre con radix ✓, uuid legacy solo nel fallback documentato di local.ts ✓, SW network-first sulle navigazioni ✓. Verificato: 2 fixture + tsc + lint + build + build:native. |
| 2026-07-10 | **Investimenti — ricerca/grafici multi-fonte (fondi + obbligazioni/certificati)** | **Branch `feature/investments-fix2`**. Casi utente: fondo "Amundi F. Global Equity G Eur" senza grafico; certificato "I77623.TI" introvabile (codice interno Yahoo per EuroTLX: NESSUNA fonte free lo indicizza — verificato TD/EODHD/BIt/DDG; Borsa Italiana grafici = Incapsula-protected, la vecchia ChartWService è vuota). **Fix**: (1) **nuovo `market/eodhd.ts`** — la search EODHD è **quota-free** (contatore separato, 500/g, verificato col contatore `apiRequests`) e copre i **FONDI** (`EUFUND`, Code=ISIN, NAV inclusa) + **scala di rilassamento query** ("Amundi F. Global Equity G Eur"→0 letterale, senza punteggiatura→4 hit col fondo giusto); `/eod/{ISIN}.EUFUND` per lo **storico NAV** (consuma quota 20/g → revalidate 6h, SOLO ultimo fallback). (2) **nuovo `market/openfigi.ts`** — identificazione per ISIN di **obbligazioni/certificati** (nome/tipo, keyless, Vercel-ok): trovabili e aggiungibili col prezzo manuale (nessuna fonte grafico free per questa classe — dichiarato in UI). (3) `search.ts` orchestratore: nome → TD+EODHD in parallelo con merge dedup (TD cap 10, tot 15); ISIN → TD→EODHD→justETF+FIGI→FIGI; `Promise.allSettled` ovunque (una fonte giù non rompe la ricerca). (4) catena history: TD→justETF→**EODHD EUFUND**; (5) route quote: formato **`SYM~ISIN~CCY`** retro-compatibile + fallback justETF→EODHD-search per gli item con ISIN (i fondi si aggiornano quota-free); le 2 pagine investimenti passano ISIN+valuta. (6) UI: badge **Fondo/Obblig.-Cert.** nei risultati, hint "prova con l'ISIN" su 0 risultati, copy noChartHint onesto; store: self-heal ISIN su asset esistente (bump updatedAt solo per l'edit vero). Verificato: 9/9 curl su dev (fondo esatto trovato+grafico 249 punti 1y, cert identificato via FIGI, AAPL/SLVR.MI/ISIN-ETF invariati) + tsc+lint+build+build:native. |
| 2026-07-10 | **Condivisione v2 — rebrand «Famiglia»→«Condivisione», 4 bug, switcher persona** | **Branch `feature/sharing-v2`**. **BUG (fix nel DB, provati con JWT simulati e rollback)**: (1) le **categorie nascoste erano visibili e usabili** aggiungendo movimenti sul conto altrui → nuova `fv_category_allowed` (del proprietario ∧ non esclusa) in picker+add+update + guardia vendor-del-proprietario (11 cat → 10 visibili, scrittura sull'esclusa rifiutata); (2) **collegamento non in tempo reale** → 4 tabelle gruppo nella publication `supabase_realtime` + subscribe nel provider (membri/condivisioni si aggiornano live; i DATI altrui si rinfrescano su focus: le RLS strict non consegnano eventi di altri utenti); (3) **movimenti oltre 1000 spariti** → `fv_group_transactions`/`fv_group_investment_transactions` paginate con `.order(date desc,id).range()` (sintassi RPC verificata su PostgREST) + la UI non tronca più a 60; (4) **portafogli condivisi non apribili** (chip inerti, mai costruito il dettaglio) → `fv_group_assets`/`fv_group_investment_transactions` cablate: il dettaglio è la STESSA pagina portafoglio/asset in sola lettura. **Rebrand**: `/family`→`/sharing` (+redirect web), chiavi `family.*`→`sharing.*` (110×2), nav «Condivisione», `components/family`→`components/sharing`, legali «funzione Condivisione» (data 10/07), default nome gruppo 'Gruppo'. **UX nuova (scelta utente)**: niente pagina-vista — **switcher [I miei \| <nome> \| Insieme]** (pattern Tabs del Budget) su Dashboard/Movimenti/Report/Investimenti; `SharedScopeProvider`+`useScopedStore()` (`src/lib/groups/scope-context.tsx`) sostituiscono gli ARRAY dello store per scope (pagine quasi intoccate); «Insieme» = merge con **rimappatura categorie/fornitori per nome** e budget esclusi (personali); nomi conti/portafogli etichettati `· proprietario`; mutazioni guardate (no-op o RPC) negli scope condivisi; `account-context` su store scoped (il selettore conti segue lo scope). **Form movimento**: i conti condivisi con permesso modifica compaiono nel selettore (categorie del proprietario senza nascoste, niente fornitore/ricorrenza/verificato) → salva via `fv_group_add_transaction`; eliminazione righe altrui solo su conti 'edit'. Pagina `/sharing` = solo gestione (invito/membri/cosa condivido). Verificato: E2E SQL (esclusioni lettura+scrittura, portafoglio col co-membro: 1 pf/1 op/1 asset/3 mov/1 conto) + tsc+lint+build+build:native. Da provare su device: realtime join + switcher su iPhone. |
| 2026-07-11 | **Benvenuto nativo v2 — carosello con mockup + fix "Crea account"** | **Branch `feature/welcome-v2`**. Su feedback utente ("tutto nero, niente swipe, Crea account porta ad Accedi") + ricerca best practice (Revolut/N26/Duolingo: mostra il PRODOTTO, non icone; friction minima). **Redesign `welcome-slides.tsx`**: 4 slide con **MOCKUP dell'app** (saldo+barre animate `fv-rise`, scontrino con linea di scansione `fv-scan` → movimento, grafico che si disegna `fv-draw`, switcher persona+avatar) — stile "alba finanziaria": base chiara con aloni indigo/teal, titoli **Fraunces** (`font-display`, già nel root layout), dark = navy colorato MAI nero piatto; keyframes `fv-*` + `.no-scrollbar` in globals.css. **Carosello CSS scroll-snap** (swipe avanti/indietro + puntini cliccabili, zero librerie); CTA fissa sempre visibile ("Crea account gratis" gradient + "Ho già un account") con **consenso IMPLICITO** sotto ("Continuando accetti…", link `LegalModal`, `recordConsent` al tap — via la checkbox). **BUG FIX (diagnosi con overlay a schermo nel simulatore)**: nel WebView Capacitor la query di `window.location.assign("/login/?mode=signup")` **si perde** (`location.search` vuota all'arrivo) → il vecchio `?mode=signup` non poteva funzionare; la scelta ora viaggia in **localStorage one-shot** (`familyvault.login.mode`, letto+rimosso dall'effect del login) con query come fallback (web ok via SSR). Logo: `/icons/icon-192.png` (l'`icon.svg` di Next è una ROUTE: non esiste nell'export statico). **Verificato nel simulatore iOS** (cicli build:native+xcodebuild+simctl, tap/swipe via computer-use): 4 slide light+dark, swipe bidirezionale, dots, CTA → atterra sulla tab **Crea account**. tsc+lint+build+build:native verdi. |

---

## 12. Bug noti / debt

- I file lock di Excel (`~$pabase_schema_v2.sql`, `~$pabase_fix_rls.sql`)
  sono nella root: non toccare, sono lock file di Numbers/Excel.
- `tsconfig.tsbuildinfo` viene rigenerato a ogni build (non è in `.gitignore`
  ma andrebbe).
- L'OCR (`scan/page.tsx`) usa Tesseract lato client: lento, ~3-5s per
  scontrino. Non funziona offline al primo caricamento (scarica i modelli).
- ~~`accounts/page.tsx` dead-code `isPrimary`~~: già rimosso (verificato in
  Fase 7: nessuna occorrenza di `isPrimary`/`PRIMARY_ACCOUNT_ID` nel file).
- ~~**ESLint non si carica in locale**~~: RISOLTO (Fase 7, 2026-07-06). Il lint
  funziona, il codebase è lint-clean e `ignoreDuringBuilds` è stato rimosso —
  il lint è di nuovo un gate di build (vedi §2).
- ~~**`flushDurableMirror` è scritta ma MAI cablata**~~: RISOLTO (Fase 6,
  2026-07-07) — cablata a `App.addListener("appStateChange")` nel costruttore
  di `SyncRepository` (solo nativo): flush immediato del mirror durevole al
  passaggio in background.
- **Rinominare la cartella `Budget_Famiglia`** (es. in `iVault`) scollega il
  worktree git e i tool "perdono" i file finché non torna al nome originale.
  Rinominala solo a progetto fermo.
- **Deploy/verifica**: progetto Vercel `budget` (team `hahacactus-projects`).
  Si controlla con `vercel ls budget` / `vercel inspect <url> --logs` (la CLI
  NON funziona in background: solo foreground). URL prod: `budget-sooty-theta.vercel.app`.
- ~~**Toast hardcoded in italiano** in `settings/page.tsx`~~: RISOLTO (Fase 6,
  2026-07-07) — ora `t()` (chiavi `reports.export*` riusate + `settings.reloaded`/
  `reloadFailed`).
- ~~**i18n attributi hardcoded IT**~~: RISOLTO (Fase 6, 2026-07-07) — import
  (title/aria ×5 + campo `{p.field}` tradotto via HEADER_KEY), stat-card,
  review-cells → tutti `t()`. ⚠️ Resta valido: NON tradurre l'aria-label
  "Menu di navigazione" del `mobile-drawer` senza aggiornare in coppia il filtro
  in `tour-provider.tsx` che lo usa per distinguere il drawer dai dialog.
- **Vercel Preview** non ha `SUPABASE_SERVICE_ROLE_KEY` (la CLI dava errore
  sull'ambiente preview): le deploy di preview/PR non possono eliminare account
  finché non la si aggiunge dal dashboard. Production e Development ce l'hanno.
- `deleteAccount` nello store = elimina un **conto** (budget), NON l'utente: da non
  confondere con l'eliminazione account utente (`POST /api/account/delete`, §17).
- **App nativa — vendor/account di sistema per `isSystem`, mai per uuid legacy**:
  in modalità nativa lo stato locale rispecchia il DB remoto, dove "Sconosciuto"
  ha un uuid FRESCO per-utente. `LocalRepository.migrateToV3`/`deleteVendor`
  cercavano il vendor di sistema per l'uuid legacy `UNKNOWN_VENDOR_ID` (`…099`):
  non trovandolo iniettavano il SEED legacy → `getSystemVendorId` ritornava un id
  inesistente sul DB → **FK violation al sync** (`transactions_vendor_id_fkey`,
  op scartata). Risolto usando `isSystem`. Regola: nel codice storage NON usare
  mai gli uuid legacy `…001`/`…099` come lookup/fallback (già §10.1).
- **Sync MULTI-DISPOSITIVO** (v7): LWW per-riga per ora di modifica (`updatedAt`
  timbrato all'edit + guardia DB `fv_lww_guard` che rifiuta lo stale) + Realtime.
  I price-cache write (`applyQuotes`/`setManualPrice`) NON bumpano `updatedAt`
  (evitano di clobberare edit concorrenti col full-row; si riapplicano dopo il
  pull). Il client **Realtime va autenticato** (`realtime.setAuth`), sennò anon
  + RLS strict = nessun evento. Conflitto stesso-record: vince l'edit più recente.
- **Simulatore**: `xcrun simctl io … screenshot` (Bash) è affidabile; la cattura
  schermo full-desktop di computer-use può rompersi a metà sessione (SCContentFilter).

---

## 13. Variabili d'ambiente

`.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
# SOLO server (MAI prefisso NEXT_PUBLIC → non deve finire nel bundle client).
# Abilita l'eliminazione account in-app: POST /api/account/delete usa questa
# chiave (via src/lib/supabase/admin.ts) per auth.admin.deleteUser(uid); i dati
# cascano via ON DELETE CASCADE. Senza la chiave, la route risponde 501 e il
# bottone "Elimina account" in Impostazioni mostra "non configurata sul server".
SUPABASE_SERVICE_ROLE_KEY=eyJ...
# Investimenti (server-only, NON NEXT_PUBLIC):
TWELVE_DATA_API_KEY=...   # ricerca/prezzi USA-forex-crypto (§11 2026-07-04)
EODHD_API_KEY=...         # (a) resolver ticker→ISIN titoli EU; (b) FONDI COMUNI:
                          # ricerca+NAV via /search (quota-free, 500/g) e storico
                          # via /eod {ISIN}.EUFUND (20/g, cache 6h). OPZIONALE
                          # (senza → niente fondi/resolve). Su Vercel Prod+Dev.
```

Se mancano le prime due: l'app gira in modalità localStorage (sviluppo locale
solo, nessun multi-utente, nessun cloud). La `SERVICE_ROLE_KEY` è opzionale ma
necessaria per l'eliminazione account (requisito App Store/Play).

Su Vercel: setta le stesse env nelle Settings → Environment Variables (la
`SUPABASE_SERVICE_ROLE_KEY` come **Secret**, solo ambienti server).

---

## 14. Procedura per attivare un secondo utente VIP

1. Lancia `supabase_multi_tenant.sql` (se non l'hai mai fatto). Tutti i
   tuoi dati attuali finiscono al primo utente esistente.
2. Aspetta che Vercel deployi il codice nuovo (o pusha tu manualmente
   se hai modifiche locali).
3. Su Supabase Dashboard → Authentication → Users → "Add user"
   con email del nuovo utente.
4. Manda l'invito magic-link (o crea password manuale).
5. L'utente nuovo si logga → l'app gli crea automaticamente un
   "Principale" + "Sconosciuto" + 12 categorie seed con uuid freschi.
6. Da quel momento i due utenti vedono dati isolati: cambi nell'uno
   non sono visibili all'altro. Le RLS bloccano qualunque tentativo
   di leggere o scrivere sui dati di un altro utente.

---

## 15. Storia delle migrazioni schema

| Versione | File / Nome migrazione | Cosa cambia |
|---|---|---|
| v1 | (nessuno, schema iniziale) | Tabelle base accounts/categories/transactions/budgets |
| v2 | `supabase_subcategories.sql` | Aggiunge `parent_id` su categories |
| v3 | `supabase_schema_v2.sql` | Multi-conto + vendor entity + budget complessivo + budget periods |
| ~~v3.1~~ | ~~`supabase_fix_rls.sql`~~ | **RIMOSSO** (giugno 2026): creava policy open per anon, pericoloso se rieseguito post-multi-tenant |
| **v4** | **`supabase_multi_tenant.sql`** | **user_id NOT NULL su tutte le tabelle + RLS strict per-utente. Drop di TUTTE le policy anon residue** |
| v4.1 | `drop_anon_policies_v4_fix` (apply_migration) | Hot-fix applicato live: drop di policy "anon read/write" residue che scavalcavano le strict |
| **v4.2** | **`tx_perf_indexes_for_10k`** (apply_migration) | **Indici performance per 10k+ movimenti: idx_tx_account, idx_tx_vendor, composito idx_tx_user_date, idx_bg_user_period** |
| **v4.3** | **`supabase_schema_v2.sql` cleanup** (giugno 2026) | **Rimosso blocco RLS fallback "fv auth all" da v2: non re-installa più policy aperte se rieseguito** |
| **v5** | **`supabase_investments.sql`** | **Sezione Investimenti: 3 tabelle (`investment_portfolios`/`investment_assets`/`investment_transactions`) + colonna `transactions.investment_tx_id` (FK ON DELETE CASCADE) + RLS strict `fv user *` + indici. Additivo/idempotente.** |
| **v6** | **`supabase_sync.sql`** | **Sync offline-first (app nativa): `updated_at timestamptz` + trigger `fv_touch_updated_at` su tutte le 8 tabelle dati. Base per LWW per-riga. Additivo/idempotente. APPLICATA live.** |
| **v7** | **`supabase_sync.sql`** (aggiornato) | **Sync MULTI-DISPOSITIVO: trigger `fv_lww_guard` sostituisce `fv_touch_updated_at` (rifiuta le UPDATE con `updated_at` più vecchio → LWW per-riga; retro-compat: null/uguale → bump now()). + 8 tabelle in publication `supabase_realtime`. APPLICATA live.** |
| **v8** | **`supabase_groups.sql`** | **Condivisione (ex Famiglia): `groups`/`group_members`/`group_shares`/`group_share_category_exclusions` + RLS strict + funzioni membership/accesso `fv_*` (SECURITY DEFINER) + `fv_category_allowed` + le 4 tabelle in `supabase_realtime`. Additivo/idempotente. APPLICATA live.** |
| **v9** | **`supabase_scan_memory.sql`** | **Apprendimento scansione: tabella `scan_memory` (unique `(user_id, fingerprint)`; `vendor_id`/`category_id`/`account_id` FK `ON DELETE SET NULL`) + RLS strict per-utente + indice `user_id` + `updated_at`/`fv_lww_guard` (LWW multi-device) + publication `supabase_realtime`. Additivo/idempotente. APPLICATA live.** |
| **v11** | **`supabase_hardening.sql`** | **Irrobustimento post-audit (26/07/2026): `amount >= 0` su transactions/budgets, `fees >= 0`, limiti di lunghezza su 25 colonne di testo, `search_path` su `fv_lww_guard`, bucket `receipts` ristretto ai soli MIME immagine. Non tocca il modello di autorizzazione. Additivo/idempotente. APPLICATA live.** |
| **v12** | **`supabase_recurring_rules.sql`** | **Ricorrenti come regola: tabella `recurring_rules` + unique index parziale `ux_transactions_series_date` + RLS strict + `fv_lww_guard` + realtime. Sostituisce le occorrenze pre-scritte. APPLICATA live (27/07/2026).** |
| **v10** | **`supabase_receipts_storage.sql`** | **Immagini scontrino su Supabase STORAGE: bucket privato `receipts` + 4 policy RLS per-utente su `storage.objects` (path `<uid>/<txId>`); la colonna `transactions.receipt_image` contiene solo il marker `@receipt`. Migrazione dati one-shot via service role (27 immagini). APPLICATA live.** |

Per uno stato pulito da zero: lancia v3 + v4 in ordine. Sono entrambi
idempotenti e safe insieme. La v4.1 è inclusa nel v4 aggiornato. La v4.2
è solo performance — opzionale ma raccomandata per utenti con >1000 mov.

---

## 16. Tooling / MCP — note operative

Su questo progetto sono spesso disponibili questi MCP (l'integrazione **Ruflo è
stata rimossa** a giugno 2026):

- **Supabase MCP** (`mcp__…__execute_sql`, `apply_migration`,
  `list_projects`, `list_tables`, `get_advisors`): per ispezionare e
  modificare il DB live (project ref `beuixaqvebnnpeeplymx`, nome "Budget",
  eu-central-1). Utile per: vedere policy attive, contare righe per utente,
  applicare hotfix RLS senza rideploy. **Attenzione a non pompare dati di test
  in produzione**: chiedi sempre prima di inserire/cancellare migliaia di righe.
- **Vercel MCP** / **CLI**: per controllare deploy e runtime log (progetto
  `budget`, team `hahacactus-projects`). La CLI funziona SOLO foreground.

Convenzione: ogni hotfix DDL applicato via `apply_migration` deve essere
**replicato** anche nel file SQL versionato (`supabase_multi_tenant.sql`
o nuovo file v5+) così chi deploya da zero ottiene lo stesso risultato.

---

## 17. Sicurezza — audit trail & known issues

### Audit completo — 26 luglio 2026 (pre-pubblicazione App Store)

**Verificato SUL CAMPO, non solo letto** (query con JWT simulato e rollback):

| Prova d'attacco | Esito |
|---|---|
| Utente autenticato NON membro legge movimenti/conti/categorie/fornitori/portafogli/membri di un gruppo altrui (6 RPC) | **0 righe** in tutti i casi |
| SELECT diretta su `transactions`/`accounts` di altri (RLS) | **0 righe** |
| Scrittura via `fv_group_add_transaction` su conto altrui senza permesso | **bloccata** (`no edit permission`) |
| INSERT diretta spacciandosi per un altro `user_id` | **bloccata** (violazione RLS) |
| Espellere un membro da un gruppo altrui | **bloccata** (`only the owner can remove members`) |
| Importo negativo / nota da 5000 caratteri / budget negativo | **rifiutati** dopo la v11 |
| `service_role`, `TWELVE_DATA_API_KEY`, `EODHD_API_KEY` nei bundle client | **assenti** (controprova: la anon key c'è, com'è giusto) |

**Esito**: il modello di autorizzazione (RLS strict + funzioni `fv_*` guardate) è
**corretto**. Le 23 funzioni `SECURITY DEFINER` hanno tutte `search_path=public`
e delegano la verifica ad `fv_can_edit_account`/`fv_group_transactions`, che
controllano `auth.uid()` e l'appartenenza. RLS attiva su **tutte le 13 tabelle**,
zero policy per `anon`. Codice invito = 32 esadecimali da `gen_random_uuid()`
(~122 bit, non forzabile). Storage `receipts`: privato, 10 MB, tutte e 4 le
operazioni vincolate a `foldername[1] = auth.uid()`.

**Correzioni applicate** (nessuna era una falla di riservatezza; sono difese in
profondità e integrità):

1. **`supabase_hardening.sql` (v11, APPLICATA live)** — le RLS impedivano di
   toccare i dati ALTRUI ma non di scrivere valori assurdi nei PROPRI chiamando
   PostgREST direttamente: aggiunti `amount >= 0` (transactions, budgets),
   `fees >= 0`, e **limiti di lunghezza su 25 colonne di testo** (i dati reali
   stanno sotto i 65 caratteri; i limiti sono 32–2000). Nota: `>= 0` e non
   `> 0` perché la cassa collegata a un investimento usa `Math.abs()` e può
   valere 0 su un asset a costo zero.
2. **`fv_lww_guard`**: `search_path` fissato (era l'unico avviso del linter
   Supabase su questo fronte; ora sparito).
3. **Bucket `receipts`**: `allowed_mime_types` ristretto alle sole immagini —
   prima accettava QUALSIASI file, rendendo la cartella personale un hosting.
4. **Rate limiting** (`src/lib/rate-limit.ts`) sulle 4 route `/api/market/*`:
   sono pubbliche per necessità (l'app nativa le chiama senza cookie) e
   consumano quota di terzi (EODHD: 20 chiamate/giorno sullo storico) → un
   flood lasciava gli Investimenti senza prezzi. 60 richieste/minuto per IP.
   ⚠️ **Limite dichiarato e MISURATO in produzione**: il conteggio è
   per-istanza. 65 richieste sequenziali → 0 bloccate; 90 parallele → 0
   bloccate (Vercel le distribuisce); **140 sequenziali → 41 bloccate (429)**,
   perché l'istanza calda accumula. Traduzione onesta: **frena l'abuso
   sostenuto da un singolo client, non un attacco distribuito**. Per un limite
   forte serve un contatore condiviso (Upstash/Redis) o le regole di rate
   limiting del firewall Vercel (lato dashboard).
5. **Cookie di sessione**: aggiunto il flag **`secure`** in produzione
   (`src/lib/supabase/cookie-options.ts`, usato da `route.ts` e
   `middleware.ts`). I default di `@supabase/ssr` sono `sameSite:"lax"` ✓ ma
   **senza `secure`**. `httpOnly` resta `false` **per necessità architetturale**:
   il client browser rilegge la sessione da `document.cookie`; metterlo a true
   romperebbe l'autenticazione. Rischio compensato impedendo l'XSS a monte
   (React fa escape, nessun `dangerouslySetInnerHTML` con dati utente — solo 3
   script statici in `layout.tsx` — e CSP con `script-src 'self'`).
6. **Tetti di lunghezza** su email (254, RFC 5321) e password (200) nelle route
   `/api/auth/{signin,signup}`.

**~~RIMASTO DA FARE DALL'UTENTE~~ → RISOLTO IN PROPRIO (26/07/2026)**: la
funzione Supabase "Leaked password protection" richiede il **piano Pro**, quindi
è stata **reimplementata nel codice**: `src/lib/pwned-password.ts` interroga
HaveIBeenPwned con **k-anonymity** (SHA-1 calcolato in locale, escono solo i
primi 5 caratteri dell'impronta → chi risponde non può sapere quale password si
sta verificando; la password non lascia mai il dispositivo/server). Gratuita,
senza chiave API. **FAIL-OPEN deliberato**: se il servizio è lento o giù, la
registrazione prosegue — un controllo di robustezza non deve poter impedire
l'accesso al proprio budget. Collegata a **tutti e tre** i punti in cui si
imposta una password: `/api/auth/signup` (web), la registrazione **client-side
del nativo** in `login/page.tsx` (senza questa, metà utenti sarebbe scoperta) e
la **reimpostazione** in `login/reset/page.tsx` (sennò il reset diventa la
scorciatoia per aggirare il controllo). `api.pwnedpasswords.com` aggiunto a
`connect-src` nella CSP, sennò il browser bloccherebbe la chiamata in silenzio.
Fixture: `scripts/test-pwned-password.ts` (si astiene se manca la rete).

**Non-problemi** (verificati e archiviati): SSRF sui proxy di mercato — host
costante e parametri sempre passati da `encodeURIComponent`/`URLSearchParams`,
e `interval` è addirittura ignorato (hardcoded `1day`); SQL injection — non
possibile via PostgREST/parametri; CORS — allowlist esplicita di origin native,
mai `*`, niente `Allow-Credentials`; security header — tutti presenti e
verificati live (HSTS preload, CSP, X-Frame-Options DENY, nosniff,
Referrer-Policy, Permissions-Policy). Gli avvisi Supabase
"SECURITY DEFINER eseguibile da authenticated" sono **by design**: è la funzione
Condivisione, e le funzioni sono guardate (verificato sopra).

⚠️ `npm audit` non è stato eseguibile (endpoint del registry npm rotto:
risposta malformata). Next.js è su **14.2.35**, che include la patch per
CVE-2025-29927. Da rifare quando il registry torna disponibile.



L'app ha attraversato un audit di sicurezza pre-public-signup a giugno 2026.
Findings principali e fix applicati:

### Risolto (CRITICAL/HIGH)
- **CVE-2025-29927 Next.js Middleware Auth Bypass**: upgrade `next` da 14.2.18
  a 14.2.33. Patch ufficiale del problema, no breaking changes.
- **`supabase_fix_rls.sql`** rimosso dal repo: creava `fv anon all using (true)`
  che, se rieseguito, scavalcava le strict policy multi-tenant. Live DB già
  clean (verificato via `pg_policies`); file rimosso per evitare foot-gun.
- **Schema v2 RLS fallback block**: rimosso `do $$ ... fv auth all ... $$`
  che potenzialmente re-installava policy aperte se rieseguito su DB
  pre-multi-tenant. Ora v2 fa SOLO `alter table ... enable row level security`
  + drop di eventuali policy aperte storiche. Tutte le policy strict vivono
  esclusivamente in `supabase_multi_tenant.sql`.
- **Legacy UUID fallbacks rimossi**: `PRIMARY_ACCOUNT_ID` e
  `UNKNOWN_VENDOR_ID` non sono più usati come default in `getSystemVendorId`,
  `defaultAccountId` (store), `fromTxRow` (supabase row mapper). In
  multi-tenant erano uuid del primo utente: usarli come fallback per altri
  utenti poteva causare FK violation o cross-reference. Ora ritornano `""`
  → DB rigetta in modo controllato.
- **Open-redirect su `/login?next=`** (hardened giugno 2026, Step C): la
  validazione vive in `safeNext()` (`src/lib/safe-redirect.ts`), helper
  condiviso client+server. Oltre a `//` e schemi assoluti, blocca il
  backslash-trick (`/\host`) e soprattutto il **dot-segment bypass**
  (`/..//host`, che `new URL` normalizza a `//host` protocol-relative): doppio
  controllo, pre-normalizzazione sull'input e post-normalizzazione sul path
  risultante. Verificato con `/..//evil.com`, `/x/..//evil.com`, ecc. Le route
  handler `/api/auth/*` fanno il redirect 303 server-side usando questo helper.
- **Middleware allowlist tightened**: da `path.startsWith("/auth")` a
  `path === "/auth/signout"` (esatto). Niente prefix-match aperto.
- **`userIdPromise` cache invalidation**: aggiunto `onAuthStateChange`
  listener in `SupabaseRepository` constructor che invalida il cache su
  `SIGNED_IN/OUT/TOKEN_REFRESHED/USER_UPDATED`. Previene cross-tenant
  write quando si fa logout/login nella stessa tab.
- **xlsx → SheetJS CDN release** (`https://cdn.sheetjs.com/xlsx-0.20.3/...`):
  release ufficiale con fix di prototype pollution e ReDoS. L'API è
  invariata, nessun cambio codice. La libreria su npm è abbandonata da
  SheetJS per ragioni di licensing.
- **Security headers globali**: aggiunti in `next.config.mjs`:
  `X-Frame-Options DENY`, `X-Content-Type-Options nosniff`,
  `Referrer-Policy strict-origin-when-cross-origin`, `Permissions-Policy`
  che disabilita camera/microphone/geolocation/etc., HSTS extra, e una
  CSP base con `frame-ancestors 'none'`, `object-src 'none'`,
  `base-uri 'self'`, `form-action 'self'`, e `connect-src` whitelist
  per Supabase + Tesseract CDN. `'unsafe-inline'` e `'unsafe-eval'` sono
  ancora necessari per il theme init inline + Tesseract Wasm.
- **Console.error redaction**: rimossi i `payload: toXRow(x)` dai log
  errore di `SupabaseRepository` (contenevano nomi conto, importi, note).
  Ora si logga solo `error` + `chunkStart/chunkSize` per i bulk (non PII).

### Rimanenti (LOW — non bloccanti)
- **Next.js 14.2.33** ha ancora `npm audit` warning HIGH per vari DoS:
  - Server Components DoS — usiamo SC minimamente
  - Image Optimizer DoS — mitigato con `images.remotePatterns: []` in
    `next.config.mjs` (nessun host remoto consentito)
  - HTTP smuggling rewrites — non usiamo `rewrites`
  - Cache poisoning App Router — usiamo App Router ma senza
    revalidation aggressiva
  - WebSocket SSRF — non abbiamo WebSocket server-side
  - i18n bypass — non usiamo i18n routing
  - CSP nonce XSS — non usiamo nonce
  - `beforeInteractive` XSS — non usiamo questa strategia
  Il fix richiede upgrade a Next 16 (major, breaking). **Decisione**:
  resto su 14.2.33. Tutti gli attack vector concreti che ci interessavano
  (CVE-2025-29927) sono patchati. I residui sono in features non usate.
  **Follow-up**: pianificare upgrade a Next 16 in un branch dedicato con
  test estesi.
- **glob/eslint-config-next**: build-time only (linting), no runtime impact.
- **uuid v9** ha advisory `GHSA-w5hq-g745-h8pq` solo se si passa `buf` arg.
  Noi usiamo `uuid()` senza argomenti → non sfruttabile.
- **`xlsx` (CDN release)**: la libreria è SAFE per il nostro pattern d'uso
  (`{ header: 1 }` ritorna array di array, niente iterazione su chiavi
  oggetto). La prototype pollution della release npm avrebbe richiesto
  iterazione su `parsedRow[someKey]`.
- **Service worker senza CSP nonce**: il SW (`/sw.js`) è servito dalla
  stessa origin, registrato da uno script inline statico. Possibile
  attaccare modificandolo su Vercel, ma servirebbe accesso al repo o
  pipeline.

### Verifiche da fare PERIODICHE
1. `npm audit` — almeno una volta al mese.
2. Supabase Dashboard → Database → Policies — verificare che ci siano
   SOLO le 4 policy `fv user *` per ognuna delle 5 tabelle, ruolo
   `authenticated`, con `user_id = auth.uid()`. NIENTE policy anon o `using (true)`.
3. Supabase Dashboard → Auth → Advisors — risolvere ogni warning.
4. Vercel logs → cercare pattern di abuso (signup massivi, errori 4xx ripetuti).

### Quando rimettere in privato l'app
1. Supabase Dashboard → Authentication → Providers → Email → `Enable signups` OFF.
2. Opzionale: cancellare manualmente gli account creati indesiderati via
   `Authentication → Users`.

### Threat model (post-public-signup)
- ✅ User A non può MAI leggere/scrivere dati di User B (RLS strict,
  verificato live + tutti i mutation in SupabaseRepository propagano `user_id`).
- ✅ Un utente non-autenticato non può accedere a nessuna rotta privata
  (middleware allowlist esatto).
- ✅ Iniezione SQL via PostgREST: non possibile (parametrizzato).
- ✅ XSS via JSX (React auto-escape su tutto il contenuto user-controlled).
- ✅ Open redirect: validato.
- ✅ Clickjacking: bloccato da `frame-ancestors 'none'` + `X-Frame-Options DENY`.
- ⚠️ Brute-force password: Supabase ha rate-limit di default (vedi
  Dashboard → Auth → Rate Limits). HaveIBeenPwned check ON dal Dashboard.
- ⚠️ Email spam (signup massivi con email altrui): mitigato da email
  confirmation ON (utente deve cliccare il link).
- ⚠️ Compromissione lato Supabase (chiavi service_role leaked, ecc.):
  non in nostro controllo. La `service_role` è usata **SOLO server-side**
  (`src/lib/supabase/admin.ts` → route eliminazione account), MAI nel bundle
  client. Nota: la chiave è stata incollata in chat una volta → valutarne la rotazione.

### File chiave per la sicurezza
- `src/middleware.ts` + `src/lib/supabase/middleware.ts` — auth gate
- `src/app/api/auth/{signin,signup}/route.ts` — auth POST server-side (form
  nativo → 303). Origin-check anti-CSRF + `safeNext` anti open-redirect
- `src/app/api/account/delete/route.ts` — elimina SOLO il proprio account (uid
  dalla sessione, mai da param) + origin-check anti-CSRF
- `src/lib/supabase/admin.ts` — client `service_role` SOLO server (mai
  `NEXT_PUBLIC_`); usato unicamente dalla route di eliminazione account
- `src/lib/supabase/route.ts` — Supabase client che scrive i cookie di
  sessione sul redirect 303
- `src/lib/safe-redirect.ts` — `safeNext()`, validazione redirect interni
- `src/lib/storage/supabase.ts` — tutti i mutation, ognuno con `user_id: uid`
- `src/lib/seed.ts:getSystemVendorId` — no legacy UUID fallback
- `supabase_multi_tenant.sql` — RLS policy strict (source of truth)
- `next.config.mjs` — security headers + CSP
