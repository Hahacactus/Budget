-- =============================================================================
-- v12 — Movimenti ricorrenti come REGOLA, non come righe pre-scritte.
-- =============================================================================
-- Prima un ricorrente creava subito tutte le occorrenze future (righe vere con
-- planned=true). Effetto collaterale: la pagina Movimenti sommava anche quelle
-- nel proprio "Saldo", mentre Dashboard e Conti le escludevano → due numeri
-- diversi con lo stesso nome.
--
-- Ora la regola vive qui e il movimento viene creato SOLO quando la sua data
-- arriva. Conseguenze volute:
--   * nessuna riga futura → un solo saldo, per costruzione;
--   * un ricorrente può essere SENZA FINE (end_date null): prima era impossibile,
--     perché avrebbe voluto dire scrivere righe all'infinito;
--   * "interrompere" = active=false, non cancellare righe.
--
-- NIENTE next_date di proposito: quali occorrenze mancano si deduce da quali
-- esistono già (transactions.series_id = regola). Così la regola non viene
-- riscritta a ogni generazione — che su più dispositivi significherebbe scritture
-- concorrenti sulla stessa riga e conflitti LWW inutili — e il recupero delle
-- occorrenze arretrate (app non aperta per mesi) funziona da sé.
--
-- Additivo e idempotente.
-- =============================================================================

create table if not exists public.recurring_rules (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  account_id uuid not null references public.accounts(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  vendor_id uuid references public.vendors(id) on delete set null,
  vendor text not null default '' check (length(vendor) <= 200),
  amount numeric not null check (amount >= 0),
  notes text not null default '' check (length(notes) <= 2000),
  frequency text not null
    check (frequency in ('weekly', 'monthly', 'quarterly', 'yearly')),
  -- Data della PRIMA occorrenza: è anche l'ancora della cadenza (ogni occorrenza
  -- è start_date + N periodi, mai "la precedente + 1 periodo", sennò il 31 del
  -- mese deriverebbe al 28 per sempre dopo il primo febbraio).
  start_date date not null,
  -- null = senza fine.
  end_date date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Collegamento movimento → regola che l'ha generato. Si riusa la colonna
-- series_id che già esisteva per le serie pre-scritte: stesso significato
-- ("questo movimento appartiene a quel ricorrente"), zero colonne nuove.
-- L'unicità (series_id, date) è la GUARDIA ANTI-DOPPIONE: due dispositivi
-- offline che generano la stessa occorrenza producono la stessa coppia, e il
-- secondo insert viene rifiutato dal database invece di duplicare una spesa.
create unique index if not exists ux_transactions_series_date
  on public.transactions (series_id, date)
  where series_id is not null;

create index if not exists idx_recurring_rules_user
  on public.recurring_rules (user_id);
-- Query di generazione: "le mie regole attive".
create index if not exists idx_recurring_rules_user_active
  on public.recurring_rules (user_id, active);

alter table public.recurring_rules enable row level security;

do $$
begin
  -- Le policy si combinano in OR: una sola aperta scavalcherebbe le strict,
  -- quindi si ricreano da zero (vedi CLAUDE.md §5 regola 5).
  drop policy if exists "fv user select" on public.recurring_rules;
  drop policy if exists "fv user insert" on public.recurring_rules;
  drop policy if exists "fv user update" on public.recurring_rules;
  drop policy if exists "fv user delete" on public.recurring_rules;
end $$;

create policy "fv user select" on public.recurring_rules
  for select to authenticated using (user_id = auth.uid());
create policy "fv user insert" on public.recurring_rules
  for insert to authenticated with check (user_id = auth.uid());
create policy "fv user update" on public.recurring_rules
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "fv user delete" on public.recurring_rules
  for delete to authenticated using (user_id = auth.uid());

-- LWW per-riga come tutte le altre tabelle sincronizzate (rifiuta le scritture
-- più vecchie di quella già presente).
drop trigger if exists fv_lww_guard_recurring_rules on public.recurring_rules;
create trigger fv_lww_guard_recurring_rules
  before update on public.recurring_rules
  for each row execute function public.fv_lww_guard();

-- Realtime: una regola creata o interrotta su un dispositivo si vede subito
-- sugli altri.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'recurring_rules'
  ) then
    alter publication supabase_realtime add table public.recurring_rules;
  end if;
end $$;
