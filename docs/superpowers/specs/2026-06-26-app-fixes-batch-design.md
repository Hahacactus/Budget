# Batch correzioni app — giugno 2026

> Data: 2026-06-26 · Progetto: Budget_Famiglia / iVault
> Stato: decisioni APPROVATE dall'utente (3 domande chiave risposte). Piano di
> riferimento per implementazione in fasi validate. NON toccare il flusso uscite
> esistente se non richiesto.

## Decisioni chiave (confermate)
1. **Icone**: set curato di icone **Lucide** (già nell'app, vettoriali, theme-safe),
   raggruppate per tema; rese in una **tessera col colore** dell'entità; freccia
   su/giù entrata-uscita **solo sulle categorie** (i fornitori non hanno un tipo).
2. **Movimenti su telefono**: lista movimenti **visibile di default**; in alto
   barra ricerca + bottone **"Filtri"** che apre un pannello a scomparsa; filtri
   attivi come **chip rimovibili** sotto la ricerca. Desktop invariato.
3. **Modifica in blocco** categorie/fornitori: colore, icona; per le **categorie**
   anche cambia **tipo** (entrata/uscita) e **sposta sotto un padre**.

## Gli 8 item, approccio e file

### 1. ESC esce dalla selezione
`keydown(Escape)` → svuota selezione + esce da selection mode. Pagine:
`transactions/page.tsx`, `categories/page.tsx`, `vendors/page.tsx`. (Nessuna di
esse ha oggi un handler tastiera.)

### 2. Modifica in blocco categorie/fornitori (oggi solo "Elimina")
Nuovo dialog bulk-edit:
- **Categorie**: colore, icona, tipo (entrata/uscita), sposta sotto padre.
- **Fornitori**: colore, icona.
Store: loop sequenziale `updateCategory/updateVendor` (N piccolo: poche decine →
no nuove repo method/migration). Bottone "Modifica" accanto a "Elimina" nella
barra selezione di `categories/page.tsx` e `vendors/page.tsx`.

### 3. Top fornitori (report) — solo uscite → anche entrate
`TopVendorsExpandable` ha `t.kind === "expense"` hard-coded (drill-down) e
`getVendorBreakdownByPeriod` è chiamato con `"expense"`. Aggiungo un toggle
**Uscite | Entrate** sulle card "Top fornitori" (mensile + annuale), parametrizzo
kind. Stato in `ReportsState` (`topVendorsKind`).

### 4. Colore categoria "intelligente" come i fornitori
`CategoryForm` già usa `nextAvailableColor`. Il buco è la **creazione inline dal
form movimenti** (`transaction-form.tsx`) e/o altri entry-point che non lo usano.
Allineo tutti i path di creazione categoria a `nextAvailableColor`.

### 5. Pagina Impostazioni (`/settings`)
Nuova route protetta + voce nav. Sezioni: **Account** (email, logout), **Aspetto**
(tema light/dark/auto), **Dati** (export Excel, ricarica dati, azzera dati con
conferma), **Conti** (link a gestione conti), **App** (installa PWA, versione/SW),
**Info & Legale** (link privacy/cookie/termini, "progetto personale").

### 6. Sistema icone categorie/fornitori
- **DB**: `vendors.icon text null` (migrazione, + mapper `from/toVendorRow`).
  Verificare che `categories.icon` sia già persistito (tipo lo prevede); se il
  mapper non lo gestisce, aggiungerlo. Regole multi-tenant invariate (colonna di
  sola visualizzazione su tabelle già con RLS).
- **Registry** `src/lib/icons.ts`: mappa `key → LucideIcon`, ~60 icone raggruppate
  per tema (casa, cibo, trasporti, soldi, salute, svago, lavoro, bollette…).
- **IconPicker**: griglia con le icone comuni visibili + "Tutte" (popover
  ricercabile). Usato in `category-form.tsx` e `vendor-form.tsx`.
- **EntityIcon**: rende l'icona in una **tessera** col colore dell'entità
  (sfondo color soft + icona nel colore, contrasto garantito light/dark), con
  **badge freccia** su/giù in alto a sinistra **solo per le categorie**. Fallback:
  se `icon` mancante, primo carattere o pallino colore (retrocompat).
- **Rendering**: sostituisco i pallini colore con `EntityIcon` nelle superfici
  primarie (liste categorie/fornitori, righe movimenti, form). Coloring via
  `pickColor` (no `currentColor`).

### 7. Menu mobile: hamburger + drawer (sostituisce la barra in basso)
La `BottomNav` mostra solo i primi 5 di 8 item → Categorie/Fornitori/Importa
irraggiungibili. Sostituisco con:
- **Hamburger** in alto a sinistra nella `Topbar`.
- **Drawer** sinistro (Sheet) con TUTTE le voci nav + account switcher + tema +
  logout. Apertura via **swipe da bordo sinistro verso destra**; chiusura al tocco
  di una voce, sul backdrop, o swipe verso sinistra.
- Rimuovo `BottomNav` dal layout; aggiusto il padding inferiore (`pb-24` → `pb-10`).

### 8. Movimenti su telefono — redesign filtri
Mobile (`<md`): in cima barra **ricerca** + bottone **Filtri** (badge col numero
di filtri attivi) → apre un **pannello/sheet** con tutti i filtri (tipo, categoria
padre/figlia, fornitore, anno, mese, stato). I filtri attivi appaiono come **chip
rimovibili** sotto la ricerca. La **lista movimenti è sempre visibile**. Desktop
(`md+`) mantiene la filter-bar attuale. Riuso la logica filtro esistente
(`useMemo filtered`), cambia solo la presentazione mobile.

## Piano in fasi (validate, commit per fase) — STATO
- **A — Quick wins** (#1 ESC, #3 top-fornitori toggle, #4 colore reattivo) — ✅ FATTO+DEPLOY (`83a3370`)
- **B — Menu mobile drawer** (#7) — ✅ FATTO+DEPLOY (`a4d0e8d`)
- **E — Impostazioni** (#5) — ✅ FATTO+DEPLOY (`87ebac7`)
- **C — Sistema icone** (#6) — ✅ FATTO+DEPLOY (`4a32676`). Migrazione `vendors.icon`
  applicata live (`add_vendor_icon`) + `supabase_icons.sql`. registry/EntityIcon/
  IconPicker + wiring form e liste.
- **D — Bulk-edit** categorie/fornitori (#2) — ✅ FATTO+DEPLOY (`13a8b8d`).
  EntityBulkEditDialog (colore, icona; categorie anche tipo + sposta-padre).
- **F — Movimenti mobile** (#8) — ✅ FATTO+DEPLOY (`1403e0e`). Barra ricerca sempre
  visibile + bottone Filtri (pannello) + chip filtri attivi; desktop invariato.

## Correzioni post-batch (richieste utente, `7bc5b8d`)
- EntityIcon senza icona → look storico (freccia/negozio, non l'iniziale); freccia
  in badge solo con icona custom.
- IconPicker da popover → pannello inline (scroll col mouse OK, niente reposition);
  `compact` per i form al volo.
- Matita di riga con ≥2 selezionati → modifica IN BLOCCO (categorie/fornitori/movimenti).
- Selettore icona (compact) anche nella creazione al volo dal form movimenti.

## TUTTI E 8 GLI ITEM COMPLETATI + correzioni. Batch concluso.

## Validazione
Per fase: `node_modules/.bin/tsc --noEmit -p .` + `npm run build`; review
no-regression; commit per fase; deploy a blocchi su Vercel. Worker dedicati per i
chunk isolati (registry icone, settings, movimenti mobile), validati prima di
unificare.
