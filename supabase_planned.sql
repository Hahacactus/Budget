-- =============================================================================
-- supabase_planned.sql — Movimenti pianificati/ricorrenti (Fase 5, #13)
-- =============================================================================
-- Migrazione ADDITIVA e IDEMPOTENTE. Sicura da rilanciare. Non tocca dati
-- esistenti né le policy RLS multi-tenant (vedi supabase_multi_tenant.sql).
--
-- Aggiunge a public.transactions:
--   - planned   boolean NOT NULL default false  → true = movimento pianificato
--                 (futuro). Un pianificato con date <= oggi conta come reale
--                 (vedi isPending/isRealized in src/lib/analytics/pending.ts):
--                 nessun cron, la "realizzazione" è data-driven.
--   - series_id uuid (nullable)                  → raggruppa le occorrenze di una
--                 ricorrenza. NULL = movimento singolo (non ricorrente).
--
-- + indice (user_id, planned, date) per le query "miei pianificati in arrivo".
-- =============================================================================

alter table public.transactions
  add column if not exists planned boolean not null default false;

alter table public.transactions
  add column if not exists series_id uuid;

create index if not exists idx_tx_user_planned_date
  on public.transactions (user_id, planned, date);

-- Reload schema cache PostgREST (senza questo l'app continua a vedere il
-- vecchio schema e le insert con planned/series_id falliscono con PGRST204).
notify pgrst, 'reload schema';
