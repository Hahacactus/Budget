-- =============================================================================
-- supabase_recurring_skipped_dates.sql — un ricorrente ricorda le date che
-- l'utente ha eliminato o spostato (4 dicembre 2026).
-- =============================================================================
-- Il motore dei ricorrenti (src/lib/recurring-rules.ts) ricrea ogni data che
-- manca: un movimento eliminato, o spostato a un altro giorno, ricompariva al
-- caricamento dopo. Ora la regola tiene l'elenco delle date da non ricreare.
--
-- `skipped_dates` è un testo CIFRATO con la chiave del conto (crypto-rows.ts):
-- dice quando l'utente ha tolto qualcosa. Vuoto = nessuna data saltata.
-- Tetto: 1,34·n + 25 su ~3000 date da 11 caratteri, ampio per una vita.
--
-- Va applicata PRIMA che esca la build che la usa: l'app nuova scrive la
-- colonna, e senza la colonna ogni salvataggio di un ricorrente fallirebbe.
-- Le app vecchie la ignorano (leggono `*`, scrivono solo le loro colonne).
-- Additiva e idempotente.

alter table public.recurring_rules
  add column if not exists skipped_dates text not null default '';

alter table public.recurring_rules
  drop constraint if exists recurring_rules_skipped_dates_len;
alter table public.recurring_rules
  add constraint recurring_rules_skipped_dates_len
  check (length(skipped_dates) <= 50000);

-- Sul conto di un altro membro (permesso di modifica): eliminare o spostare
-- un'occorrenza segna la data sulla SUA regola. Una funzione a parte, e non un
-- parametro in più di `fv_group_update_recurring_rule`, per non cambiare la
-- firma che le app già sugli store chiamano.
create or replace function public.fv_group_skip_recurring_dates(
  p_group_id uuid, p_rule_id uuid, p_skipped_dates text
) returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; acct uuid;
begin
  select user_id, account_id into owner, acct from public.recurring_rules where id = p_rule_id;
  if owner is null then raise exception 'rule not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, acct) then
    raise exception 'no edit permission'; end if;
  update public.recurring_rules
    set skipped_dates = coalesce(p_skipped_dates, ''), updated_at = now()
  where id = p_rule_id;
end $$;

revoke all on function public.fv_group_skip_recurring_dates(uuid, uuid, text) from public, anon;
grant execute on function public.fv_group_skip_recurring_dates(uuid, uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- VERIFICA (a parte, solo conteggi). Atteso: 1 colonna, 0 funzioni aperte.
-- select count(*) from information_schema.columns
--   where table_schema = 'public' and table_name = 'recurring_rules'
--     and column_name = 'skipped_dates';
-- select count(*) from pg_proc p
--   where p.proname = 'fv_group_skip_recurring_dates'
--     and (has_function_privilege('anon', p.oid, 'execute')
--          or p.proacl is null or p.proacl::text like '{=X%' or p.proacl::text like '%,=X%');
