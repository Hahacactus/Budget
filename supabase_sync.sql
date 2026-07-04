-- =============================================================================
-- supabase_sync.sql — Supporto sync offline-first (v6)
-- =============================================================================
-- Migrazione ADDITIVA e IDEMPOTENTE. Sicura da rilanciare.
--
-- Aggiunge `updated_at timestamptz` alle tabelle dati che non ce l'hanno
-- ancora (transactions e investment_transactions ce l'hanno già dalla nascita).
-- Serve al layer local-first della APP NATIVA (Capacitor): il client marca
-- ogni mutazione con updatedAt e, in caso di merge, può applicare una
-- politica last-write-wins per riga. v1 usa "push coda → pull → replace"
-- (vedi src/lib/storage/sync.ts) ma la colonna mette le basi per il
-- multi-dispositivo e non costa nulla.
--
-- Un trigger BEFORE UPDATE tiene updated_at aggiornato anche per le scritture
-- che non lo settano esplicitamente (es. hotfix manuali da SQL editor).
-- =============================================================================

-- --- Colonne -----------------------------------------------------------------
alter table public.accounts               add column if not exists updated_at timestamptz not null default now();
alter table public.categories             add column if not exists updated_at timestamptz not null default now();
alter table public.vendors                add column if not exists updated_at timestamptz not null default now();
alter table public.budgets                add column if not exists updated_at timestamptz not null default now();
alter table public.investment_portfolios  add column if not exists updated_at timestamptz not null default now();
alter table public.investment_assets      add column if not exists updated_at timestamptz not null default now();

-- --- Trigger touch updated_at --------------------------------------------------
create or replace function public.fv_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare tbl text;
begin
  foreach tbl in array array[
    'accounts','categories','vendors','budgets',
    'investment_portfolios','investment_assets',
    'transactions','investment_transactions'
  ]
  loop
    execute format('drop trigger if exists fv_touch_updated_at on public.%I', tbl);
    execute format(
      'create trigger fv_touch_updated_at before update on public.%I
         for each row execute function public.fv_touch_updated_at()',
      tbl
    );
  end loop;
end $$;

-- --- Reload schema cache PostgREST -------------------------------------------
notify pgrst, 'reload schema';
