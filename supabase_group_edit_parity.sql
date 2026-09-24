-- =============================================================================
-- supabase_group_edit_parity.sql
-- Sul conto di un altro membro, col permesso di modifica, si fa quello che si
-- fa sul proprio.
-- =============================================================================
-- Fino a qui un co-membro poteva solo AGGIUNGERE un movimento (senza fornitore,
-- senza verifica, senza pianificato) ed ELIMINARLO. Niente modifica: la vecchia
-- `fv_group_update_transaction` era stata eliminata perché scriveva l'importo in
-- chiaro e copiava `vendors.name` — cifrato con la chiave PERSONALE del
-- proprietario — dentro una riga che si apre con la chiave del CONTO.
--
-- Qui si rifà tutto con la regola di sempre: **il server sa CHI può scrivere,
-- il client cifra COSA**. Ogni testo e ogni importo arrivano già chiusi con la
-- chiave del conto, che chi ha il permesso di modifica possiede.
--
-- Cosa aggiunge:
--   1. esclusioni per FORNITORE, gemelle di quelle per categoria (nascondere un
--      fornitore nasconde anche i suoi movimenti);
--   2. l'elenco dei fornitori del proprietario per un conto modificabile, e i
--      loro nomi nel dizionario di gruppo;
--   3. aggiunta con fornitore, verifica, pianificato e occorrenza di ricorrente;
--   4. MODIFICA di un movimento altrui (tutto cifrato dal client);
--   5. creazione al volo di una categoria o di un fornitore nei dati del
--      proprietario: il nome resta VUOTO finché il suo telefono non lo richiude
--      con la sua chiave (adozione), e intanto il gruppo lo legge dal dizionario;
--   6. i ricorrenti sul conto altrui: regola, modifica, eliminazione, e le
--      occorrenze che può generare CHIUNQUE abbia il permesso di modifica —
--      così un abbonamento compare anche se il proprietario non apre l'app.
--
-- Additiva e idempotente. Le funzioni con firma cambiata si eliminano prima:
-- in Postgres due firme convivono come sovraccarichi e PostgREST non saprebbe
-- quale scegliere.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Esclusioni per fornitore
-- -----------------------------------------------------------------------------
create table if not exists public.group_share_vendor_exclusions (
  share_id uuid not null references public.group_shares(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  primary key (share_id, vendor_id)
);
alter table public.group_share_vendor_exclusions enable row level security;

drop policy if exists "gsve select own" on public.group_share_vendor_exclusions;
create policy "gsve select own" on public.group_share_vendor_exclusions for select to authenticated
  using (exists (select 1 from public.group_shares s where s.id = share_id and s.owner_user_id = auth.uid()));
drop policy if exists "gsve insert own" on public.group_share_vendor_exclusions;
create policy "gsve insert own" on public.group_share_vendor_exclusions for insert to authenticated
  with check (exists (select 1 from public.group_shares s where s.id = share_id and s.owner_user_id = auth.uid()));
drop policy if exists "gsve delete own" on public.group_share_vendor_exclusions;
create policy "gsve delete own" on public.group_share_vendor_exclusions for delete to authenticated
  using (exists (select 1 from public.group_shares s where s.id = share_id and s.owner_user_id = auth.uid()));

-- Come la gemella delle categorie: il proprietario vede subito, anche dall'altro
-- suo dispositivo, cosa ha nascosto.
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'group_share_vendor_exclusions'
  ) then
    alter publication supabase_realtime add table public.group_share_vendor_exclusions;
  end if;
end $$;

-- Gemella di `fv_category_allowed`: vero se il fornitore è del proprietario e
-- non è nascosto dalla condivisione che copre quel conto.
create or replace function public.fv_vendor_allowed(
  p_group_id uuid, p_owner uuid, p_account uuid, p_vendor uuid
) returns boolean language sql stable security definer set search_path = public as $$
  select p_vendor is null
    or (
      exists (select 1 from public.vendors v where v.id = p_vendor and v.user_id = p_owner)
      and not exists (
        select 1 from public.group_shares gs
        join public.group_share_vendor_exclusions e on e.share_id = gs.id
        where gs.group_id = p_group_id and gs.owner_user_id = p_owner
          and (gs.scope = 'all' or (gs.scope = 'account' and gs.account_id = p_account))
          and e.vendor_id = p_vendor
      )
    );
