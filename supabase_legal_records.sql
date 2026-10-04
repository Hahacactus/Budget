-- =============================================================================
-- supabase_legal_records.sql — prova dell'accettazione dei Termini e
-- segnalazioni nei gruppi (revisione legale del 3 ottobre 2026).
-- =============================================================================
-- Due registri SOLO IN AGGIUNTA: l'utente scrive, nessuno modifica né
-- cancella (si cancellano con l'account, per la cascata). Non sono dati
-- dell'app: niente `fv_lww_guard`, niente Realtime, niente cifratura (non
-- contengono testi dell'utente, solo id, una versione e un'ora).
-- Idempotente: si può rilanciare.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Accettazione dei Termini
-- -----------------------------------------------------------------------------
-- Prima l'accettazione stava solo sul dispositivo: dopo una reinstallazione,
-- o in una contestazione, non c'era modo di dimostrarla. `terms_version` è
-- `TERMS_VERSION` di `src/components/legal/legal-meta.ts`.
create table if not exists public.terms_acceptances (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null check (length(terms_version) between 1 and 40),
  -- Approvazione specifica delle clausole elencate nei Termini (artt. 1341 e
  -- 1342 c.c.): casella separata, quindi colonna separata.
  clauses_approved boolean not null,
  -- 'signup' = dal modulo di registrazione (via trigger, vedi sotto);
  -- 'update' = dalla richiesta di riaccettazione dopo un cambio sostanziale.
  source text not null check (source in ('signup', 'update')),
  -- L'ora del SERVER: quella del telefono si può spostare a mano.
  accepted_at timestamptz not null default now()
);
create index if not exists terms_acceptances_user_idx
  on public.terms_acceptances (user_id, terms_version);

alter table public.terms_acceptances enable row level security;
drop policy if exists terms_acceptances_select on public.terms_acceptances;
create policy terms_acceptances_select on public.terms_acceptances
  for select to authenticated using (user_id = auth.uid());
drop policy if exists terms_acceptances_insert on public.terms_acceptances;
create policy terms_acceptances_insert on public.terms_acceptances
  for insert to authenticated
  with check (user_id = auth.uid() and source = 'update' and clauses_approved);
-- Nessuna policy di update/delete: un registro che l'utente può riscrivere
-- non prova niente.
revoke update, delete on public.terms_acceptances from anon, authenticated;

-- Alla registrazione la sessione può non esserci ancora (conferma email
-- attiva), quindi l'app non potrebbe scrivere la riga: la versione accettata
-- viaggia nei metadati di `signUp` e la riga la scrive questo trigger, nello
-- stesso istante in cui nasce l'utente.
create or replace function public.fv_record_signup_terms()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data ? 'terms_version' then
    insert into public.terms_acceptances (user_id, terms_version, clauses_approved, source)
    values (
      new.id,
      left(new.raw_user_meta_data ->> 'terms_version', 40),
      coalesce((new.raw_user_meta_data ->> 'clauses_approved')::boolean, false),
      'signup'
    );
  end if;
  return new;
end $$;
revoke execute on function public.fv_record_signup_terms() from public, anon, authenticated;

drop trigger if exists fv_record_signup_terms on auth.users;
create trigger fv_record_signup_terms
  after insert on auth.users
  for each row execute function public.fv_record_signup_terms();

-- -----------------------------------------------------------------------------
-- 2) Segnalazioni nei gruppi (App Store Guideline 1.2)
-- -----------------------------------------------------------------------------
-- Nome utente, foto e nome del gruppo li vedono altri utenti: Apple chiede un
-- modo, DENTRO l'app, di segnalarli. Chi segnala non sceglie testi liberi
-- (sarebbe un altro contenuto da moderare): solo chi e in quale gruppo.
create table if not exists public.content_reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  -- null = la segnalazione riguarda il gruppo (nome o foto), non un membro.
  reported_user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
create index if not exists content_reports_reporter_idx
  on public.content_reports (reporter_id, created_at);

alter table public.content_reports enable row level security;
-- Nessuna policy: si scrive solo da `fv_report_content`, si legge solo dal
-- pannello di Supabase (procedura in docs/procedure-privacy.md).
revoke all on public.content_reports from anon, authenticated;

create or replace function public.fv_report_content(p_group_id uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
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
  -- Tetto contro l'abuso: le segnalazioni arrivano per email al Titolare.
  if (select count(*) from public.content_reports
      where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many reports';
  end if;
  insert into public.content_reports (reporter_id, group_id, reported_user_id)
  values (auth.uid(), p_group_id, p_user);
end $$;
revoke execute on function public.fv_report_content(uuid, uuid) from public, anon;
grant execute on function public.fv_report_content(uuid, uuid) to authenticated;

-- Avviso per email al Titolare, che deve rispondere in fretta (Apple). Parte
-- da Resend con la chiave che l'UTENTE mette nel Vault:
--   select vault.create_secret('re_…', 'resend_api_key');
-- Senza chiave la segnalazione si registra lo stesso e la mail non parte.
-- Nel testo solo ciò che è già in chiaro sul server: nome utente e nome del
-- gruppo (la foto è cifrata, il Titolare non la vede: si toglie a richiesta).
create extension if not exists pg_net;

create or replace function public.fv_notify_report()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  k text;
  who text;
  grp text;
begin
  select decrypted_secret into k from vault.decrypted_secrets
    where name = 'resend_api_key' limit 1;
  if k is null then return new; end if;
  select name into grp from public.groups where id = new.group_id;
  if new.reported_user_id is null then
    who := 'il gruppo (nome o foto)';
  else
    select coalesce(username, '(senza nome utente)') into who
      from public.profiles where user_id = new.reported_user_id;
    who := 'il membro «' || coalesce(who, '(senza nome utente)') || '» ('
      || new.reported_user_id || ')';
  end if;
  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || k,
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'from', 'BudgetBase <noreply@budgetbase.it>',
      'to', 'support@budgetbase.it',
      'subject', 'Segnalazione n. ' || new.id,
      'text', 'Segnalato ' || who || ' nel gruppo «' || coalesce(grp, '?')
        || '» (' || new.group_id || ').' || chr(10) || chr(10)
        || 'Da gestire entro 24 ore: docs/procedure-privacy.md, «Segnalazioni».'
    )
  );
  return new;
end $$;
revoke execute on function public.fv_notify_report() from public, anon, authenticated;

drop trigger if exists fv_notify_report on public.content_reports;
create trigger fv_notify_report
  after insert on public.content_reports
  for each row execute function public.fv_notify_report();
