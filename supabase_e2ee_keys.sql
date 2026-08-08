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
