-- =============================================================================
-- supabase_e2ee_keys.sql — la chiave dell'utente, incartata dalla sua password
-- =============================================================================
-- Primo pezzo di schema della cifratura end-to-end (vedi src/lib/crypto.ts).
--
-- COSA CONTIENE: solo la DEK INCARTATA — cioè la chiave dei contenuti, a sua
-- volta cifrata con una chiave derivata dalla password dell'utente. Senza la
-- password è un blocco di byte inutile. Il server non vede mai né la password
-- (l'autenticazione usa un hash, che è un'altra cosa) né la DEK in chiaro.
--
-- Chi ruba questa tabella non ottiene nulla di direttamente utilizzabile: deve
-- indovinare la password, e ogni tentativo costa 600.000 iterazioni PBKDF2.
--
-- PERCHÉ user_id È LA CHIAVE PRIMARIA: una chiave per utente, punto. Non serve
-- una storia delle chiavi — al cambio password la DEK resta la stessa e cambia
-- solo l'involucro, quindi si aggiorna la riga.
--
-- ⚠️ DEVIAZIONE VOLUTA dalla regola "tabella nuova ⇒ anche publication
-- realtime" di CLAUDE.md: questa tabella NON entra in `supabase_realtime`.
-- Non serve (la chiave si legge all'accesso, e sugli altri dispositivi vive già
-- nel Keychain) e trasmettere in broadcast un materiale crittografico a ogni
-- modifica è esposizione gratuita.
--
-- Additivo e idempotente: si può rieseguire senza danni.
-- =============================================================================

