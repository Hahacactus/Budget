-- =============================================================================
-- supabase_e2ee_group_account_keys.sql — come la chiave di un conto raggiunge
-- gli altri membri del gruppo
-- =============================================================================
-- IL BUCO CHE CHIUDE. Ogni conto ha la sua chiave dalla nascita, ma incartata
-- SOLO con la chiave personale del proprietario. Un co-membro non vedeva dati
-- cifrati: non aveva proprio modo di aprirli, e l'app mostrava NaN al posto
-- degli importi. Le tabelle `group_keys` e `group_labels` esistevano gia', ma
-- mancava il pezzo che trasporta le chiavi dei CONTI.
--
-- LA SCELTA (9 agosto 2026): la chiave del conto viaggia incartata con la
-- CHIAVE DI GRUPPO, non una volta per ogni membro.
--
-- CLAUDE.md diceva "incartata per ogni membro". Cambiato di proposito, e la
-- ragione e' operativa: con l'incarto per-membro, far entrare qualcuno in un
-- gruppo richiede che OGNI proprietario torni online per incartargli le
-- proprie chiavi — se uno non apre l'app, il nuovo membro vede meta' dei dati
-- e nessuno capisce perche'. Passando dalla chiave di gruppo, aggiungere un
-- membro e' UN solo incarto (la chiave di gruppo con la sua pubblica), che
-- puo' fare chiunque sia gia' dentro, e da quel momento vede tutto cio' che e'
-- condiviso.
--
-- L'accesso che ne risulta e' identico: le condivisioni sono per gruppo, e
-- tutti i membri vedono tutti i conti condivisi in quel gruppo. Non si sta
-- allargando niente, si sta solo scegliendo un trasporto che non dipende da
-- chi e' online.
--
-- ⚠️ La revoca resta NON retroattiva: chi ha gia' aperto una chiave la
-- conserva. E' inevitabile con la E2EE ed e' scritto nei Termini.
--
-- Additivo e idempotente.
-- =============================================================================

create table if not exists public.group_account_keys (
  group_id      uuid not null references public.groups(id) on delete cascade,
  owner_user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- Conto o portafoglio: due tabelle diverse, quindi nessuna FK e un `kind`
  -- che dice dove guardare. Gli uuid non collidono, la chiave primaria regge.
  entity_id     uuid not null,
  kind          text not null check (kind in ('account', 'portfolio')),
  -- La chiave del conto (base64 grezzo) cifrata con la chiave di GRUPPO:
  -- involucro `fvenc1:` come qualunque altro contenuto.
  key_enc       text not null check (length(key_enc) <= 2048),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (group_id, entity_id)
);

alter table public.group_account_keys enable row level security;

drop policy if exists "gak select member" on public.group_account_keys;
drop policy if exists "gak insert own" on public.group_account_keys;
drop policy if exists "gak update own" on public.group_account_keys;
drop policy if exists "gak delete own" on public.group_account_keys;

-- SELECT: tutti i membri del gruppo. E' il senso della tabella — e senza la
-- chiave di gruppo restano comunque byte inutili.
create policy "gak select member" on public.group_account_keys for select to authenticated
  using (public.fv_is_group_member(group_id, auth.uid()));

-- INSERT/UPDATE/DELETE: solo il proprietario del conto, e solo dentro un
-- gruppo di cui fa parte. Nessuno puo' depositare chiavi per conto d'altri.
create policy "gak insert own" on public.group_account_keys for insert to authenticated
  with check (
    owner_user_id = auth.uid()
    and public.fv_is_group_member(group_id, auth.uid())
  );
create policy "gak update own" on public.group_account_keys for update to authenticated
  using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
create policy "gak delete own" on public.group_account_keys for delete to authenticated
  using (owner_user_id = auth.uid());

create index if not exists group_account_keys_owner_idx
  on public.group_account_keys (owner_user_id);

drop trigger if exists fv_lww_guard_group_account_keys on public.group_account_keys;
create trigger fv_lww_guard_group_account_keys
  before insert or update on public.group_account_keys
  for each row execute function public.fv_lww_guard();

-- Fuori da realtime come `group_keys` e `user_keys`: trasporta materiale
-- crittografico, e trasmetterlo in broadcast a ogni modifica e' esposizione
-- gratuita. Si rilegge all'apertura del gruppo.
