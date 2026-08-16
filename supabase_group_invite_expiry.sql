-- =============================================================================
-- supabase_group_invite_expiry.sql — i codici di invito scadono dopo 7 giorni.
-- =============================================================================
-- La colonna `invite_expires_at` esisteva dal primo giorno e `fv_join_group` la
-- controllava già, ma NESSUNO la valorizzava: era sempre NULL, cioè «non scade
-- mai». Un codice mandato in chat un anno fa apriva ancora il gruppo.
--
-- Sette giorni: abbastanza per mandarlo e farlo usare con calma, abbastanza
-- poco perché non sopravviva alla conversazione in cui è passato. Il
-- proprietario può sempre rigenerarlo, e la rigenerazione fa ripartire il
-- conteggio.
--
-- Additivo e IDEMPOTENTE. Sicuro da rilanciare.
-- =============================================================================

-- --- 1. La scadenza è una regola dello SCHEMA, non del codice ----------------
-- Il default sulla colonna copre anche i percorsi che un domani non passassero
-- da `fv_create_group`: un codice eterno non deve poter nascere per una svista.
alter table public.groups
  alter column invite_expires_at set default (now() + interval '7 days');

-- --- 2. I gruppi che esistono già --------------------------------------------
-- Una finestra fresca invece della scadenza immediata: chi ha un invito in giro
-- adesso non deve trovarselo morto per un aggiornamento che non ha chiesto.
update public.groups
   set invite_expires_at = now() + interval '7 days'
 where invite_expires_at is null;

-- --- 3. Rigenerare rimette in moto il conteggio -------------------------------
-- ⚠️ Qui la scadenza va scritta ESPLICITAMENTE: un default di colonna vale
-- sull'insert, non sull'update, e senza questa riga il codice nuovo erediterebbe
-- la scadenza di quello vecchio — cioè nascerebbe già scaduto.
create or replace function public.fv_regenerate_invite(p_group_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from public.groups where id = p_group_id and created_by = auth.uid()) then
    raise exception 'only the owner can regenerate the invite'; end if;
  c := replace(gen_random_uuid()::text, '-', '');
  update public.groups
     set invite_code = c,
         invite_expires_at = now() + interval '7 days',
         updated_at = now()
   where id = p_group_id;
  return c;
end $$;

-- --- 4. «Scaduto» e «non valido» sono due cose diverse ------------------------
-- Prima erano lo stesso errore, e chi lo riceveva non sapeva se ricontrollare
-- quello che aveva digitato o farsene mandare un altro: due rimedi opposti.
--
-- ⚠️ Distinguere i due casi rivela che un certo codice è ESISTITO. Non è una
-- perdita: il codice è un UUID (122 bit), non lo si indovina, e chi ne ha uno
-- scaduto in mano lo aveva comunque ricevuto.
--
-- ⚠️ `lower(trim(...))`: i codici si generano minuscoli, e un incolla che porta
-- con sé uno spazio o una maiuscola dava «codice non valido» a chi non aveva
-- sbagliato niente.
create or replace function public.fv_join_group(p_code text)
returns public.groups language plpgsql security definer set search_path = public as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into g from public.groups where invite_code = lower(trim(p_code));
  if g.id is null then raise exception 'invalid invite code'; end if;
  if g.invite_expires_at is not null and g.invite_expires_at <= now() then
    raise exception 'invite code expired';
  end if;
  insert into public.group_members (group_id, user_id, role)
    values (g.id, auth.uid(), 'member')
    on conflict (group_id, user_id) do nothing;
  return g;
end $$;

-- --- 5. Privilegi -------------------------------------------------------------
-- 🔴 Una `create or replace function` che cambia il corpo mantiene i privilegi,
-- ma una che cambia FIRMA nasce con EXECUTE a PUBLIC (successo l'11 agosto con
-- `fv_group_add_transaction`). Qui le firme non cambiano; si ridichiara lo
-- stesso, perché costa nulla e l'alternativa è accorgersene con un audit.
revoke execute on function public.fv_join_group(text)        from anon, public;
revoke execute on function public.fv_regenerate_invite(uuid) from anon, public;
grant  execute on function public.fv_join_group(text)        to authenticated;
grant  execute on function public.fv_regenerate_invite(uuid) to authenticated;

-- --- Verifica ----------------------------------------------------------------
-- select proname,
--        has_function_privilege('authenticated', oid, 'EXECUTE') as auth_ok,
--        has_function_privilege('anon', oid, 'EXECUTE')          as anon_ko
--   from pg_proc where proname in ('fv_join_group','fv_regenerate_invite');
-- select count(*) filter (where invite_expires_at is null) as senza_scadenza
--   from public.groups;   -- deve essere 0
