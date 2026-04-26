-- ============================================================================
-- FamilyVault — fix policy RLS per tutte le tabelle
-- ============================================================================
-- Da eseguire UNA VOLTA su Supabase per sbloccare l'errore:
--   "new row violates row-level security policy for table accounts"
--
-- Cosa fa: crea una policy "open" che dà accesso completo (read + write) sia
-- agli utenti anon che a quelli authenticated, su tutte e 4 le tabelle.
-- L'app non ha login utente: la chiave anon è di fatto la sola "identity".
--
-- Lo script è IDEMPOTENTE (fa drop+create della policy se esiste già).
-- ============================================================================

-- accounts
alter table public.accounts enable row level security;
drop policy if exists "fv anon all" on public.accounts;
create policy "fv anon all" on public.accounts
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- categories
alter table public.categories enable row level security;
drop policy if exists "fv anon all" on public.categories;
create policy "fv anon all" on public.categories
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- transactions
alter table public.transactions enable row level security;
drop policy if exists "fv anon all" on public.transactions;
create policy "fv anon all" on public.transactions
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- budgets
alter table public.budgets enable row level security;
drop policy if exists "fv anon all" on public.budgets;
create policy "fv anon all" on public.budgets
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- Forza il refresh della schema cache di PostgREST per essere sicuri che
-- le nuove policy siano "viste" dalla anon key immediatamente.
notify pgrst, 'reload schema';