$$;

-- -----------------------------------------------------------------------------
-- 2. Cosa vede il gruppo: un fornitore nascosto nasconde i suoi movimenti
-- -----------------------------------------------------------------------------
-- Stessa regola delle categorie. Da qui dipendono a cascata gli elenchi di
-- categorie e fornitori del gruppo, che si ricavano dai movimenti visibili.
create or replace function public.fv_group_transactions(p_group_id uuid)
returns setof public.transactions language sql stable security definer set search_path = public as $$
  select t.* from public.transactions t
  where public.fv_is_group_member(p_group_id, auth.uid())
    and t.user_id <> auth.uid()
    and public.fv_is_group_member(p_group_id, t.user_id)
    and public.fv_account_shared(p_group_id, t.user_id, t.account_id)
    and public.fv_category_allowed(p_group_id, t.user_id, t.account_id, t.category_id)
    and public.fv_vendor_allowed(p_group_id, t.user_id, t.account_id, t.vendor_id);
$$;

-- Fornitori del PROPRIETARIO di un conto che posso modificare: l'elenco da cui
-- scelgo quando aggiungo un movimento sul suo conto. Gemella di
-- `fv_group_account_categories`.
create or replace function public.fv_group_account_vendors(p_group_id uuid, p_account_id uuid)
returns setof public.vendors language sql stable security definer set search_path = public as $$
  select v.* from public.vendors v
  join public.accounts a on a.id = p_account_id
  where v.user_id = a.user_id
    and public.fv_can_edit_account(p_group_id, a.user_id, p_account_id)
    and public.fv_vendor_allowed(p_group_id, a.user_id, p_account_id, v.id);
$$;

-- -----------------------------------------------------------------------------
-- 3. Il dizionario: anche i nomi dei fornitori sceglibili
-- -----------------------------------------------------------------------------
-- Come le categorie (supabase_group_labels_editable.sql): chi può scrivere su
-- un mio conto deve leggere i nomi di ciò che gli metto davanti da scegliere.
create or replace function public.fv_my_shared_label_ids(p_group_id uuid)
returns table (kind text, entity_id uuid)
language sql stable security definer set search_path = public as $$
  with mine as (
    select gs.scope, gs.account_id, gs.portfolio_id, gs.permission
    from public.group_shares gs
    where gs.group_id = p_group_id and gs.owner_user_id = auth.uid()
  ),
  tutto as (select exists (select 1 from mine where scope = 'all') as si),
  acc as (
    select a.id from public.accounts a
    where a.user_id = auth.uid()
      and ((select si from tutto)
           or a.id in (select account_id from mine where account_id is not null))
  ),
  -- I miei conti che gli altri possono MODIFICARE.
  acc_edit as (
    select a.id from public.accounts a
    where a.user_id = auth.uid()
      and exists (
        select 1 from mine m
        where m.permission = 'edit'
          and (m.scope = 'all' or (m.scope = 'account' and m.account_id = a.id))
      )
  ),
  pf as (
    select p.id from public.investment_portfolios p
    where p.user_id = auth.uid()
      and ((select si from tutto)
           or p.id in (select portfolio_id from mine where portfolio_id is not null))
  ),
  -- Solo i movimenti che il gruppo vede davvero.
  cat as (
    select distinct t.category_id as id
    from public.transactions t
    where t.user_id = auth.uid()
      and t.account_id in (select id from acc)
      and t.category_id is not null
      and public.fv_category_allowed(p_group_id, auth.uid(), t.account_id, t.category_id)
      and public.fv_vendor_allowed(p_group_id, auth.uid(), t.account_id, t.vendor_id)
  )
  select 'account'::text, id from acc
  union select 'portfolio'::text, id from pf
  union select 'category'::text, id from cat
  union select 'category'::text, c.parent_id
    from public.categories c
    where c.user_id = auth.uid()
      and c.parent_id is not null
      and c.id in (select id from cat)
  -- Le categorie sceglibili sui conti modificabili.
  union select 'category'::text, c.id
    from public.categories c
    where c.user_id = auth.uid()
      and exists (
        select 1 from acc_edit ae
        where public.fv_category_allowed(p_group_id, auth.uid(), ae.id, c.id)
      )
  -- 🔴 E i FORNITORI sceglibili sugli stessi conti: senza il nome, un elenco di
  --    fornitori non si può usare.
  union select 'vendor'::text, v.id
    from public.vendors v
    where v.user_id = auth.uid()
      and exists (
        select 1 from acc_edit ae
        where public.fv_vendor_allowed(p_group_id, auth.uid(), ae.id, v.id)
      )
  union select 'vendor'::text, t.vendor_id from public.transactions t
    where t.user_id = auth.uid() and t.account_id in (select id from acc)
      and t.vendor_id is not null
      and public.fv_category_allowed(p_group_id, auth.uid(), t.account_id, t.category_id)
      and public.fv_vendor_allowed(p_group_id, auth.uid(), t.account_id, t.vendor_id)
  union select 'asset'::text, it.asset_id from public.investment_transactions it
    where it.user_id = auth.uid() and it.portfolio_id in (select id from pf)
      and it.asset_id is not null;
