-- ============================================================================
-- FamilyVault — schema v2 (multi-conto)
-- ============================================================================
-- Da eseguire UNA SOLA VOLTA nella SQL Editor di Supabase, dopo aver fatto il
-- primo deploy del codice v2. Lo script è IDEMPOTENTE: puoi rilanciarlo senza
-- problemi se qualcosa va storto a metà.
--
-- Cosa fa:
--  1. Crea la tabella `accounts` (se non esiste)
--  2. Inserisce un conto "Principale" di default con id fisso
--  3. Aggiunge la colonna `account_id` a `transactions` e `budgets`
--  4. Riempie le righe esistenti con il conto Principale (così non rimangono NULL)
--  5. Aggiunge le foreign key per integrità referenziale
--  6. (Opzionale, commentato) policy RLS "open" — l'app non ha auth utente
--
-- Se hai dati di test che NON vuoi conservare, prima di rilanciare l'app
-- esegui anche il blocco "RESET" in fondo al file (commentato).
-- ============================================================================

-- 1) Tabella accounts -------------------------------------------------------

create table if not exists public.accounts (
  id uuid primary key,
  name text not null,
  color text not null default '#3b82f6',
  initial_balance numeric not null default 0,
  created_at timestamptz not null default now()
);

-- 2) Conto Principale di default (id fisso, vedi src/lib/seed.ts) ----------

insert into public.accounts (id, name, color, initial_balance, created_at)
values (
  '00000000-0000-0000-0000-000000000001',
  'Principale',
  '#3b82f6',
  0,
  now()
)
on conflict (id) do nothing;

-- 3) Colonna account_id su transactions e budgets --------------------------

alter table public.transactions
  add column if not exists account_id uuid;

alter table public.budgets
  add column if not exists account_id uuid;

-- 3.bis) Sotto-categorie: parent_id su categories (self-reference) ---------

alter table public.categories
  add column if not exists parent_id uuid;

-- 3.ter) Periodo del budget (mensile/trimestrale/annuale) ------------------

alter table public.budgets
  add column if not exists period text default 'monthly';
update public.budgets set period = 'monthly' where period is null;

-- 4) Backfill: tutte le righe esistenti vengono associate al Principale ----

update public.transactions
set account_id = '00000000-0000-0000-0000-000000000001'
where account_id is null;

update public.budgets
set account_id = '00000000-0000-0000-0000-000000000001'
where account_id is null;

-- 5) Foreign key (con DROP+ADD per essere idempotente) --------------------

alter table public.transactions
  drop constraint if exists transactions_account_id_fkey;
alter table public.transactions
  add constraint transactions_account_id_fkey
    foreign key (account_id) references public.accounts(id) on delete restrict;

alter table public.budgets
  drop constraint if exists budgets_account_id_fkey;
alter table public.budgets
  add constraint budgets_account_id_fkey
    foreign key (account_id) references public.accounts(id) on delete restrict;

-- categories.parent_id → set null on parent delete: le sotto-categorie del
-- padre eliminato vengono "promosse" a top-level automaticamente lato DB
-- (lo stesso che fa lato app il store), così i due restano allineati.
alter table public.categories
  drop constraint if exists categories_parent_id_fkey;
alter table public.categories
  add constraint categories_parent_id_fkey
    foreign key (parent_id) references public.categories(id) on delete set null;

-- ----------------------------------------------------------------------------
-- Row Level Security — invite-only (solo utenti AUTENTICATI possono leggere/scrivere)
-- ----------------------------------------------------------------------------
-- Dopo aver introdotto Supabase Auth, l'app gira come role 'authenticated'
-- (login con email+password). Manteniamo RLS attivo e diamo accesso totale
-- ai soli authenticated. Gli anon (chiunque conosca la chiave anon) NON
-- vede né scrive nulla. Idempotente: rimuove anche eventuali vecchie
-- policy "fv anon all" preesistenti.

alter table public.accounts     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets      enable row level security;

drop policy if exists "fv anon all" on public.accounts;
drop policy if exists "fv anon all" on public.categories;
drop policy if exists "fv anon all" on public.transactions;
drop policy if exists "fv anon all" on public.budgets;

drop policy if exists "fv auth all" on public.accounts;
drop policy if exists "fv auth all" on public.categories;
drop policy if exists "fv auth all" on public.transactions;
drop policy if exists "fv auth all" on public.budgets;

create policy "fv auth all" on public.accounts
  for all to authenticated using (true) with check (true);
create policy "fv auth all" on public.categories
  for all to authenticated using (true) with check (true);
create policy "fv auth all" on public.transactions
  for all to authenticated using (true) with check (true);
create policy "fv auth all" on public.budgets
  for all to authenticated using (true) with check (true);

notify pgrst, 'reload schema';

-- ============================================================================
-- BLOCCO RESET (commentato): de-commenta SOLO se vuoi azzerare i dati di test.
-- ATTENZIONE: cancella TUTTO. Operazione irreversibile.
-- ============================================================================
-- truncate table public.transactions, public.budgets, public.categories restart identity cascade;
-- delete from public.accounts where id <> '00000000-0000-0000-0000-000000000001';
-- update public.accounts set name = 'Principale', color = '#3b82f6', initial_balance = 0
--   where id = '00000000-0000-0000-0000-000000000001';
