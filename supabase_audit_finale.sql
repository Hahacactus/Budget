-- =============================================================================
-- supabase_audit_finale.sql — dopo l'audit finale del revisore (6 ottobre 2026)
-- =============================================================================
-- 1) Nei gruppi niente più email degli altri membri (minimizzazione, art. 5
--    GDPR): al loro posto un'etichetta neutra.
-- 2) La verifica dei nomi utente non rivela di chi è un nome e ha un tetto
--    orario (contro l'enumerazione).
-- 3) Le segnalazioni di una foto portano con sé una copia della foto come la
--    vede chi segnala (le foto sono cifrate: il Titolare non le vedrebbe
--    altrimenti). La copia va solo nell'email al Titolare, mai in una tabella.
-- Idempotente: si può rilanciare.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Membri del gruppo senza email
-- -----------------------------------------------------------------------------
-- La colonna resta `email` (e resta testo senza «@») perché le build già
-- installate la leggono come etichetta di riserva quando manca il nome utente.
create or replace function public.fv_group_members(p_group_id uuid)
returns table(user_id uuid, role text, joined_at timestamptz, email text)
language sql stable security definer set search_path = public as $$
  select gm.user_id, gm.role, gm.joined_at, '#' || left(gm.user_id::text, 6)
  from public.group_members gm
  where gm.group_id = p_group_id
    and public.fv_is_group_member(p_group_id, auth.uid());
$$;

-- -----------------------------------------------------------------------------
-- 2) Verifica del nome utente
-- -----------------------------------------------------------------------------
-- Serve solo a dire «libero / occupato» mentre si sceglie il nome: di chi lo
-- usa non esce niente (un id fisso al posto del suo), e oltre 30 prove in
-- un'ora per utente si risponde con un errore.
create table if not exists public.username_lookups (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists username_lookups_user_idx
  on public.username_lookups (user_id, at);
alter table public.username_lookups enable row level security;
revoke all on public.username_lookups from anon, authenticated;

create or replace function public.fv_find_profile(p_name text)
returns table(user_id uuid, username text)
language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  delete from public.username_lookups
    where username_lookups.user_id = auth.uid() and at < now() - interval '1 hour';
  if (select count(*) from public.username_lookups
      where username_lookups.user_id = auth.uid()) >= 30 then
    raise exception 'too many lookups';
  end if;
  insert into public.username_lookups (user_id) values (auth.uid());
  return query
    select case when p.user_id = auth.uid() then p.user_id
                else '00000000-0000-0000-0000-000000000000'::uuid end,
           null::text
    from public.profiles p
    where p.username_key is not null
      and p.username_key = public.fv_username_key(p_name);
end $$;
revoke execute on function public.fv_find_profile(text) from public, anon;
grant execute on function public.fv_find_profile(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3) Segnalazioni con la copia della foto
-- -----------------------------------------------------------------------------
-- L'email non parte più da un trigger ma dalla funzione di segnalazione, che
-- è l'unica a ricevere la copia della foto: così la copia non passa da nessuna
-- tabella (pg_net la tiene in coda il tempo dell'invio).
drop trigger if exists fv_notify_report on public.content_reports;
drop function if exists public.fv_notify_report();

create or replace function public.fv_send_report_email(p_id bigint, p_evidence text)
returns void language plpgsql security definer set search_path = public as $$
declare
  k text;
  r public.content_reports;
  who text;
  grp text;
  body jsonb;
begin
  select decrypted_secret into k from vault.decrypted_secrets
    where name = 'resend_api_key' limit 1;
  if k is null then return; end if;
  select * into r from public.content_reports where id = p_id;
  select name into grp from public.groups where id = r.group_id;
  if r.reported_user_id is null then
    who := 'il gruppo (nome o foto)';
  else
    select username into who from public.profiles where user_id = r.reported_user_id;
    who := 'il membro «' || coalesce(who, '(senza nome utente)') || '» ('
      || r.reported_user_id || ')';
  end if;
  body := jsonb_build_object(
    'from', 'BudgetBase <noreply@budgetbase.it>',
    'to', 'support@budgetbase.it',
    'subject', 'Segnalazione n. ' || p_id,
    'text', 'Segnalato ' || who || ' nel gruppo «' || coalesce(grp, '?')
      || '» (' || r.group_id || ').' || chr(10) || chr(10)
      || case when p_evidence is null
           then 'Nessuna foto allegata (chi segnala non ne vedeva una).'
           else 'In allegato la foto come la vede chi ha segnalato: cancellare'
             || ' questa email a segnalazione chiusa.' end
      || chr(10) || chr(10)
      || 'Procedura: docs/procedure-privacy.md, «Segnalazioni».'
  );
  if p_evidence is not null then
    body := body || jsonb_build_object('attachments', jsonb_build_array(
      jsonb_build_object(
        'filename', 'foto-segnalata.'
          || case when p_evidence like 'data:image/png%' then 'png'
                  when p_evidence like 'data:image/webp%' then 'webp' else 'jpg' end,
        'content', split_part(p_evidence, ',', 2))));
  end if;
  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || k,
                                  'Content-Type', 'application/json'),
    body := body
  );
end $$;
revoke execute on function public.fv_send_report_email(bigint, text)
  from public, anon, authenticated;

drop function if exists public.fv_report_content(uuid, uuid);
create or replace function public.fv_report_content(
  p_group_id uuid, p_user uuid, p_evidence text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  rid bigint;
begin
  if not public.fv_is_group_member(p_group_id, auth.uid()) then
    raise exception 'not a member';
  end if;
  if p_user is not null then
    if p_user = auth.uid() then raise exception 'cannot report self'; end if;
    if not public.fv_is_group_member(p_group_id, p_user) then
      raise exception 'not a member';
    end if;
  end if;
  -- Solo un'immagine piccola (le foto profilo e di gruppo lo sono già).
  if p_evidence is not null and (p_evidence !~ '^data:image/(jpeg|png|webp);base64,'
      or length(p_evidence) > 600000) then
    raise exception 'invalid evidence';
  end if;
  if (select count(*) from public.content_reports
      where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many reports';
  end if;
  insert into public.content_reports (reporter_id, group_id, reported_user_id)
  values (auth.uid(), p_group_id, p_user)
  returning id into rid;
  perform public.fv_send_report_email(rid, p_evidence);
end $$;
revoke execute on function public.fv_report_content(uuid, uuid, text) from public, anon;
grant execute on function public.fv_report_content(uuid, uuid, text) to authenticated;
