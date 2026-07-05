-- =============================================================================
-- supabase_investments.sql — Sezione Investimenti (v5)
-- =============================================================================
-- Migrazione ADDITIVA e IDEMPOTENTE. Sicura da rilanciare. Segue il pattern
-- multi-tenant di supabase_multi_tenant.sql: user_id NOT NULL + FK cascade a
-- auth.users + RLS strict per-utente (4 policy fv user *, ruolo authenticated).
-- =============================================================================

-- --- Tabelle -----------------------------------------------------------------
create table if not exists public.investment_portfolios (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  note text,
  color text,
  created_at timestamptz not null default now()
);
alter table public.investment_portfolios add column if not exists color text;

create table if not exists public.investment_assets (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  name text not null,
  asset_type text,
  currency text not null,
  exchange text,
  last_price numeric,
  last_price_at timestamptz,
  manual_price numeric,
  manual_price_at timestamptz,
  created_at timestamptz not null default now()
);
-- ISIN (additivo): abilita il fallback prezzi/grafico via justETF per i titoli
-- europei. Idempotente.
alter table public.investment_assets add column if not exists isin text;

create table if not exists public.investment_transactions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid not null references public.investment_portfolios(id) on delete cascade,
  asset_id uuid not null references public.investment_assets(id) on delete restrict,
  side text not null check (side in ('buy','sell')),
  date date not null,
  quantity numeric not null check (quantity > 0),
  price numeric not null check (price >= 0),
  fees numeric not null default 0,
  fx_rate numeric not null default 1,
  account_id uuid not null references public.accounts(id),
  category_id uuid references public.categories(id),
  vendor_id uuid references public.vendors(id),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- --- Colonna link sul movimento di cassa ------------------------------------
alter table public.transactions
  add column if not exists investment_tx_id uuid
  references public.investment_transactions(id) on delete cascade;

-- --- Indici ------------------------------------------------------------------
create index if not exists idx_inv_portfolios_user on public.investment_portfolios (user_id);
create index if not exists idx_inv_assets_user      on public.investment_assets (user_id);
create unique index if not exists uq_inv_assets_user_symbol
  on public.investment_assets (user_id, lower(symbol));
create index if not exists idx_inv_tx_user      on public.investment_transactions (user_id);
create index if not exists idx_inv_tx_portfolio on public.investment_transactions (portfolio_id);
create index if not exists idx_inv_tx_asset     on public.investment_transactions (asset_id);
create index if not exists idx_tx_investment_tx_id on public.transactions (investment_tx_id);

-- --- RLS ---------------------------------------------------------------------
alter table public.investment_portfolios   enable row level security;
alter table public.investment_assets       enable row level security;
alter table public.investment_transactions enable row level security;

-- Idempotenza: drop delle policy prima di ricrearle
do $$
declare tbl text;
begin
  foreach tbl in array array['investment_portfolios','investment_assets','investment_transactions']
  loop
    execute format('drop policy if exists "fv user select" on public.%I', tbl);
    execute format('drop policy if exists "fv user insert" on public.%I', tbl);
    execute format('drop policy if exists "fv user update" on public.%I', tbl);
    execute format('drop policy if exists "fv user delete" on public.%I', tbl);
  end loop;
end $$;

do $$
declare tbl text;
begin
  foreach tbl in array array['investment_portfolios','investment_assets','investment_transactions']
  loop
    execute format('create policy "fv user select" on public.%I for select to authenticated using (user_id = auth.uid())', tbl);
    execute format('create policy "fv user insert" on public.%I for insert to authenticated with check (user_id = auth.uid())', tbl);
    execute format('create policy "fv user update" on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', tbl);
    execute format('create policy "fv user delete" on public.%I for delete to authenticated using (user_id = auth.uid())', tbl);
  end loop;
end $$;

-- --- Reload schema cache PostgREST -------------------------------------------
notify pgrst, 'reload schema';
