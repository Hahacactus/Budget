# Batch correzioni app #2 — giugno 2026

> Data: 2026-06-27 · Progetto: Budget_Famiglia / iVault
> Stato: design APPROVATO dall'utente ("procedi"). 3 domande chiave risposte.
> Piano di riferimento per implementazione in **5 fasi** validate (`tsc --noEmit`
> + `npm run build` per fase, commit per fase, deploy a blocchi su Vercel).
> NON toccare i flussi esistenti se non richiesto.

## Decisioni chiave (confermate)

1. **Movimento pianificato → diventa reale alla data, in automatico.** Nessun
   cron: lo stato "pending vs reale" è calcolato a **read-time** dalla data.
2. **Pianificati nei report = SÌ, "previsto" accanto al reale.** Dashboard con
   saldo proiettato (reale + previsto); report con serie/colonna "previsto".
3. **Lingua & valuta = traduzione VERA IT/EN + scelta valuta.** i18n in-casa
   leggero (provider + dizionari), default Italiano; valuta applicata a tutta
   l'app. Sub-ordine: **valuta prima**, poi traduzione.

## Principi trasversali

- **Pulizia del codice** (richiesta esplicita utente): file focalizzati, nessun
  `any` implicito, riuso dei pattern esistenti (`EntityIcon`, `pickColor`,
  `nextAvailableColor`, `UIStateContext`, store hooks).
- **Multi-tenant safe** (vedi CLAUDE.md §5/§10): ogni mutation Supabase porta
  `user_id`; nessun fallback a UUID legacy; nuove colonne additive nullable/
  default su tabelle già con RLS (le policy non cambiano).
- **Validazione**: `node_modules/.bin/tsc --noEmit -p .` + `npm run build` ad
  ogni fase prima del commit/deploy.

---

## FASE 1 — Fix UI rapidi (basso rischio, alto valore) — ✅ FATTO+DEPLOY

> Commit `ef7f0f9`→`c1a2a39` (push `c1a2a39`). #1 dialog dvh · #7 hover-selezione ·
> #6 ricerca icone IT · #2 torte (fetta al centro + no focus-outline, espone
> `onSliceClick` per #14) · #4 icona nel "+" padre · #5 tutte le icone nel
> quick-create + icona per il padre al volo. Piano:
> `docs/superpowers/plans/2026-06-27-fase1-fix-ui.md`.

### #1 — Dialog "modifica fornitore" su telefono: non si scorre / tagliato
Il `Dialog` del form fornitore su viewport basse non scrolla e taglia il
contenuto. Fix: contenuto del dialog con `max-h-[85dvh]` + `overflow-y-auto`
(coerente con gli altri form/dialog). Verificare lo stesso pattern sul form
categoria e sui dialog bulk-edit (stessa classe se mancante). File:
`src/components/vendors/vendor-form.tsx` (e il `DialogContent` che lo ospita in
`vendors/page.tsx`); se la primitive `ui/dialog.tsx` ha già un wrapper scroll,
applicarlo lì in modo uniforme.

### #2 — Grafici a torta: tooltip sopra il totale centrale + "quadratoni" al click
Due bug nel donut (`src/components/charts/category-donut.tsx`, riusato da report
mensile/annuale):
- **Hover illeggibile**: il `Tooltip` recharts segue il cursore e finisce sopra
  la label centrale. Soluzione: **niente tooltip flottante**; al hover la label
  centrale mostra **la fetta puntata** (nome categoria + importo + % ) al posto
  di "Totale". `onMouseEnter`/`onMouseLeave` sulle `Cell` aggiornano uno stato
  `activeIndex`; il centro rende l'attiva o, se nessuna, il totale.
- **Quadratoni al click**: focus outline SVG delle `Sector`/`Cell`. Fix:
  `style={{ outline: "none" }}` sul wrapper + `tabIndex={-1}`; nessun
  `activeShape` di default. Regola CSS di sicurezza in `globals.css`:
  `.recharts-wrapper :focus, .recharts-sector:focus { outline: none }`.
- Mantenere theme-safe (`pickColor`/`CHART_COLORS_THEMED`).
- Questa modifica abilita anche **#14** (apertura dettaglio al click fetta):
  esporre una callback `onSliceClick(categoryId)` opzionale.

