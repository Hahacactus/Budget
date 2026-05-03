-- ============================================================================
-- FamilyVault — schema v3 (multi-conto + sotto-categorie + budget periodi
-- + fornitori come entità + budget complessivo)
-- ============================================================================
-- Da eseguire UNA SOLA VOLTA nella SQL Editor di Supabase, dopo aver fatto il
-- primo deploy del codice v3. Lo script è IDEMPOTENTE: puoi rilanciarlo senza
-- problemi se qualcosa va storto a metà.
--
-- Multi-tenant safe: lo script rileva se è già stato applicato il passaggio
-- v4 (multi-utente, vedi supabase_multi_tenant.sql). In quel caso i seed
-- INSERT (Principale, Sconosciuto) vengono fatti col user_id del PRIMO utente
-- registrato, così non violano il NOT NULL aggiunto da multi_tenant.
--
-- Cosa fa:
--  1. Crea la tabella `accounts` (se non esiste) + conto Principale
--  2. Aggiunge `account_id` a transactions/budgets, `parent_id` a categories,
--     `period` a budgets
--  3. Crea la tabella `vendors` + il vendor di sistema "Sconosciuto"
--  4. Aggiunge `vendor_id` a transactions e fa il backfill dai testi vendor
--  5. Rende NULLABLE budgets.account_id (NULL = budget complessivo)
--  6. RLS authenticated-only — MA se multi_tenant.sql è già stato applicato
--     NON sovrascrive le policy strict per-utente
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
-- Multi-tenant safe: se la colonna user_id esiste ed è NOT NULL (= multi
-- tenant applicato), facciamo l'INSERT solo includendo user_id del primo
-- utente registrato. Sennò comportamento legacy.

do $$
declare
  has_user_id boolean;
  uid uuid;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'accounts'
      and column_name = 'user_id'
  ) into has_user_id;

  if has_user_id then
    -- Multi-tenant: serve il user_id. Pesco il primo utente.
    select id into uid from auth.users order by created_at asc limit 1;
    if uid is null then
      raise notice 'Nessun utente in auth.users — skip seed conto Principale (creerai i tuoi seed al primo login dall''app).';
    else
      insert into public.accounts (id, name, color, initial_balance, created_at, user_id)
      values (
        '00000000-0000-0000-0000-000000000001',
        'Principale',
        '#3b82f6',
        0,
        now(),
        uid
      )
      on conflict (id) do nothing;
    end if;
  else
    -- Legacy / pre multi-tenant: insert senza user_id.
    insert into public.accounts (id, name, color, initial_balance, created_at)
    values (
      '00000000-0000-0000-0000-000000000001',
      'Principale',
      '#3b82f6',
      0,
      now()
    )
    on conflict (id) do nothing;
  end if;
end $$;

-- 3) Colonne mancanti ------------------------------------------------------

alter table public.transactions
  add column if not exists account_id uuid;

alter table public.budgets
  add column if not exists account_id uuid;

-- Sotto-categorie: parent_id su categories (self-reference)
alter table public.categories
  add column if not exists parent_id uuid;

-- Periodo del budget (mensile/trimestrale/annuale)
alter table public.budgets
  add column if not exists period text default 'monthly';
update public.budgets set period = 'monthly' where period is null;

-- 4) Backfill: tutte le righe esistenti senza account vengono associate al
--    Principale ----------------------------------------------------------------

update public.transactions
set account_id = '00000000-0000-0000-0000-000000000001'
where account_id is null;

update public.budgets
set account_id = '00000000-0000-0000-0000-000000000001'
where account_id is null;

-- 5) Tabella vendors -------------------------------------------------------
-- I fornitori diventano un'entità prima classe (come categories e accounts).
-- Hanno nome unico (case-insensitive), un colore, eventuali note.
-- Il fornitore di sistema "Sconosciuto" (id fisso) viene usato per i movimenti
-- che non hanno un fornitore esplicito: serve come "catch-all" così
-- transactions.vendor_id è SEMPRE valorizzato dopo la migration.

