-- ============================================================================
-- FamilyVault — schema v4: isolamento multi-utente (user_id + RLS per utente)
-- ============================================================================
-- Da eseguire UNA SOLA VOLTA nella SQL Editor di Supabase, dopo aver fatto il
-- deploy del codice v4. Lo script è IDEMPOTENTE: rilanciarlo non rompe nulla.
--
-- Cosa fa:
--  1. Aggiunge la colonna `user_id uuid` a tutte e 5 le tabelle (nullable
--     all'inizio, NOT NULL dopo il backfill)
--  2. Backfill: assegna TUTTE le righe esistenti al PRIMO utente registrato
--     (così non perdi i dati che hai già). Se non ci sono utenti registrati,
--     lo script si ferma con un errore esplicito.
--  3. Rende `user_id` NOT NULL e aggiunge la FK a auth.users(id)
--  4. Sostituisce le RLS policy "fv auth all" (open per tutti gli utenti
--     autenticati) con policy STRICT per-utente: ogni utente vede e
--     modifica solo le righe con `user_id = auth.uid()`.
--  5. Rende NULLABLE i vincoli di unicità sul nome dei vendor (l'unique era
--     globale, ora deve essere per-utente) — sostituiamo l'indice unico
--     globale con uno per-utente.
--
-- Premessa importante (perché fai questo passaggio):
-- Prima della v4 le RLS erano "qualunque utente autenticato vede tutto"
-- (using true / with check true). Con due utenti VIP (es. te + tua moglie)
-- entrambi vedevano la stessa app: stessi conti, categorie, fornitori,
-- transactions, budget. Ora ogni utente vede solo i SUOI dati.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0) Sanity check: deve esistere almeno un utente in auth.users, sennò il
--    backfill non sa a chi assegnare le righe esistenti.
-- ---------------------------------------------------------------------------
do $$
declare
  cnt int;
begin
  select count(*) into cnt from auth.users;
  if cnt = 0 then
    raise exception 'Nessun utente in auth.users. Crea il primo utente da Supabase prima di rilanciare questo script.';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1) Aggiunge user_id (nullable) a tutte le tabelle
-- ---------------------------------------------------------------------------
alter table public.accounts     add column if not exists user_id uuid;
alter table public.categories   add column if not exists user_id uuid;
alter table public.vendors      add column if not exists user_id uuid;
alter table public.transactions add column if not exists user_id uuid;
alter table public.budgets      add column if not exists user_id uuid;

-- ---------------------------------------------------------------------------
-- 2) Backfill: tutte le righe senza user_id finiscono al PRIMO utente.
--    Usiamo l'utente registrato per primo (ordine asc su created_at).
--    Se in futuro ti accorgi che qualcosa è finito sull'utente sbagliato,
--    puoi correggerlo manualmente con UPDATE su singola tabella.
-- ---------------------------------------------------------------------------
with first_user as (
  select id from auth.users order by created_at asc limit 1
)
update public.accounts
set user_id = (select id from first_user)
where user_id is null;

with first_user as (
  select id from auth.users order by created_at asc limit 1
)
update public.categories
set user_id = (select id from first_user)
where user_id is null;

with first_user as (
  select id from auth.users order by created_at asc limit 1
)
update public.vendors
set user_id = (select id from first_user)
where user_id is null;

with first_user as (
  select id from auth.users order by created_at asc limit 1
)
update public.transactions
set user_id = (select id from first_user)
where user_id is null;

with first_user as (
  select id from auth.users order by created_at asc limit 1
)
update public.budgets
set user_id = (select id from first_user)
where user_id is null;

-- ---------------------------------------------------------------------------
-- 3) NOT NULL + FK a auth.users(id) — ON DELETE CASCADE: se cancelli un
--    utente da auth, tutti i suoi dati vengono rimossi automaticamente.
-- ---------------------------------------------------------------------------
alter table public.accounts     alter column user_id set not null;
alter table public.categories   alter column user_id set not null;
alter table public.vendors      alter column user_id set not null;
alter table public.transactions alter column user_id set not null;
alter table public.budgets      alter column user_id set not null;

alter table public.accounts     drop constraint if exists accounts_user_id_fkey;
alter table public.accounts     add  constraint accounts_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

alter table public.categories   drop constraint if exists categories_user_id_fkey;
alter table public.categories   add  constraint categories_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

alter table public.vendors      drop constraint if exists vendors_user_id_fkey;
alter table public.vendors      add  constraint vendors_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

alter table public.transactions drop constraint if exists transactions_user_id_fkey;
alter table public.transactions add  constraint transactions_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

alter table public.budgets      drop constraint if exists budgets_user_id_fkey;
alter table public.budgets      add  constraint budgets_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

-- ---------------------------------------------------------------------------
-- 4) Indici su user_id — la maggior parte delle query filtra per user_id,
--    senza un indice diventerebbe un seq scan a partire dal secondo utente.
-- ---------------------------------------------------------------------------
create index if not exists accounts_user_id_idx     on public.accounts     (user_id);
create index if not exists categories_user_id_idx   on public.categories   (user_id);
create index if not exists vendors_user_id_idx      on public.vendors      (user_id);
create index if not exists transactions_user_id_idx on public.transactions (user_id);
create index if not exists budgets_user_id_idx      on public.budgets      (user_id);

-- ---------------------------------------------------------------------------
-- 5) Vendor unique-name: rende l'unicità per-utente (prima era globale,
--    bloccava il bootstrap del "Sconosciuto" del secondo utente).
-- ---------------------------------------------------------------------------
drop index if exists vendors_name_unique_lower;
create unique index if not exists vendors_name_unique_per_user
  on public.vendors (user_id, lower(name));