$$;

-- -----------------------------------------------------------------------------
-- 4. Un fornitore SENZA NOME è possibile (creazione in attesa di adozione)
-- -----------------------------------------------------------------------------
-- Il nome di un fornitore creato da un co-membro resta vuoto finché il telefono
-- del proprietario non lo richiude con la sua chiave. L'unicità del nome non
-- deve impedirne due in attesa insieme — e sul cifrato non significa comunque
-- niente, visto che due involucri dello stesso nome sono sempre diversi.
drop index if exists public.vendors_name_unique_per_user;
create unique index if not exists vendors_name_unique_per_user
  on public.vendors (user_id, lower(name)) where name <> '';

-- -----------------------------------------------------------------------------
-- 5. Aggiungere un movimento sul conto di un altro
-- -----------------------------------------------------------------------------
-- ⚠️ `p_amount`, `p_notes` e `p_vendor` arrivano GIÀ CIFRATI con la chiave del
-- conto: il server non deve poterli leggere. `p_vendor` è il nome
-- denormalizzato — NON si copia più da `vendors.name`, che è chiuso con la
-- chiave personale del proprietario e produrrebbe una riga che nemmeno lui
-- riesce ad aprire.
drop function if exists public.fv_group_add_transaction(uuid, uuid, text, numeric, date, uuid, uuid, text);
drop function if exists public.fv_group_add_transaction(uuid, uuid, text, text, date, uuid, uuid, text);
create or replace function public.fv_group_add_transaction(
  p_group_id uuid, p_account_id uuid, p_kind text, p_amount text, p_date date,
  p_category_id uuid default null, p_vendor_id uuid default null, p_notes text default null,
  p_vendor text default null, p_checked boolean default false,
  p_planned boolean default false, p_series_id uuid default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare owner uuid; new_id uuid := gen_random_uuid();
begin
  select user_id into owner from public.accounts where id = p_account_id;
  if owner is null then raise exception 'account not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, p_account_id) then
    raise exception 'no edit permission'; end if;
  if not public.fv_category_allowed(p_group_id, owner, p_account_id, p_category_id) then
    raise exception 'category not allowed'; end if;
  if not public.fv_vendor_allowed(p_group_id, owner, p_account_id, p_vendor_id) then
    raise exception 'vendor not allowed'; end if;
  -- La serie deve essere una regola DI QUESTO CONTO: con un id qualunque si
  -- appiccicherebbe il movimento alla serie di qualcun altro.
  if p_series_id is not null and not exists (
    select 1 from public.recurring_rules r
    where r.id = p_series_id and r.user_id = owner and r.account_id = p_account_id
  ) then raise exception 'series not allowed'; end if;
  -- Un'occorrenza di un ricorrente esiste UNA volta sola: ora che a generarla
  -- può essere il telefono di chiunque abbia il permesso, due app possono
  -- arrivarci insieme. Chi arriva secondo non crea un doppione e non fallisce.
  if p_series_id is not null and exists (
    select 1 from public.transactions t
    where t.user_id = owner and t.series_id = p_series_id and t.date = p_date
  ) then
    return null;
  end if;
  insert into public.transactions
    (id, user_id, account_id, kind, amount, date, category_id, vendor_id, vendor,
     notes, checked, planned, series_id, updated_at)
  values
    (new_id, owner, p_account_id, p_kind, p_amount, p_date, p_category_id, p_vendor_id,
     p_vendor, p_notes, coalesce(p_checked, false), coalesce(p_planned, false),
     p_series_id, now());
  return new_id;
exception when unique_violation then
  -- L'altra app è arrivata nello stesso istante: l'occorrenza c'è già.
  return null;
end $$;

-- -----------------------------------------------------------------------------
-- 6. Modificare un movimento sul conto di un altro
-- -----------------------------------------------------------------------------
-- Tutto cifrato dal client, come sopra. `p_account_id` permette di spostare il
-- movimento su un altro conto DELLO STESSO proprietario che posso modificare:
-- è il client a ricifrare importo, nota e fornitore con la chiave del conto
-- nuovo, perché una riga spostata e non ricifrata non la riapre più nessuno.
drop function if exists public.fv_group_update_transaction(uuid, uuid, text, numeric, date, uuid, uuid, text);
create or replace function public.fv_group_update_transaction(
  p_group_id uuid, p_tx_id uuid, p_kind text, p_amount text, p_date date,
  p_category_id uuid default null, p_vendor_id uuid default null, p_notes text default null,
  p_vendor text default null, p_checked boolean default null, p_account_id uuid default null
) returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; acct uuid;
begin
  select user_id, account_id into owner, acct from public.transactions where id = p_tx_id;
  if owner is null then raise exception 'transaction not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, acct) then
    raise exception 'no edit permission'; end if;
  if p_account_id is not null and p_account_id <> acct then
    if not exists (
      select 1 from public.accounts a where a.id = p_account_id and a.user_id = owner
    ) then raise exception 'account not allowed'; end if;
    if not public.fv_can_edit_account(p_group_id, owner, p_account_id) then
      raise exception 'no edit permission'; end if;
    acct := p_account_id;
  end if;
  if not public.fv_category_allowed(p_group_id, owner, acct, p_category_id) then
    raise exception 'category not allowed'; end if;
  if not public.fv_vendor_allowed(p_group_id, owner, acct, p_vendor_id) then
    raise exception 'vendor not allowed'; end if;
  update public.transactions set
    account_id = acct,
    kind = p_kind, amount = p_amount, date = p_date, category_id = p_category_id,
    vendor_id = p_vendor_id, vendor = p_vendor, notes = p_notes,
    checked = coalesce(p_checked, checked),
    updated_at = now()
  where id = p_tx_id;
end $$;

-- -----------------------------------------------------------------------------
-- 7. Creare al volo una categoria o un fornitore nei dati del proprietario
-- -----------------------------------------------------------------------------
-- 🔴 Il NOME non può nascere qui: è chiuso con la chiave personale del
-- proprietario, che nessun altro ha (ed è il senso della cifratura
-- end-to-end). La riga nasce **senza nome** nei suoi dati, e il nome vive nel
-- dizionario di gruppo, cifrato con la chiave di GRUPPO: il co-membro lo legge
-- subito, e il telefono del proprietario lo «adotta» alla prima apertura,
-- richiudendolo con la sua chiave. Una riga senza nome non rompe niente: la
-- cifratura salta le stringhe vuote.
create or replace function public.fv_group_create_category(
  p_group_id uuid, p_account_id uuid, p_id uuid, p_kind text, p_name_enc text,
  p_parent_id uuid default null, p_color text default null, p_icon text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select user_id into owner from public.accounts where id = p_account_id;
  if owner is null then raise exception 'account not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, p_account_id) then
    raise exception 'no edit permission'; end if;
  if p_kind not in ('income', 'expense') then raise exception 'bad kind'; end if;
  if p_parent_id is not null and not exists (
    select 1 from public.categories c where c.id = p_parent_id and c.user_id = owner
      and c.parent_id is null
  ) then raise exception 'parent not allowed'; end if;
  insert into public.categories (id, user_id, name, kind, parent_id, color, icon, updated_at)
  values (p_id, owner, '', p_kind, p_parent_id, p_color, p_icon, now());
  insert into public.group_labels (group_id, kind, entity_id, owner_user_id, label_enc)
  values (p_group_id, 'category', p_id, owner, p_name_enc)
  on conflict (group_id, kind, entity_id)
    do update set label_enc = excluded.label_enc, updated_at = now();
  return p_id;
end $$;

create or replace function public.fv_group_create_vendor(
  p_group_id uuid, p_account_id uuid, p_id uuid, p_name_enc text,
  p_color text default null, p_icon text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select user_id into owner from public.accounts where id = p_account_id;
  if owner is null then raise exception 'account not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, p_account_id) then
    raise exception 'no edit permission'; end if;
  insert into public.vendors (id, user_id, name, color, icon, is_system, updated_at)
  values (p_id, owner, '', p_color, p_icon, false, now());
  insert into public.group_labels (group_id, kind, entity_id, owner_user_id, label_enc)
  values (p_group_id, 'vendor', p_id, owner, p_name_enc)
  on conflict (group_id, kind, entity_id)
    do update set label_enc = excluded.label_enc, updated_at = now();
  return p_id;
end $$;

-- -----------------------------------------------------------------------------
-- 8. I ricorrenti sul conto di un altro
-- -----------------------------------------------------------------------------
-- La REGOLA vive nei dati del proprietario (importo, nota e fornitore cifrati
-- con la chiave del conto, che chi modifica possiede). Le occorrenze le scrive
-- `fv_group_add_transaction` con `p_series_id`: le genera il telefono di
-- CHIUNQUE abbia il permesso di modifica, così un abbonamento compare anche se
-- il proprietario non apre l'app per settimane.
create or replace function public.fv_group_recurring_rules(p_group_id uuid)
returns setof public.recurring_rules language sql stable security definer set search_path = public as $$
  select r.* from public.recurring_rules r
  where public.fv_is_group_member(p_group_id, auth.uid())
    and r.user_id <> auth.uid()
    and public.fv_is_group_member(p_group_id, r.user_id)
    and public.fv_account_shared(p_group_id, r.user_id, r.account_id)
    and public.fv_category_allowed(p_group_id, r.user_id, r.account_id, r.category_id)
    and public.fv_vendor_allowed(p_group_id, r.user_id, r.account_id, r.vendor_id);
$$;

create or replace function public.fv_group_add_recurring_rule(
  p_group_id uuid, p_account_id uuid, p_id uuid, p_kind text, p_amount text,
  p_frequency text, p_start_date date, p_end_date date default null,
  p_category_id uuid default null, p_vendor_id uuid default null,
  p_vendor text default null, p_notes text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  select user_id into owner from public.accounts where id = p_account_id;
  if owner is null then raise exception 'account not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, p_account_id) then
    raise exception 'no edit permission'; end if;
  if not public.fv_category_allowed(p_group_id, owner, p_account_id, p_category_id) then
    raise exception 'category not allowed'; end if;
  if not public.fv_vendor_allowed(p_group_id, owner, p_account_id, p_vendor_id) then
    raise exception 'vendor not allowed'; end if;
  insert into public.recurring_rules
    (id, user_id, account_id, kind, amount, category_id, vendor_id, vendor, notes,
     frequency, start_date, end_date, active, updated_at)
  values
    (p_id, owner, p_account_id, p_kind, p_amount, p_category_id, p_vendor_id,
     coalesce(p_vendor, ''), coalesce(p_notes, ''), p_frequency, p_start_date,
     p_end_date, true, now());
  return p_id;
end $$;

create or replace function public.fv_group_update_recurring_rule(
  p_group_id uuid, p_rule_id uuid, p_kind text, p_amount text,
  p_frequency text, p_start_date date, p_end_date date default null,
  p_category_id uuid default null, p_vendor_id uuid default null,
  p_vendor text default null, p_notes text default null, p_active boolean default null
) returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; acct uuid;
begin
  select user_id, account_id into owner, acct from public.recurring_rules where id = p_rule_id;
  if owner is null then raise exception 'rule not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, acct) then
    raise exception 'no edit permission'; end if;
  if not public.fv_category_allowed(p_group_id, owner, acct, p_category_id) then
    raise exception 'category not allowed'; end if;
  if not public.fv_vendor_allowed(p_group_id, owner, acct, p_vendor_id) then
    raise exception 'vendor not allowed'; end if;
  update public.recurring_rules set
    kind = p_kind, amount = p_amount, frequency = p_frequency,
    start_date = p_start_date, end_date = p_end_date,
    category_id = p_category_id, vendor_id = p_vendor_id,
    vendor = coalesce(p_vendor, ''), notes = coalesce(p_notes, ''),
    active = coalesce(p_active, active), updated_at = now()
  where id = p_rule_id;
end $$;

create or replace function public.fv_group_delete_recurring_rule(
  p_group_id uuid, p_rule_id uuid
) returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; acct uuid;
begin
  select user_id, account_id into owner, acct from public.recurring_rules where id = p_rule_id;
  if owner is null then return; end if;
  if not public.fv_can_edit_account(p_group_id, owner, acct) then
    raise exception 'no edit permission'; end if;
  -- Come sui propri: i movimenti già nati sono spese avvenute e restano, solo
  -- scollegati dalla regola che li ha creati.
  update public.transactions set series_id = null, updated_at = now()
  where user_id = owner and series_id = p_rule_id;
  delete from public.recurring_rules where id = p_rule_id;
end $$;

-- -----------------------------------------------------------------------------
-- 9. Privilegi
-- -----------------------------------------------------------------------------
-- ⚠️ In Postgres una funzione ricreata nasce con EXECUTE a PUBLIC: dopo ogni
-- `create function` i privilegi si rimettono a mano (vedi
-- supabase_rpc_execute_hardening.sql).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'fv_vendor_allowed', 'fv_group_transactions', 'fv_group_account_vendors',
      'fv_my_shared_label_ids', 'fv_group_add_transaction', 'fv_group_update_transaction',
      'fv_group_create_category', 'fv_group_create_vendor', 'fv_group_recurring_rules',
      'fv_group_add_recurring_rule', 'fv_group_update_recurring_rule',
      'fv_group_delete_recurring_rule'
    )
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- =============================================================================
-- VERIFICHE — da lanciare SEPARATAMENTE dalle `create function` qui sopra:
-- sollevano un'eccezione per riportare l'esito, e nella stessa transazione il
-- rollback si porterebbe via anche le funzioni. Solo conteggi, mai un nome.
-- =============================================================================

-- 1) Nessuna `fv_*` eseguibile da anon o PUBLIC. Atteso: «aperte: 0».
--
-- do $$
-- declare n int;
-- begin
--   select count(*) into n
--   from pg_proc p join pg_namespace n2 on n2.oid = p.pronamespace
--   where n2.nspname = 'public' and p.proname like 'fv\_%' and p.proname <> 'fv_lww_guard'
--     and (has_function_privilege('anon', p.oid, 'EXECUTE')
--          or has_function_privilege('public', p.oid, 'EXECUTE'));
--   raise exception 'aperte: %', n;
-- end $$;

-- 2) Un solo sovraccarico per ognuna delle funzioni rifatte: due firme e
--    PostgREST non sa quale scegliere. Atteso: «doppie: 0».
--
-- do $$
-- declare n int;
-- begin
--   select count(*) into n from (
--     select p.proname from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
--     where ns.nspname = 'public'
--       and p.proname in ('fv_group_add_transaction', 'fv_group_update_transaction')
--     group by p.proname having count(*) > 1
--   ) x;
--   raise exception 'doppie: %', n;
-- end $$;

-- 3) I fornitori sceglibili su un conto modificabile hanno un nome nel
--    dizionario del proprietario. Atteso: «mancanti: 0» dopo che il
--    proprietario ha aperto l'app.
--
-- do $$
-- declare r record; mancanti int := 0; n int;
-- begin
--   for r in select distinct gs.group_id, gs.owner_user_id
--              from public.group_shares gs where gs.permission = 'edit' loop
--     perform set_config('request.jwt.claims',
--       json_build_object('sub', r.owner_user_id, 'role', 'authenticated')::text, true);
--     select count(distinct v.id) into n
--       from public.group_shares gs
--       join public.accounts a on a.user_id = gs.owner_user_id
--        and (gs.scope = 'all' or (gs.scope = 'account' and gs.account_id = a.id))
--       join public.vendors v on v.user_id = a.user_id
--      where gs.group_id = r.group_id and gs.owner_user_id = r.owner_user_id
--        and gs.permission = 'edit'
--        and public.fv_vendor_allowed(r.group_id, a.user_id, a.id, v.id)
--        and not exists (select 1 from public.fv_my_shared_label_ids(r.group_id) f
--                         where f.kind = 'vendor' and f.entity_id = v.id);
--     mancanti := mancanti + n;
--   end loop;
--   raise exception 'mancanti: %', mancanti;
-- end $$;