create table if not exists public.vendors (
  id uuid primary key,
  name text not null,
  color text default null,
  notes text default null,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

-- Vendor "Sconosciuto" — id fisso, vedi src/lib/seed.ts (UNKNOWN_VENDOR_ID).
-- Multi-tenant safe come sopra: se user_id esiste, include il primo utente.

do $$
declare
  has_user_id boolean;
  uid uuid;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'vendors'
      and column_name = 'user_id'
  ) into has_user_id;

  if has_user_id then
    select id into uid from auth.users order by created_at asc limit 1;
    if uid is null then
      raise notice 'Nessun utente in auth.users — skip seed vendor Sconosciuto.';
    else
      insert into public.vendors (id, name, color, notes, is_system, created_at, user_id)
      values (
        '00000000-0000-0000-0000-000000000099',
        'Sconosciuto',
        '#94a3b8',
        'Fornitore di sistema per i movimenti senza fornitore esplicito.',
        true,
        now(),
        uid
      )
      on conflict (id) do nothing;
    end if;
  else
    insert into public.vendors (id, name, color, notes, is_system, created_at)
    values (
      '00000000-0000-0000-0000-000000000099',
      'Sconosciuto',
      '#94a3b8',
      'Fornitore di sistema per i movimenti senza fornitore esplicito.',
      true,
      now()
    )
    on conflict (id) do nothing;
  end if;
end $$;

-- Indice sui nomi (case-insensitive) per evitare duplicati subdoli.
-- Multi-tenant: se è stato applicato multi_tenant.sql c'è già
-- vendors_name_unique_per_user (sul tuple (user_id, lower(name)));
-- non creiamo l'indice GLOBALE che andrebbe in conflitto.

do $$
declare
  has_per_user_idx boolean;
begin
  select exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'vendors'
      and indexname = 'vendors_name_unique_per_user'
  ) into has_per_user_idx;

  if not has_per_user_idx then
    create unique index if not exists vendors_name_unique_lower
      on public.vendors (lower(name));
  end if;
end $$;

-- 6) Colonna vendor_id su transactions + backfill --------------------------

alter table public.transactions
  add column if not exists vendor_id uuid;

-- Backfill: per ogni stringa vendor distinta nelle transactions esistenti,
-- creiamo un Vendor (case-insensitive trim) e popoliamo vendor_id.
-- Logica:
--  a) Per ogni vendor non vuoto e mai visto, INSERT in vendors con un nuovo uuid
--  b) UPDATE transactions.vendor_id = vendors.id (matchando lower(trim))
--  c) Movimenti con vendor vuoto/null → vendor_id = UNKNOWN_VENDOR_ID
--
-- Multi-tenant safe: il backfill insert vendors include user_id se la
-- colonna esiste (= primo utente).

do $$
declare
  has_user_id boolean;
  uid uuid;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'vendors'
      and column_name = 'user_id'
  ) into has_user_id;

  if has_user_id then
    select id into uid from auth.users order by created_at asc limit 1;
    if uid is not null then
      with distinct_vendors as (
        select distinct lower(trim(vendor)) as key, max(trim(vendor)) as display_name
        from public.transactions
        where vendor is not null and trim(vendor) <> ''
        group by lower(trim(vendor))
      )
      insert into public.vendors (id, name, color, notes, is_system, created_at, user_id)
      select
        gen_random_uuid(),
        display_name,
        null,
        null,
        false,
        now(),
        uid
      from distinct_vendors
      where lower(display_name) not in (select lower(name) from public.vendors where user_id = uid)
      on conflict do nothing;
    end if;
  else
    -- Legacy: senza user_id (il vincolo unique è globale).
    with distinct_vendors as (
      select distinct lower(trim(vendor)) as key, max(trim(vendor)) as display_name
      from public.transactions
      where vendor is not null and trim(vendor) <> ''
      group by lower(trim(vendor))
    )
    insert into public.vendors (id, name, color, notes, is_system, created_at)
    select
      gen_random_uuid(),
      display_name,
      null,
      null,
      false,
      now()
    from distinct_vendors
    where lower(display_name) not in (select lower(name) from public.vendors)
    on conflict do nothing;
  end if;
end $$;