### #7 — Elemento selezionato che all'hover torna al colore originale
In selection-mode una riga/cella selezionata, al passaggio del mouse, perde
l'aspetto "selezionato" perché l'hover (`hover:bg-secondary`) sovrascrive lo
sfondo selezionato. Fix globale: quando `selected`, l'hover **approfondisce**
lo stato selezionato invece di resettarlo (es. `selected && "bg-primary/10
hover:bg-primary/15"`, e NON applicare `hover:bg-secondary` se `selected`). File:
`src/components/transactions/transaction-row.tsx`,
`src/components/categories/categories-tree.tsx`, righe fornitori in
`src/app/(main)/vendors/page.tsx` (e ovunque ci sia selezione multipla).

### #6 — Ricerca icone debole ("regali" non trova il regalo)
Oggi `IconPicker` filtra su `key.includes(needle) || label.includes(needle)`
(solo inglese/kebab). Aggiungere in `src/lib/icons.ts` una mappa
`ICON_KEYWORDS: Record<string, string[]>` con **sinonimi italiani** per ogni
icona (es. `gift: ["regalo","regali","dono","compleanno"]`, `car:
["auto","macchina","automobile"]`, `hand-coins:
["stipendio","salario","entrata"]`, `fuel: ["benzina","carburante","gasolio"]`,
`utensils: ["ristorante","cibo","pranzo","cena"]`, ecc.). Il filtro del picker
matcha su key + label + keywords. File: `src/lib/icons.ts` (mappa + helper
`iconMatches(key, needle)`), `src/components/ui/icon-picker.tsx` (usa l'helper).

### #4 + #5 — IconPicker completo ovunque + crea padre & figlia al volo
- **#4**: la creazione di una **nuova categoria padre** (bottone "+") deve avere
  la scelta tra **tutte** le icone (oggi alcuni entry-point passano `compact`).
- **#5**: la creazione **al volo dal form movimenti** (nuova categoria/fornitore)
  deve mostrare **tutte** le icone, non solo le comuni; e deve permettere di
  creare **categoria padre + figlia insieme**, come nel menu categorie normale.
- Approccio: **rimuovere il gating `compact`** dai punti di creazione al volo →
  passano il pannello "Tutte" completo (ricercabile, ora con #6). Nel quick-create
  categoria del `transaction-form.tsx` aggiungere il campo opzionale
  "sotto-categoria di / crea anche figlia" riusando la logica del form categoria
  (parentId). File: `src/components/transactions/transaction-form.tsx`
  (QuickCreateCategoryButton / QuickCreateVendorButton),
  `src/components/ui/icon-picker.tsx` (verificare che `compact` non sia più usato,
  eventualmente deprecarlo). Riuso di `nextAvailableColor` per il colore.

---

## FASE 2 — Pagine & liste (parità + scorciatoie) — ✅ FATTO+DEPLOY

> Commit `47a4811`→`d6fa0b3`. #11 voce nav **Conti** (`/accounts` era già CRUD) ·
> #9 `downloadVendorsTemplate` + bottone · #10 `exportCategories`/`exportVendors`
> + bottoni Esporta · #8 barra ricerca categorie (filtro albero coerente) +
> "Seleziona tutte" · #3 `StatCard` con `href` → le 4 card entrate/uscite
> (mese/anno) linkano a `/reports?tab=month|year` (effetto mount legge `?tab=`).
> Piano: `docs/superpowers/plans/2026-06-27-fase2-pagine.md`.

### #8 — Pagina Categorie: cerca + seleziona tutte (parità con Fornitori)
La pagina Fornitori ha barra **cerca** e **seleziona tutte**; la pagina
Categorie no. Portare gli stessi controlli su `categories/page.tsx`
(ricerca per nome con filtro client; "seleziona tutte" che entra in selection-
mode e seleziona i risultati filtrati). Riusare i componenti/markup dei
fornitori per coerenza visiva. File: `src/app/(main)/categories/page.tsx`
(riferimento: `src/app/(main)/vendors/page.tsx`).

### #9 — Pagina Fornitori: bottone "Scarica template"
La pagina Importa ha già un template; i Fornitori no. Aggiungere bottone
**Scarica template** (CSV/XLSX con le colonne attese dall'import fornitori).
Riusare l'export/generazione esistente (`src/lib/export.ts` / `import.ts`).
File: `src/app/(main)/vendors/page.tsx`.

### #10 — Esporta categorie / fornitori nelle rispettive pagine
Bottone **Esporta** in `categories/page.tsx` e `vendors/page.tsx` che genera un
file (Excel/CSV) con i dati correnti (rispettando l'isolamento per-utente: si
esporta solo lo state caricato). Riuso di `src/lib/export.ts` (aggiungere
`exportCategories(...)` / `exportVendors(...)` se mancano, sullo stile
dell'export movimenti).

### #11 — Pagina Conti visibile a tutti
Oggi i conti si gestiscono solo dal bottone "Gestisci conti". Esiste
`src/app/(main)/accounts/`. Aggiungere la voce **Conti** alla nav
(`src/components/layout/nav-items.ts`) così compare in sidebar (desktop) e nel
drawer (mobile, che monta `NAV_ITEMS`). Verificare che la route `/accounts`
renda la stessa gestione del modale (CRUD conti, saldo iniziale, colore). Se la
gestione vive solo in un dialog, estrarne il contenuto in un componente
condiviso usato sia dal dialog sia dalla pagina.

### #3 — Card dashboard → bottoni che portano al report giusto
Le 4 statistiche (entrate mese, uscite mese, entrate anno, uscite anno) devono
diventare **bottoni evidenti** (cursor-pointer, hover, freccia "→"/chevron) che
navigano al report pertinente. Estendere `StatCard` con prop opzionale `href`
(o `onClick`): se presente, la card si wrappa in `Link` e mostra l'affordance.
Target: mese → `/reports` tab **Mensile**; anno → `/reports` tab **Annuale**
(filtro entrate/uscite dove sensato, via query param se i tab leggono lo stato).
File: `src/components/dashboard/stat-card.tsx`, `src/app/(main)/page.tsx`,
e lettura tab/param iniziale in `src/app/(main)/reports/page.tsx`.

---

## FASE 3 — Report su telefono (mobile-only; desktop invariato) — ✅ FATTO+DEPLOY

> Commit `548fee9`→`1bf5967`. Nuovo `MobileCollapsibleCard` (header tappabile +
> chevron su mobile; corpo sempre visibile su desktop). #14 le 4 card "dettaglio"
> (mese/anno × uscite/entrate) si aprono toccando la torta (`onSliceClick` →
> `openDetailCard` + `focusId` che espande la categoria) o l'header; hint mobile
> sotto i donut. #15 "Dettaglio mese per mese" come `MobileCollapsibleCard`
> (chiuso di default su mobile) + griglie `year-months` con `gap`/testo ridotti e
> label troncata (niente overflow). #16 toggle **Trimestri | Annuale** in cima al
> Confronto (`compareMode`), una sezione alla volta.
> Piano: `docs/superpowers/plans/2026-06-27-fase3-report-mobile.md`.

Tutte e tre con breakpoint mobile (`<md`), lasciando il desktop com'è.

### #14 — Dettaglio uscite/entrate si apre solo cliccando la torta
Nei tab Mensile/Annuale i due donut ("Uscite/Entrate per categoria") sono seguiti
da card "— dettaglio" sempre visibili. Su **mobile**: nascondere le card dettaglio
e mostrarne **una alla volta** al **click su una fetta** del donut corrispondente
(toggle: ri-click chiude). Si appoggia a `onSliceClick` di #2. Desktop: dettaglio
resta come ora. File: `src/app/(main)/reports/page.tsx`,
`src/components/charts/category-donut.tsx`,
`src/components/reports/category-breakdown.tsx`.

### #15 — "Dettaglio mese per mese" come menu a tendina
Il card `YearMonthsExpandable` (tab Annuale) è sempre aperto e su mobile alcune
scritte escono dallo schermo. Su mobile: avvolgere in un **collapsible**
(header cliccabile, chiuso di default) e rivedere il layout interno per evitare
overflow (troncamento/`min-w-0`/wrap). File: `src/components/reports/year-months.tsx`,
`src/app/(main)/reports/page.tsx`.

### #16 — Confronto: toggle trimestri | annuale (non entrambi insieme)
Nel tab Confronto, su mobile (e ok anche desktop), aggiungere in alto un toggle
**Trimestri | Annuale** che mostra **una modalità alla volta** invece di
impilare entrambe. Stato locale (eventualmente in `UIStateContext.ReportsState`
per persistere tra navigazioni). File: `src/app/(main)/reports/page.tsx`,
`src/components/reports/compare-views.tsx`, `src/lib/ui-state-context.tsx`.

---

## FASE 4 — Impostazioni: valuta + traduzione IT/EN (#12) — GRANDE

> **STATO**: 4a ✅ + 4b infrastruttura ✅ + **traduzione COMPLETATA ✅**.
> - **4a valuta ✅** (`a1f83dc`): `lib/i18n/{config,runtime,locale-context}`,
>   `LocaleProvider` montato in `(main)/layout` (dentro lo Store → niente reload
>   dati; remount via `key` per la reattività), `formatMoney`/`formatDate` leggono
>   valuta+locale dal runtime, selettore **Valuta** in Impostazioni (€/$/£/CHF/¥/
>   CA$/A$), label `(EUR)` dei form rese dinamiche.
> - **4b infrastruttura ✅** (`48b2460`): `lib/i18n/dictionaries.ts` (IT/EN, `t()`
>   con fallback EN→IT→chiave + interpolazione), `useT()`, selettore **Lingua**
>   in Impostazioni. Tradotti: **nav** (chiavi in `nav-items` + sidebar/topbar/
>   drawer), **chrome** (tagline, stato sync, logout), **pagina Impostazioni**.
> - **4b traduzione schermate — COMPLETATA ✅** (tutte le superfici in-app):
>   - ✅ Dashboard (+ `monthName` locale-aware), Categorie, Fornitori, Budget (+ righe),
>     Conti, Importa (3 modali), Scansiona (tutti gli stage). + fix StatCard/cashflow.
>   - ✅ **Movimenti** (lista: filtri, bulk, duplicati), **Report** (mensile/annuale/
>     confronto/budget + drill-down mese + tutti i sotto-componenti charts/reports),
>     **form movimenti** (transaction-form + quick-create cat/fornitore),
>     **riga movimento** (transaction-row).
>   - ✅ Dialog/chrome residui: bulk-edit movimenti, bulk-edit entità (cat/forn),
>     **form fornitore**, **form categoria** (+ quick-create padre), albero categorie,
>     selettore conto (currency-safe), **tema** (light/dark), icon-picker, dialog/toast,
>     e tutti gli `aria-label`/`title` (incl. tooltip). Toast schema-fix normalizzati.
>   - **Currency leak risolti**: `account-switcher` e `duplicates.describeTransaction`
>     ora usano `formatMoney` (niente più `€` hardcoded / `toLocaleString("it-IT")`).
>   - In EN ogni chiave mancante fa **fallback IT** (graceful). Default IT 100% invariato.
>   - **Volutamente non tradotti**: sito pubblico/marketing (`(public)`, landing, PWA
>     install) che resta IT by design, e la tassonomia icone (`lib/icons.ts`, label
>     accoppiate alla ricerca).

i18n **in-casa leggero** (no next-intl/routing). Sub-divisa in due step
validati separatamente.

### 4a — Valuta (prima)
- Nuovo modulo `src/lib/i18n/locale.ts`: stato modulo `{ locale, currency }`
  (default `it-IT` / `EUR`) con getter/setter; `formatMoney`/`formatDate`
  (`src/lib/utils.ts`) leggono da qui invece dei letterali → **i call-site non
  cambiano**.
- `LocaleProvider` (`src/lib/i18n/locale-context.tsx`) sullo stile di
  `theme-context.tsx`: persiste su `localStorage` (chiave `familyvault.locale`),
  aggiorna il modulo e forza re-render. Montato in `layout.tsx`.
- Impostazioni: selettore **Valuta** (EUR/USD/GBP/CHF/…); applica subito.
- `MONTHS_IT` → derivare i nomi mese dal locale (`Intl`) per non restare hard-IT.

### 4b — Traduzione IT/EN
- Dizionari `src/lib/i18n/it.ts` + `src/lib/i18n/en.ts` (chiavi annidate per
  area: nav, dashboard, transactions, categories, vendors, budget, reports,
  settings, common…). Hook `useT()` → `t("area.chiave")` con fallback IT.
- Selettore **Lingua** (Italiano/English) in Impostazioni; persiste; default IT.
- Estrazione stringhe **schermata per schermata** (commit incrementali per area)
  per tenere i diff revisionabili: nav/layout → settings → dashboard →
  transactions/form → categories/vendors → budget → reports → public/legali.
- `lang` su `<html>` aggiornato dal provider.
- Nota costo: è la fase più lunga (centinaia di stringhe). Procedere per aree,
  ognuna `tsc`+build, così se serve si può rilasciare a tappe.

---

## FASE 5 — Movimenti pianificati/ricorrenti + previsto (#13) — GRANDE

> **STATO: COMPLETATA ✅** (commit `bfacb4b` → `48da0a7`). Suddivisa in:
> - **schema** (`bfacb4b`): migrazione `supabase_planned.sql` applicata LIVE
>   (colonne `planned`/`series_id` + indice `idx_tx_user_planned_date`), tipi,
>   mapper, helper `isPending`/`isRealized`/`todayISO` in `analytics/pending.ts`.
> - **creazione** (`6e231ef`): toggle Pianificato + Ricorrenza (frequenza
>   settimanale/mensile/trimestrale/annuale, fine = N ripetizioni OPPURE entro
>   data, preview occorrenze) nel transaction-form; generazione serie via
>   `src/lib/recurrence.ts` + `store.bulkAddTransactions` (seriesId condiviso).
> - **lista** (`d995bc0`): badge "Pianificato" sui pending (transaction-row),
>   filtro mostra/nascondi pianificati (`plannedFilter` in ui-state), dialog
>   elimina serie ("solo questo" / "tutta la serie — occorrenze future").
> - **previsto** (`6154b40` + `48da0a7`): tutte le funzioni `analytics/*`
>   escludono i pending (figure reali corrette ovunque: dashboard, report,
>   budget, conti); card **"In arrivo"** in dashboard + riga **"Previsto in
>   arrivo"** nel report Mensile. Saldi inline dashboard corretti con `isRealized`.
> - Modifica = singola occorrenza (ricorrenza nascosta in edit); "modifica
>   serie" resta fuori scope v1 (YAGNI), come da design.

### Modello dati
- `Transaction` (`src/lib/types.ts`) += `planned: boolean` (default `false`) +
  `seriesId: string | null` (raggruppa le occorrenze di una ricorrenza).
- **"Reale alla data" senza cron** — helper in `src/lib/analytics.ts`:
  - `isPending(t, todayISO) = t.planned && t.date > todayISO`
  - `isRealized(t, todayISO) = !isPending(t, todayISO)`
  - Quindi un pianificato con data ≤ oggi conta **automaticamente** come reale.
- Migrazione `supabase_planned.sql` (+ `apply_migration` live): aggiunge le due
  colonne (additive, default/nullable), indice
  `transactions(user_id, planned, date)`. Mapper `from/toTxRow`
  (`src/lib/storage/supabase-mappers.ts`) + LocalRepository.

### Creazione (form movimenti)
- Toggle **"Pianificato"** + sezione **Ricorrenza**: frequenza
  (settimanale/mensile/trimestrale/annuale) + **fine** = *N ripetizioni* OPPURE
  *entro data* (→ calcolo io il numero di occorrenze). `intervallo = 1`.
- Alla conferma: genero le occorrenze (`planned: true`, `seriesId` condiviso,
  date incrementate per frequenza) e le inserisco con `bulkAddTransactions`.
  Movimento singolo pianificato = serie da 1 senza ricorrenza.
- Store: estendere `addTransaction` input con `planned?`, `seriesId?`; nuovo
  helper `addPlannedSeries(...)` o generazione lato form + `bulkAddTransactions`.

### Lista movimenti
- Badge **"Pianificato"** sui pending (stile distinto, non confondibile col
  reale). Filtro **mostra/nascondi pianificati** (default: mostra).
- Eliminazione di un movimento con `seriesId`: scelta **"solo questo" / "tutta
  la serie (occorrenze pianificate)"**. Modifica: per ora singola occorrenza
  (le righe sono indipendenti); "modifica serie" fuori scope v1 (YAGNI).
- `src/app/(main)/transactions/page.tsx`,
  `src/components/transactions/transaction-row.tsx`.

### Previsto nei report/dashboard
- **Reale**: tutti i calcoli "attuali" (saldo, speso, donut, budget-actual,
  cashflow, top-vendor) usano `isRealized` → escludono i pending. Audit di
  `src/lib/analytics.ts` per applicare il filtro nei punti giusti.
- **Previsto**: nuova aggregazione dei pending. Superfici:
  - Dashboard: **saldo proiettato** (reale + previsto in arrivo nel periodo) e/o
    card "In arrivo".
  - Reports: serie/colonna **"previsto"** dove sensato (cashflow proiettato,
    budget previsto). Mantenere leggibilità: previsto visivamente distinto
    (tratteggio/opacità) dal reale.
- Tenere il previsto **opt-in visivo** dove aggiunge rumore, per non rompere la
  lettura del reale.

---

## Ordine di esecuzione

Fasi **1 → 2 → 3** (numerose, economiche, subito visibili), poi **4** (valuta →
traduzione) e **5** (pianificati) separate. Ogni fase: branch di lavoro mentale,
`tsc`+build, commit dedicato, deploy. Le due fasi grandi possono essere
ulteriormente spezzate in più commit/deploy (4a/4b; 5: schema+creazione+lista →
previsto).

## Appendice — nomi con "budget" (richiesta utente, solo ispirazione)
Budgetly · BudgetNest · BudgetFlow · BudgetWise · BudgetPal · MioBudget ·
BudgetBox · SmartBudget · BudgetHive · BudgetZen · PocketBudget · BudgetMate.
Cambiare brand = mini-task a sé (manifest/SW/metadata/copy); codename interno
`familyvault` e chiavi dati invariati (come per il rebrand iVault).
