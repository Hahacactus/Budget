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

-- ---------------------------------------------------------------------------
-- L'aggiunta di un movimento in un conto condiviso viaggia CIFRATA (10 ago 2026)
-- ---------------------------------------------------------------------------
-- `fv_group_add_transaction` prendeva l'importo come `numeric`: un membro con
-- permesso di modifica mandava al server la cifra in chiaro, insieme alla nota.
-- Con la cifratura accesa era l'unica strada rimasta per cui un dato personale
-- arrivasse leggibile sul server — e la riga risultante sarebbe stata anche
-- l'unica in chiaro in mezzo a righe cifrate.
-- Ora l'importo arriva gia' cifrato con la chiave del CONTO, che il membro ha
-- ricevuto via `group_account_keys`; il parametro e' quindi testo. La funzione
-- resta responsabile della sola cosa che le compete: i permessi.
drop function if exists public.fv_group_add_transaction(uuid, uuid, text, numeric, date, uuid, uuid, text);

create or replace function public.fv_group_add_transaction(
  p_group_id uuid, p_account_id uuid, p_kind text, p_amount text, p_date date,
  p_category_id uuid default null, p_vendor_id uuid default null, p_notes text default null
) returns uuid
language plpgsql security definer set search_path to 'public'
as $function$
declare owner uuid; new_id uuid := gen_random_uuid();
begin
  select user_id into owner from public.accounts where id = p_account_id;
  if owner is null then raise exception 'account not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, p_account_id) then
    raise exception 'no edit permission'; end if;
  if not public.fv_category_allowed(p_group_id, owner, p_account_id, p_category_id) then
    raise exception 'category not allowed'; end if;
  if p_vendor_id is not null and not exists (
    select 1 from public.vendors v where v.id = p_vendor_id and v.user_id = owner
  ) then raise exception 'vendor not allowed'; end if;
  -- vendor resta NULL e NON si copia piu' da vendors.name: quel nome e' cifrato
  -- con la chiave PERSONALE del proprietario, mentre la riga dev'essere apribile
  -- con quella del CONTO. Copiarlo darebbe una riga che il proprietario legge e
  -- i co-membri no.
  insert into public.transactions
    (id, user_id, account_id, kind, amount, date, category_id, vendor_id, vendor, notes, updated_at)
  values
    (new_id, owner, p_account_id, p_kind, p_amount, p_date, p_category_id, p_vendor_id,
     null, p_notes, now());
  return new_id;
end $function$;