-- ---------------------------------------------------------------------------
-- 6) RLS policy STRICT per-utente
-- ---------------------------------------------------------------------------
-- Drop TUTTE le vecchie policy "open" (per qualunque ruolo, inclusi anon).
-- IMPORTANTE: in Postgres le RLS policy si combinano in OR. Se sopravvive
-- una "anon read all (using true)" sul ruolo `public`, qualunque utente
-- (anche non loggato!) legge tutto, vanificando le policy strict che
-- creiamo sotto. Storicamente alcune migrazioni (supabase_fix_rls.sql)
-- hanno creato policy con nomi diversi: drop di tutti i nomi noti.
drop policy if exists "fv auth all" on public.accounts;
drop policy if exists "fv auth all" on public.categories;
drop policy if exists "fv auth all" on public.vendors;
drop policy if exists "fv auth all" on public.transactions;
drop policy if exists "fv auth all" on public.budgets;

drop policy if exists "fv anon all" on public.accounts;
drop policy if exists "fv anon all" on public.categories;
drop policy if exists "fv anon all" on public.vendors;
drop policy if exists "fv anon all" on public.transactions;
drop policy if exists "fv anon all" on public.budgets;

-- Policy storiche da supabase_fix_rls.sql (nomi specifici per tabella).
drop policy if exists "anon read all"  on public.categories;
drop policy if exists "anon write all" on public.categories;
drop policy if exists "anon read tx"   on public.transactions;
drop policy if exists "anon write tx"  on public.transactions;
drop policy if exists "anon read bg"   on public.budgets;
drop policy if exists "anon write bg"  on public.budgets;
drop policy if exists "anon read acc"   on public.accounts;
drop policy if exists "anon write acc"  on public.accounts;
drop policy if exists "anon read vendors"   on public.vendors;
drop policy if exists "anon write vendors"  on public.vendors;

-- Pulizia generica per nomi residui non documentati
do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('accounts','categories','vendors','transactions','budgets')
      and (policyname ilike 'anon%' or policyname ilike '%open%' or policyname = 'fv auth all')
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
    raise notice 'Dropped legacy policy: % on %', pol.policyname, pol.tablename;
  end loop;
end $$;

-- Drop le nuove (idempotenza)
drop policy if exists "fv user select" on public.accounts;
drop policy if exists "fv user insert" on public.accounts;
drop policy if exists "fv user update" on public.accounts;
drop policy if exists "fv user delete" on public.accounts;

drop policy if exists "fv user select" on public.categories;
drop policy if exists "fv user insert" on public.categories;
drop policy if exists "fv user update" on public.categories;
drop policy if exists "fv user delete" on public.categories;

drop policy if exists "fv user select" on public.vendors;
drop policy if exists "fv user insert" on public.vendors;
drop policy if exists "fv user update" on public.vendors;
drop policy if exists "fv user delete" on public.vendors;

drop policy if exists "fv user select" on public.transactions;
drop policy if exists "fv user insert" on public.transactions;
drop policy if exists "fv user update" on public.transactions;
drop policy if exists "fv user delete" on public.transactions;

drop policy if exists "fv user select" on public.budgets;
drop policy if exists "fv user insert" on public.budgets;
drop policy if exists "fv user update" on public.budgets;
drop policy if exists "fv user delete" on public.budgets;

-- accounts
create policy "fv user select" on public.accounts
  for select to authenticated using (user_id = auth.uid());
create policy "fv user insert" on public.accounts
  for insert to authenticated with check (user_id = auth.uid());
create policy "fv user update" on public.accounts
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "fv user delete" on public.accounts
  for delete to authenticated using (user_id = auth.uid());

-- categories
create policy "fv user select" on public.categories
  for select to authenticated using (user_id = auth.uid());
create policy "fv user insert" on public.categories
  for insert to authenticated with check (user_id = auth.uid());
create policy "fv user update" on public.categories
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "fv user delete" on public.categories
  for delete to authenticated using (user_id = auth.uid());

-- vendors
create policy "fv user select" on public.vendors
  for select to authenticated using (user_id = auth.uid());
create policy "fv user insert" on public.vendors
  for insert to authenticated with check (user_id = auth.uid());
create policy "fv user update" on public.vendors
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "fv user delete" on public.vendors
  for delete to authenticated using (user_id = auth.uid());

-- transactions
create policy "fv user select" on public.transactions
  for select to authenticated using (user_id = auth.uid());
create policy "fv user insert" on public.transactions
  for insert to authenticated with check (user_id = auth.uid());
create policy "fv user update" on public.transactions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "fv user delete" on public.transactions
  for delete to authenticated using (user_id = auth.uid());

-- budgets
create policy "fv user select" on public.budgets
  for select to authenticated using (user_id = auth.uid());
create policy "fv user insert" on public.budgets
  for insert to authenticated with check (user_id = auth.uid());
create policy "fv user update" on public.budgets
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "fv user delete" on public.budgets
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 7) Reload schema cache PostgREST
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';

-- ============================================================================
-- VERIFICA POST-MIGRAZIONE — query da lanciare manualmente per controllare:
-- ============================================================================
-- Numero righe per utente (deve mostrare solo l'utente 1 con i tuoi dati,
-- nessun NULL):
--   select user_id, count(*) from public.transactions group by 1;
--   select user_id, count(*) from public.accounts     group by 1;
--   select user_id, count(*) from public.categories   group by 1;
--   select user_id, count(*) from public.vendors      group by 1;
--   select user_id, count(*) from public.budgets      group by 1;
--
-- Se hai bisogno di assegnare alcune righe a un altro utente:
--   update public.transactions set user_id = '<uuid>' where id in (...);
-- ============================================================================