-- Allinea vendor_id sulle transactions (match case-insensitive sul nome)
update public.transactions t
set vendor_id = v.id
from public.vendors v
where t.vendor_id is null
  and t.vendor is not null
  and lower(trim(t.vendor)) = lower(v.name);

-- I movimenti ancora orfani (vendor vuoto/null) finiscono nel "Sconosciuto"
update public.transactions
set vendor_id = '00000000-0000-0000-0000-000000000099'
where vendor_id is null;

-- 7) Foreign key (con DROP+ADD per essere idempotente) --------------------

alter table public.transactions
  drop constraint if exists transactions_account_id_fkey;
alter table public.transactions
  add constraint transactions_account_id_fkey
    foreign key (account_id) references public.accounts(id) on delete restrict;

alter table public.transactions
  drop constraint if exists transactions_vendor_id_fkey;
alter table public.transactions
  add constraint transactions_vendor_id_fkey
    foreign key (vendor_id) references public.vendors(id) on delete set null;

-- 8) budgets.account_id NULLABLE (budget complessivo) ---------------------
-- Quando l'utente crea un budget "complessivo" (senza specifico conto), lo
-- salviamo con account_id = NULL. Per il calcolo "speso vs budget", l'app
-- somma le spese di tutti i conti. La FK non blocca i NULL.

alter table public.budgets
  alter column account_id drop not null;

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
--
-- ATTENZIONE: se hai già applicato supabase_multi_tenant.sql, le policy
-- strict per-utente "fv user select/insert/update/delete" sono già attive.
-- NON le sovrascriviamo: se le rimettessimo "open per qualunque autenticato"
-- perderemmo l'isolamento multi-utente che hai appena attivato.
--
-- Quindi: applichiamo "fv auth all" SOLO se NON esiste già "fv user select".
-- ----------------------------------------------------------------------------

alter table public.accounts     enable row level security;
alter table public.categories   enable row level security;
alter table public.vendors      enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets      enable row level security;

do $$
declare
  has_strict_policy boolean;
begin
  select exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'accounts'
      and policyname = 'fv user select'
  ) into has_strict_policy;

  if has_strict_policy then
    raise notice 'Multi-tenant policies già attive — skip overwrite RLS.';
  else
    drop policy if exists "fv anon all" on public.accounts;
    drop policy if exists "fv anon all" on public.categories;
    drop policy if exists "fv anon all" on public.vendors;
    drop policy if exists "fv anon all" on public.transactions;
    drop policy if exists "fv anon all" on public.budgets;

    drop policy if exists "fv auth all" on public.accounts;
    drop policy if exists "fv auth all" on public.categories;
    drop policy if exists "fv auth all" on public.vendors;
    drop policy if exists "fv auth all" on public.transactions;
    drop policy if exists "fv auth all" on public.budgets;

    create policy "fv auth all" on public.accounts
      for all to authenticated using (true) with check (true);
    create policy "fv auth all" on public.categories
      for all to authenticated using (true) with check (true);
    create policy "fv auth all" on public.vendors
      for all to authenticated using (true) with check (true);
    create policy "fv auth all" on public.transactions
      for all to authenticated using (true) with check (true);
    create policy "fv auth all" on public.budgets
      for all to authenticated using (true) with check (true);
  end if;
end $$;

-- 9) Reload schema cache PostgREST ----------------------------------------
-- Importante: senza questo l'app continua a vedere il vecchio schema.

notify pgrst, 'reload schema';

-- ============================================================================
-- BLOCCO RESET (commentato): de-commenta SOLO se vuoi azzerare i dati di test.
-- ATTENZIONE: cancella TUTTO. Operazione irreversibile.
-- ============================================================================
-- truncate table public.transactions, public.budgets, public.categories, public.vendors restart identity cascade;
-- delete from public.accounts where id <> '00000000-0000-0000-0000-000000000001';
-- update public.accounts set name = 'Principale', color = '#3b82f6', initial_balance = 0
--   where id = '00000000-0000-0000-0000-000000000001';
-- insert into public.vendors (id, name, color, is_system, created_at)
-- values ('00000000-0000-0000-0000-000000000099','Sconosciuto','#94a3b8',true,now())
-- on conflict (id) do nothing;