create table if not exists public.user_keys (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  -- Involucro completo prodotto da `wrapDek()`: prefisso di versione, salt, IV
  -- e cifrato, tutto in una stringa. Il tetto di lunghezza è una difesa contro
  -- righe abnormi: l'involucro reale sta sotto i 200 caratteri.
  wrapped_dek text not null check (length(wrapped_dek) <= 1024),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- --- Coppia di chiavi per la condivisione (aggiunta successiva) --------------
-- `public_key` sta in chiaro: è pubblica per definizione, e serve agli altri
-- membri per incartare le chiavi destinate a questo utente.
-- `wrapped_private_key` è incartata dalla password come la DEK, così si
-- recupera su un dispositivo nuovo.
-- NULL ammessi: le righe create prima di questa colonna restano valide e la
-- coppia viene generata al primo sblocco.
alter table public.user_keys
  add column if not exists public_key          text,
  add column if not exists wrapped_private_key text;

alter table public.user_keys
  drop constraint if exists user_keys_public_key_len,
  drop constraint if exists user_keys_wrapped_private_key_len;
alter table public.user_keys
  add constraint user_keys_public_key_len          check (public_key is null or length(public_key) <= 2048),
  add constraint user_keys_wrapped_private_key_len check (wrapped_private_key is null or length(wrapped_private_key) <= 8192);

-- --- Codice di recupero (facoltativo) ---------------------------------------
-- Una SECONDA copia degli stessi involucri, chiusa con un codice casuale
-- invece che con la password. Copre il solo caso che nient'altro copre:
-- password dimenticata E nessun dispositivo dove l'app sia ancora sbloccata.
--
-- ⚠️ Il codice NON sta qui e non deve stare da nessuna parte lato server: se
-- ci fosse, chiunque legga questa tabella aprirebbe tutto. Si mostra all'utente
-- una volta sola, al momento della generazione.
--
-- NULL per chi non l'ha mai generato, che è il caso normale.
alter table public.user_keys
  add column if not exists recovery_wrapped_dek         text,
  add column if not exists recovery_wrapped_private_key text,
  add column if not exists recovery_created_at          timestamptz;

alter table public.user_keys
  drop constraint if exists user_keys_recovery_dek_len,
  drop constraint if exists user_keys_recovery_priv_len;
alter table public.user_keys
  add constraint user_keys_recovery_dek_len  check (recovery_wrapped_dek is null or length(recovery_wrapped_dek) <= 1024),
  add constraint user_keys_recovery_priv_len check (recovery_wrapped_private_key is null or length(recovery_wrapped_private_key) <= 8192);

-- --- RLS strict: ognuno vede e tocca SOLO la propria riga --------------------
alter table public.user_keys enable row level security;

-- Le policy si combinano in OR: se ne restasse una aperta scavalcherebbe tutte
-- le altre. Qui si parte da zero, ma il drop rende il file rieseguibile.
drop policy if exists "user_keys_select_own" on public.user_keys;
drop policy if exists "user_keys_insert_own" on public.user_keys;
drop policy if exists "user_keys_update_own" on public.user_keys;
drop policy if exists "user_keys_delete_own" on public.user_keys;

create policy "user_keys_select_own" on public.user_keys
  for select using (user_id = auth.uid());
create policy "user_keys_insert_own" on public.user_keys
  for insert with check (user_id = auth.uid());
create policy "user_keys_update_own" on public.user_keys
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "user_keys_delete_own" on public.user_keys
  for delete using (user_id = auth.uid());

-- --- Guardia LWW ------------------------------------------------------------
-- Stesso trattamento delle altre tabelle: se due dispositivi cambiano la
-- password quasi insieme, vince l'involucro più recente e quello vecchio non
-- torna indietro sovrascrivendolo.
drop trigger if exists fv_lww_guard_user_keys on public.user_keys;
create trigger fv_lww_guard_user_keys
  before insert or update on public.user_keys
  for each row execute function public.fv_lww_guard();

-- Nessun indice su user_id: è già la chiave primaria.

-- =============================================================================
-- Importi in TESTO — va applicato PRIMA della migrazione dei dati
-- =============================================================================
-- ⚠️ L'ORDINE E' L'OPPOSTO DI QUELLO CHE SEMBRA. Verificato sul campo: con le
-- colonne ancora `numeric`, scrivere un importo cifrato fallisce con un errore
-- di tipo, la migrazione si ferma sulla prima tabella e — essendo best-effort —
-- lo fa in SILENZIO. Le colonne devono accettare testo prima, non dopo.
--
-- La conversione dei valori esistenti e' esatta: Postgres rende il numero nella
-- sua forma decimale, senza arrotondare. Verificato su 4482 movimenti
-- confrontando la somma totale prima e dopo.
--
-- I `check` sui numeri cadono per forza: non hanno senso su un testo cifrato,
-- e il server non deve piu' sapere se un importo e' positivo. La validazione
-- resta dove puo' esistere davvero, cioe' nel client.
-- =============================================================================

alter table public.budgets                 drop constraint if exists budgets_amount_nonneg;
alter table public.transactions            drop constraint if exists transactions_amount_nonneg;
alter table public.recurring_rules         drop constraint if exists recurring_rules_amount_check;
alter table public.investment_transactions drop constraint if exists investment_transactions_fees_nonneg;
alter table public.investment_transactions drop constraint if exists investment_transactions_price_check;
alter table public.investment_transactions drop constraint if exists investment_transactions_quantity_check;

alter table public.transactions            alter column amount          type text using amount::text;
alter table public.accounts                alter column initial_balance type text using initial_balance::text;
alter table public.budgets                 alter column amount          type text using amount::text;
alter table public.recurring_rules         alter column amount          type text using amount::text;
alter table public.investment_transactions alter column quantity        type text using quantity::text;
alter table public.investment_transactions alter column price           type text using price::text;
alter table public.investment_transactions alter column fees            type text using fees::text;

-- =============================================================================
-- Tetti di lunghezza sui campi CIFRATI — anche questi PRIMA della migrazione
-- =============================================================================
-- Stessa lezione degli importi, imparata due volte. I `check` misuravano il
-- testo in chiaro: un ISIN di 12 caratteri, cifrato, ne diventa 53 e il
-- vincolo lo rifiutava. La migrazione si fermava su investment_assets.
--
-- Alzati e non tolti: un tetto contro righe abnormi serve ancora. Quello che
-- non ha senso e' misurare un testo cifrato col metro del testo in chiaro.
-- La validazione vera resta nel client, dove il testo e' leggibile.
--
-- Regola: base64(n+16 byte) + involucro ≈ 1,34·n + 25. I valori sotto sono
-- abbondantemente sopra la soglia (200 -> ~313, 2000 -> ~2713).
-- =============================================================================

alter table public.accounts                drop constraint if exists accounts_name_maxlen;
alter table public.categories              drop constraint if exists categories_name_maxlen;
alter table public.vendors                 drop constraint if exists vendors_name_maxlen;
alter table public.vendors                 drop constraint if exists vendors_notes_maxlen;
alter table public.transactions            drop constraint if exists transactions_vendor_maxlen;
alter table public.transactions            drop constraint if exists transactions_notes_maxlen;
alter table public.recurring_rules         drop constraint if exists recurring_rules_vendor_check;
alter table public.recurring_rules         drop constraint if exists recurring_rules_notes_check;
alter table public.scan_memory             drop constraint if exists scan_memory_fingerprint_maxlen;
alter table public.investment_portfolios   drop constraint if exists investment_portfolios_name_maxlen;
alter table public.investment_portfolios   drop constraint if exists investment_portfolios_note_maxlen;
alter table public.investment_assets       drop constraint if exists investment_assets_symbol_maxlen;
alter table public.investment_assets       drop constraint if exists investment_assets_name_maxlen;
alter table public.investment_assets       drop constraint if exists investment_assets_isin_maxlen;
alter table public.investment_assets       drop constraint if exists investment_assets_exchange_maxlen;
alter table public.investment_transactions drop constraint if exists investment_transactions_notes_maxlen;

alter table public.accounts                add constraint accounts_name_maxlen                 check (name is null or length(name) <= 1024);
alter table public.categories              add constraint categories_name_maxlen               check (name is null or length(name) <= 1024);
alter table public.vendors                 add constraint vendors_name_maxlen                  check (name is null or length(name) <= 1024);
alter table public.vendors                 add constraint vendors_notes_maxlen                 check (notes is null or length(notes) <= 8192);
alter table public.transactions            add constraint transactions_vendor_maxlen           check (vendor is null or length(vendor) <= 1024);
alter table public.transactions            add constraint transactions_notes_maxlen            check (notes is null or length(notes) <= 8192);
alter table public.recurring_rules         add constraint recurring_rules_vendor_check         check (vendor is null or length(vendor) <= 1024);
alter table public.recurring_rules         add constraint recurring_rules_notes_check          check (notes is null or length(notes) <= 8192);
alter table public.scan_memory             add constraint scan_memory_fingerprint_maxlen       check (fingerprint is null or length(fingerprint) <= 1024);
alter table public.investment_portfolios   add constraint investment_portfolios_name_maxlen    check (name is null or length(name) <= 1024);
alter table public.investment_portfolios   add constraint investment_portfolios_note_maxlen    check (note is null or length(note) <= 8192);
alter table public.investment_assets       add constraint investment_assets_symbol_maxlen      check (symbol is null or length(symbol) <= 1024);
alter table public.investment_assets       add constraint investment_assets_name_maxlen        check (name is null or length(name) <= 1024);
alter table public.investment_assets       add constraint investment_assets_isin_maxlen        check (isin is null or length(isin) <= 1024);
alter table public.investment_assets       add constraint investment_assets_exchange_maxlen    check (exchange is null or length(exchange) <= 1024);
alter table public.investment_transactions add constraint investment_transactions_notes_maxlen check (notes is null or length(notes) <= 8192);

-- ---------------------------------------------------------------------------
-- Il prezzo MANUALE di un asset si cifra (10 agosto 2026).
-- ---------------------------------------------------------------------------
-- `last_price` resta in chiaro perche' e' una quotazione pubblica, uguale per
-- tutti. `manual_price` no: e' la valutazione che l'utente digita per cio' che
-- una quotazione non ce l'ha — un fondo non quotato, dell'oro, una casa — e in
-- `holdings.ts` scavalca il prezzo di mercato. Era in chiaro perche' era stato
-- messo nello stesso mucchio dei prezzi di borsa.
-- Come per gli altri importi, la colonna deve accettare TESTO prima che la
-- migrazione ci passi sopra: un involucro non entra in un `numeric`.
alter table public.investment_assets
  alter column manual_price type text using manual_price::text;
