# Scan scontrini v3 — parser affidabile, identità esercente, apprendimento

> Spec approvata implicitamente: l'utente ha delegato il design ("sei tu al
> comando") con questi requisiti: importo/data sbagliati troppo spesso (es.
> 10% IVA letto come 10€), categorie/fornitori quasi mai suggeriti, l'app deve
> capire CHI è l'esercente e CHE COS'È (bar/ristorante/…), e deve IMPARARE
> dalle correzioni (categoria+fornitore+conto) per riconoscere lo stesso tipo
> di scontrino la volta successiva.

## Diagnosi dei bug attuali (verificata sul codice)

1. **10% → 10€**: la riga aliquota IVA («AL 10,00 %») non contiene keyword
   escluse → nel fallback "importo massimo" `10,00` vince sul totale vero se
   il totale è < 10€. Il match `AMOUNT_RE` non guarda il contesto `%`.
2. **Data**: `printedDate` prende la PRIMA data valida nel testo (può essere
   una scadenza/promo), nessuna correzione delle confusioni OCR (O↔0, I/l↔1,
   S↔5, B↔8), `fiscalDate` scandaglia QUALSIASI run ≥10 cifre — inclusa la
   P.IVA → date inventate.
3. **Suggerimenti rari**: dizionario insegne piccolo (~25), il fuzzy match
   vendor fallisce se il nome utente non è substring del nome OCR (es. vendor
   «Spesa Esselunga» vs OCR «ESSELUNGA S.P.A.»), nessun uso dello storico
   transazioni, nessun suggerimento del conto, nessuna memoria.

## Design

### 1. Parser v3 (`src/lib/ocr/parse.ts`, resta PURO)

- **Importi**: scarta i match seguiti da `%` (anche con spazi) e le righe
  aliquota (`%`, `aliq`, `imposta`, `imponibile`) da keyword e fallback.
- **Aritmetica di cassa**: estrae pagato (CONTANTE/CARTA/BANCOMAT/IMPORTO
  PAGATO) e RESTO → `paidTotal = pagato − resto`. Con keyword prio ≥3 vince la
  keyword; keyword debole (≤2) divergente o assente → vince l'aritmetica
  (la cassa non mente). Fallback max solo dopo.
- **Data**: candidati con normalizzazione confusioni OCR nelle posizioni
  cifra; priorità alla data con ORARIO sulla stessa riga; scarta future >1g;
  tra i plausibili la più recente. `fiscalDate` ultimo fallback, mai da righe
  P.IVA/C.F./TEL.
- **P.IVA**: estrazione con label o run di 11 cifre + **checksum ufficiale**
  (mai fingerprint da cifre OCR sbagliate). Nuovo campo `piva` in
  `ParsedReceipt`.

### 2. Identità + tipo esercente (`suggest.ts`)

- Dizionario insegne esteso (~80 catene italiane) con `kind` merceologico;
  keyword tipo-esercente ampliate (tabacchi, edicola, parrucchiere, ottica,
  veterinario, hotel, cinema, palestra, officina, fast food, parcheggio…).
- Il `kind` riconosciuto è mostrato come badge («Bar», «Supermercato»…) →
  l'app "capisce che cos'è" anche quando non suggerisce nulla.

### 3. Apprendimento (`scan_memory`, entità sincronizzata)

- **Fingerprint** dell'esercente: `piva:<11 cifre validate>` (stabile, stampato
  su OGNI scontrino fiscale italiano) + fallback `name:<nome normalizzato>`.
- Nuova entità `ScanMemory { id, fingerprint, vendorId?, categoryId?,
  accountId?, updatedAt }` nel Repository (local + supabase + sync + realtime
  + LWW come le altre 8). Tabella `public.scan_memory` con RLS strict,
  `unique(user_id, fingerprint)`, FK `ON DELETE SET NULL`, trigger
  `fv_lww_guard`, publication realtime. SQL versionato
  `supabase_scan_memory.sql` (v9) + apply live.
- **Scrittura**: al salvataggio dello scan si upserta la scelta finale del
  form (vendor+categoria+conto) per ogni fingerprint disponibile. Conferma o
  correzione: idem (self-healing — una nuova correzione sovrascrive).
- **Lettura**: primo gradino della catena suggerimenti.

### 4. Catena dei suggerimenti (in ordine)

1. **Memoria** (fingerprint → vendor+categoria+conto) — badge «riconosciuto
   dalle tue correzioni».
2. **Storico transazioni** (history mining): vendor risolto → categoria e
   conto DOMINANTI tra i movimenti reali di quel vendor (≥2 occorrenze).
   Impara gratis da tutto ciò che l'utente ha già inserito a mano.
3. **Regole** (dizionario insegne + tipo esercente → categoria di spesa
   dell'utente, sottocategorie in priorità — logica esistente, estesa).

Il conto suggerito precompila il form (`defaultAccountId`), sempre
modificabile. Vendor «Sconosciuto» non viene mai memorizzato come vendor.

### 5. Fuori scope (dichiarato)

- LLM cloud per l'estrazione: scartato (app offline-first, costo per scan,
  privacy). La memoria + storico convergono a precisione ~totale sugli
  esercenti ricorrenti, che sono la stragrande maggioranza degli scontrini.
- Layout-aware parsing (bounding box Vision): upgrade futuro se i casi reali
  lo richiedono; il plugin nativo non si tocca in questa fase.

## Verifica

- `scripts/test-ocr-parse.ts` (fixture pure, Node strip-types): caso 10% IVA
  con totale < 10€, contante−resto, data garbled `29/O6/25`, data promo
  futura ignorata, P.IVA checksum ok/ko, catena memoria>storico>regole.
- tsc + lint + build + build:native; E2E simulatore con foto scontrino
  (`simctl addmedia`); merge → deploy → smoke prod.
- Privacy: nuova sezione «apprendimento dalle correzioni di scansione»
  (fingerprint/P.IVA esercente salvati per-utente) nei testi legali.
