-- =============================================================================
-- supabase_sync.sql — Sync MULTI-DISPOSITIVO (v7) — LWW per-riga + Realtime
-- =============================================================================
-- Migrazione ADDITIVA e IDEMPOTENTE. Sicura da rilanciare.
--
-- Storia:
--   v6: aggiunta `updated_at timestamptz` a tutte le tabelle dati + un trigger
--       `fv_touch_updated_at` che faceva `updated_at = now()` su OGNI update.
--   v7 (QUESTO FILE): la sync è ora MULTI-DISPOSITIVO. Il client timbra
--       `updatedAt` all'ORA DELLA MODIFICA (vedi store.tsx) e lo invia. Il
--       trigger `now()` di v6 CANCELLAVA quel valore: sostituito con una
--       GUARDIA LWW (`fv_lww_guard`) che RIFIUTA le scritture con updated_at
--       più vecchio (last-write-wins per riga, per ora di modifica). In più:
--       le 8 tabelle sono aggiunte alla pubblicazione Realtime (propagazione
--       istantanea tra dispositivi; le RLS filtrano gli eventi per-utente).
-- =============================================================================

-- --- Colonne (v6, idempotenti) ----------------------------------------------
alter table public.accounts               add column if not exists updated_at timestamptz not null default now();
alter table public.categories             add column if not exists updated_at timestamptz not null default now();
alter table public.vendors                add column if not exists updated_at timestamptz not null default now();
alter table public.budgets                add column if not exists updated_at timestamptz not null default now();
alter table public.investment_portfolios  add column if not exists updated_at timestamptz not null default now();
alter table public.investment_assets      add column if not exists updated_at timestamptz not null default now();

-- --- Guardia LWW (v7) -------------------------------------------------------
-- Rimpiazza il vecchio `fv_touch_updated_at` (che azzerava il valore client).
create or replace function public.fv_lww_guard()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    -- scrittura STALE (un altro dispositivo ha una versione più recente) → ignora
    if new.updated_at is not null and old.updated_at is not null
       and new.updated_at < old.updated_at then
      return old;
    end if;
    -- update che non invia updated_at (client legacy) o uguale → bump a now()
    if new.updated_at is null or new.updated_at = old.updated_at then
      new.updated_at := now();
    end if;
  end if;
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
    execute format('drop trigger if exists fv_lww_guard on public.%I', tbl);
    execute format(
      'create trigger fv_lww_guard before update on public.%I
         for each row execute function public.fv_lww_guard()',
      tbl
    );
  end loop;
end $$;

-- la vecchia funzione v6 non è più referenziata
drop function if exists public.fv_touch_updated_at();

-- --- Realtime (v7) ----------------------------------------------------------
-- Aggiunge le 8 tabelle alla pubblicazione Supabase Realtime (idempotente).
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'accounts','categories','vendors','budgets',
    'investment_portfolios','investment_assets',
    'transactions','investment_transactions'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public' and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- --- Reload schema cache PostgREST -------------------------------------------
notify pgrst, 'reload schema';
