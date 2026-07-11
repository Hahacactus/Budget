-- =============================================================================
-- supabase_scan_memory.sql — Apprendimento scansione scontrini (v9)
-- =============================================================================
-- Migrazione ADDITIVA e IDEMPOTENTE. Sicura da rilanciare.
--
-- Crea `public.scan_memory`: memorizza, per utente, le scelte fatte al
-- salvataggio di uno scontrino (fornitore/categoria/conto) associate
-- all'IMPRONTA dell'esercente ("piva:<11 cifre>" o "name:<nome normalizzato>",
-- vedi src/lib/ocr/suggest.ts). Al prossimo scontrino dello stesso esercente
-- la scansione precompila il form con le scelte apprese.
--
-- Design:
--   - unique (user_id, fingerprint): una sola riga per esercente per utente;
--     l'upsert client usa onConflict su questa coppia (due dispositivi possono
--     generare id diversi per lo stesso esercente).
--   - FK ON DELETE SET NULL: eliminare un fornitore/categoria/conto non
--     cancella la memoria, azzera solo il campo appreso.
--   - RLS strict per-utente (stesse 4 policy `fv user *` delle altre tabelle).
--   - Trigger `fv_lww_guard` (definito in supabase_sync.sql v7): LWW per-riga.
--   - Publication realtime: la memoria appresa su un dispositivo arriva subito
--     sugli altri.
-- =============================================================================

create table if not exists public.scan_memory (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  fingerprint text not null,
  vendor_id uuid references public.vendors(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid references public.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, fingerprint)
);

create index if not exists idx_scan_memory_user on public.scan_memory(user_id);

-- --- RLS strict per-utente ----------------------------------------------------
alter table public.scan_memory enable row level security;

drop policy if exists "fv user select" on public.scan_memory;
create policy "fv user select" on public.scan_memory
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "fv user insert" on public.scan_memory;
create policy "fv user insert" on public.scan_memory
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "fv user update" on public.scan_memory;
create policy "fv user update" on public.scan_memory
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "fv user delete" on public.scan_memory;
create policy "fv user delete" on public.scan_memory
  for delete to authenticated using (user_id = auth.uid());

-- --- LWW multi-dispositivo (richiede supabase_sync.sql v7) --------------------
-- Se la funzione fv_lww_guard non esiste (installazione fresh senza sync.sql)
-- il trigger viene semplicemente saltato: la tabella funziona comunque.
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'fv_lww_guard'
  ) then
    drop trigger if exists fv_lww_guard on public.scan_memory;
    create trigger fv_lww_guard before update on public.scan_memory
      for each row execute function public.fv_lww_guard();
  end if;
end $$;

-- --- Realtime -----------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'scan_memory'
  ) then
    alter publication supabase_realtime add table public.scan_memory;
  end if;
end $$;

-- --- Reload schema cache PostgREST ---------------------------------------------
notify pgrst, 'reload schema';
