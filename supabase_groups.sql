-- =============================================================================
-- supabase_groups.sql — Fase 3: Collegamenti account (famiglia) — TAPPA 0
-- =============================================================================
-- Fondamenta: tabelle + RLS strict + funzioni di membership + funzioni di
-- accesso ai dati CONDIVISI (Approccio B).
--
-- Approccio B: le RLS delle tabelle DATI (accounts/transactions/…) restano
-- INVARIATE e strict (`user_id = auth.uid()`) → il flusso "dati miei" e il sync
-- offline-first non cambiano. L'accesso ai dati CONDIVISI passa da funzioni
-- `security definer` che applicano ESATTAMENTE le regole di sharing (conto
-- condiviso col gruppo ∧ categoria non esclusa ∧ io sono membro).
--
-- Additivo e IDEMPOTENTE. Sicuro da rilanciare.
-- =============================================================================

-- --- Tabelle -----------------------------------------------------------------
create table if not exists public.groups (
  id uuid primary key,
  name text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  invite_code text unique not null,
  invite_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.group_shares (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  owner_user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  scope text not null check (scope in ('all','account','portfolio')),
  account_id uuid references public.accounts(id) on delete cascade,
  portfolio_id uuid references public.investment_portfolios(id) on delete cascade,
  permission text not null default 'view' check (permission in ('view','edit')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (scope = 'all'       and account_id is null and portfolio_id is null) or
    (scope = 'account'   and account_id is not null and portfolio_id is null) or
    (scope = 'portfolio' and portfolio_id is not null and account_id is null)
  )
);

create table if not exists public.group_share_category_exclusions (
  share_id uuid not null references public.group_shares(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (share_id, category_id)
);

-- --- Indici ------------------------------------------------------------------
create index if not exists idx_group_members_user  on public.group_members (user_id);
create index if not exists idx_group_members_group on public.group_members (group_id);
create index if not exists idx_group_shares_group_owner on public.group_shares (group_id, owner_user_id);
create index if not exists idx_group_shares_account on public.group_shares (account_id);
create index if not exists idx_group_shares_portfolio on public.group_shares (portfolio_id);

-- --- Helper membership (SECURITY DEFINER per evitare ricorsione RLS) ----------
create or replace function public.fv_is_group_member(p_group_id uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id and user_id = p_user
  );
$$;

-- =============================================================================
-- RLS sulle nuove tabelle (le mutazioni di membership passano dalle funzioni
-- sotto, così restano controllate). Qui: SELECT per i membri, gestione delle
-- proprie condivisioni.
-- =============================================================================
alter table public.groups                          enable row level security;
alter table public.group_members                   enable row level security;
alter table public.group_shares                    enable row level security;
alter table public.group_share_category_exclusions enable row level security;

-- Idempotenza: drop policy prima di ricrearle
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
    where schemaname='public' and tablename in
      ('groups','group_members','group_shares','group_share_category_exclusions')
  loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- groups: vedo i gruppi di cui sono membro. Creazione/gestione via funzioni.
create policy "grp select" on public.groups for select to authenticated
  using (public.fv_is_group_member(id, auth.uid()));

-- group_members: vedo i membri dei miei gruppi. Uscita (self) consentita.
create policy "gm select" on public.group_members for select to authenticated
  using (public.fv_is_group_member(group_id, auth.uid()));
create policy "gm delete self" on public.group_members for delete to authenticated
  using (user_id = auth.uid());

-- group_shares: gestisco SOLO le mie condivisioni, nei gruppi di cui sono membro.
create policy "gs select own" on public.group_shares for select to authenticated
  using (owner_user_id = auth.uid());
create policy "gs insert own" on public.group_shares for insert to authenticated
  with check (owner_user_id = auth.uid() and public.fv_is_group_member(group_id, auth.uid()));
create policy "gs update own" on public.group_shares for update to authenticated
  using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
create policy "gs delete own" on public.group_shares for delete to authenticated
  using (owner_user_id = auth.uid());

-- exclusions: legate alle MIE condivisioni.
create policy "gsce select own" on public.group_share_category_exclusions for select to authenticated
  using (exists (select 1 from public.group_shares s where s.id = share_id and s.owner_user_id = auth.uid()));
create policy "gsce insert own" on public.group_share_category_exclusions for insert to authenticated
  with check (exists (select 1 from public.group_shares s where s.id = share_id and s.owner_user_id = auth.uid()));
create policy "gsce delete own" on public.group_share_category_exclusions for delete to authenticated
  using (exists (select 1 from public.group_shares s where s.id = share_id and s.owner_user_id = auth.uid()));

-- =============================================================================
-- Funzioni di MEMBERSHIP (mutazioni controllate)
-- =============================================================================

-- Crea un gruppo e aggiunge il chiamante come 'owner'. Ritorna la riga gruppo.
create or replace function public.fv_create_group(p_name text)
returns public.groups language plpgsql security definer set search_path = public as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.groups (id, name, created_by, invite_code)
  values (gen_random_uuid(), coalesce(nullif(trim(p_name),''),'Famiglia'), auth.uid(),
          replace(gen_random_uuid()::text, '-', ''))
  returning * into g;
  insert into public.group_members (group_id, user_id, role) values (g.id, auth.uid(), 'owner');
  return g;
end $$;

-- Unisce il chiamante a un gruppo dato il codice invito (se valido/non scaduto).
create or replace function public.fv_join_group(p_code text)
returns public.groups language plpgsql security definer set search_path = public as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into g from public.groups
    where invite_code = p_code
      and (invite_expires_at is null or invite_expires_at > now());
  if g.id is null then raise exception 'invalid invite code'; end if;
  insert into public.group_members (group_id, user_id, role)
    values (g.id, auth.uid(), 'member')
    on conflict (group_id, user_id) do nothing;
  return g;
end $$;

-- Esci da un gruppo (self).
create or replace function public.fv_leave_group(p_group_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.group_members where group_id = p_group_id and user_id = auth.uid();
$$;

-- L'owner rimuove un membro (non se stesso).
create or replace function public.fv_remove_member(p_group_id uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.groups where id = p_group_id and created_by = auth.uid()) then
    raise exception 'only the owner can remove members';
  end if;
  if p_user = auth.uid() then raise exception 'owner cannot remove self'; end if;
  delete from public.group_members where group_id = p_group_id and user_id = p_user;
end $$;

-- L'owner rigenera il codice invito (invalida il precedente).
create or replace function public.fv_regenerate_invite(p_group_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from public.groups where id = p_group_id and created_by = auth.uid()) then
    raise exception 'only the owner can regenerate the invite';
  end if;
  c := replace(gen_random_uuid()::text, '-', '');
  update public.groups set invite_code = c, updated_at = now() where id = p_group_id;
  return c;
end $$;

-- =============================================================================
-- Funzioni di ACCESSO CONDIVISO (READ) — Approccio B.
-- Ogni funzione: (1) richiede che io sia membro del gruppo; (2) ritorna SOLO i
-- dati dei CO-membri effettivamente condivisi (conto condiviso ∧ categoria non
-- esclusa). I MIEI dati NON sono inclusi (li ho già dal path normale).
-- =============================================================================

-- Vero se il proprietario `p_owner` ha condiviso il conto `p_account` col gruppo
-- `p_group` (scope 'all' o 'account'), a prescindere dal permesso (view/edit).
create or replace function public.fv_account_shared(p_group_id uuid, p_owner uuid, p_account uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_shares gs
    where gs.group_id = p_group_id and gs.owner_user_id = p_owner
      and (gs.scope = 'all' or (gs.scope = 'account' and gs.account_id = p_account))
  );
$$;

-- Conti dei co-membri condivisi con me nel gruppo.
create or replace function public.fv_group_accounts(p_group_id uuid)
returns setof public.accounts language sql stable security definer set search_path = public as $$
  select a.* from public.accounts a
  where public.fv_is_group_member(p_group_id, auth.uid())
    and a.user_id <> auth.uid()
    and public.fv_is_group_member(p_group_id, a.user_id)
    and public.fv_account_shared(p_group_id, a.user_id, a.id);
$$;

-- Movimenti dei co-membri condivisi con me (conto condiviso ∧ categoria non esclusa).
create or replace function public.fv_group_transactions(p_group_id uuid)
returns setof public.transactions language sql stable security definer set search_path = public as $$
  select t.* from public.transactions t
  where public.fv_is_group_member(p_group_id, auth.uid())
    and t.user_id <> auth.uid()
    and public.fv_is_group_member(p_group_id, t.user_id)
    and public.fv_account_shared(p_group_id, t.user_id, t.account_id)
    and not exists (
      select 1
      from public.group_shares gs
      join public.group_share_category_exclusions e on e.share_id = gs.id
      where gs.group_id = p_group_id and gs.owner_user_id = t.user_id
        and (gs.scope = 'all' or (gs.scope = 'account' and gs.account_id = t.account_id))
        and e.category_id = t.category_id
    );
$$;

-- Categorie/fornitori: SOLO quelli referenziati dai movimenti EFFETTIVAMENTE
-- visibili (fv_group_transactions). Così una categoria ESCLUSA — che non ha
-- movimenti visibili — non compare affatto (nome incluso). Per le categorie si
-- includono anche i genitori delle categorie referenziate (per l'albero).
create or replace function public.fv_group_categories(p_group_id uuid)
returns setof public.categories language sql stable security definer set search_path = public as $$
  with ref as (
    select distinct category_id as cid
    from public.fv_group_transactions(p_group_id)
    where category_id is not null
  )
  select c.* from public.categories c
  where c.id in (select cid from ref)
     or c.id in (
       select parent_id from public.categories
       where id in (select cid from ref) and parent_id is not null
     );
$$;

create or replace function public.fv_group_vendors(p_group_id uuid)
returns setof public.vendors language sql stable security definer set search_path = public as $$
  select v.* from public.vendors v
  where v.id in (
    select distinct vendor_id
    from public.fv_group_transactions(p_group_id)
    where vendor_id is not null
  );
$$;

-- Membri di un gruppo (con email da auth.users), visibili a chi è nel gruppo.
create or replace function public.fv_group_members(p_group_id uuid)
returns table(user_id uuid, role text, joined_at timestamptz, email text)
language sql stable security definer set search_path = public as $$
  select gm.user_id, gm.role, gm.joined_at, u.email::text
  from public.group_members gm
  join auth.users u on u.id = gm.user_id
  where public.fv_is_group_member(p_group_id, auth.uid());
$$;

-- --- Investimenti condivisi (portafogli) ------------------------------------
-- Un portafoglio è condiviso col gruppo dal proprietario (scope 'all' o 'portfolio').
create or replace function public.fv_portfolio_shared(p_group_id uuid, p_owner uuid, p_portfolio uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.group_shares gs
    where gs.group_id = p_group_id and gs.owner_user_id = p_owner
      and (gs.scope = 'all' or (gs.scope = 'portfolio' and gs.portfolio_id = p_portfolio))
  );
$$;

create or replace function public.fv_group_portfolios(p_group_id uuid)
returns setof public.investment_portfolios language sql stable security definer set search_path = public as $$
  select p.* from public.investment_portfolios p
  where public.fv_is_group_member(p_group_id, auth.uid())
    and p.user_id <> auth.uid()
    and public.fv_is_group_member(p_group_id, p.user_id)
    and public.fv_portfolio_shared(p_group_id, p.user_id, p.id);
$$;

create or replace function public.fv_group_investment_transactions(p_group_id uuid)
returns setof public.investment_transactions language sql stable security definer set search_path = public as $$
  select t.* from public.investment_transactions t
  where public.fv_is_group_member(p_group_id, auth.uid())
    and t.user_id <> auth.uid()
    and public.fv_is_group_member(p_group_id, t.user_id)
    and public.fv_portfolio_shared(p_group_id, t.user_id, t.portfolio_id);
$$;

-- Asset referenziati dalle operazioni condivise (come per categorie: solo i
-- necessari, così un asset non condiviso non trapela).
create or replace function public.fv_group_assets(p_group_id uuid)
returns setof public.investment_assets language sql stable security definer set search_path = public as $$
  select a.* from public.investment_assets a
  where a.id in (
    select distinct asset_id
    from public.fv_group_investment_transactions(p_group_id)
    where asset_id is not null
  );
$$;

-- =============================================================================
-- MODIFICA sui conti condivisi (permesso 'edit'). Un co-membro con permesso
-- 'edit' su un conto può aggiungere/modificare/eliminare movimenti in quel
-- conto. I movimenti restano di proprietà del PROPRIETARIO del conto
-- (user_id = owner), così lo storico resta coerente. Verifica centralizzata
-- in fv_can_edit_account (io ≠ proprietario, entrambi nel gruppo, share 'edit').
-- =============================================================================
create or replace function public.fv_can_edit_account(p_group_id uuid, p_owner uuid, p_account uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and auth.uid() <> p_owner
    and public.fv_is_group_member(p_group_id, auth.uid())
    and public.fv_is_group_member(p_group_id, p_owner)
    and exists (
      select 1 from public.group_shares gs
      where gs.group_id = p_group_id and gs.owner_user_id = p_owner and gs.permission = 'edit'
        and (gs.scope = 'all' or (gs.scope = 'account' and gs.account_id = p_account))
    );
$$;

-- Vero se `p_category` è utilizzabile dal co-membro sul conto condiviso:
-- null oppure (del PROPRIETARIO ∧ NON esclusa dalla share che copre il conto).
-- Senza questa guardia un co-membro poteva vedere/usare le categorie nascoste.
create or replace function public.fv_category_allowed(
  p_group_id uuid, p_owner uuid, p_account uuid, p_category uuid
) returns boolean language sql stable security definer set search_path = public as $$
  select p_category is null
    or (
      exists (
        select 1 from public.categories c
        where c.id = p_category and c.user_id = p_owner
      )
      and not exists (
        select 1 from public.group_shares gs
        join public.group_share_category_exclusions e on e.share_id = gs.id
        where gs.group_id = p_group_id and gs.owner_user_id = p_owner
          and (gs.scope = 'all' or (gs.scope = 'account' and gs.account_id = p_account))
          and e.category_id = p_category
      )
    );
$$;

create or replace function public.fv_group_add_transaction(
  p_group_id uuid, p_account_id uuid, p_kind text, p_amount numeric, p_date date,
  p_category_id uuid default null, p_vendor_id uuid default null, p_notes text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare owner uuid; new_id uuid := gen_random_uuid();
begin
  select user_id into owner from public.accounts where id = p_account_id;
  if owner is null then raise exception 'account not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, p_account_id) then
    raise exception 'no edit permission'; end if;
  -- Categoria: del proprietario e non nascosta. Fornitore: del proprietario.
  if not public.fv_category_allowed(p_group_id, owner, p_account_id, p_category_id) then
    raise exception 'category not allowed'; end if;
  if p_vendor_id is not null and not exists (
    select 1 from public.vendors v where v.id = p_vendor_id and v.user_id = owner
  ) then raise exception 'vendor not allowed'; end if;
  insert into public.transactions
    (id, user_id, account_id, kind, amount, date, category_id, vendor_id, vendor, notes, updated_at)
  values
    (new_id, owner, p_account_id, p_kind, p_amount, p_date, p_category_id, p_vendor_id,
     (select name from public.vendors where id = p_vendor_id), p_notes, now());
  return new_id;
end $$;

create or replace function public.fv_group_update_transaction(
  p_group_id uuid, p_tx_id uuid, p_kind text, p_amount numeric, p_date date,
  p_category_id uuid default null, p_vendor_id uuid default null, p_notes text default null
) returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; acct uuid;
begin
  select user_id, account_id into owner, acct from public.transactions where id = p_tx_id;
  if owner is null then raise exception 'transaction not found'; end if;
  if not public.fv_can_edit_account(p_group_id, owner, acct) then
    raise exception 'no edit permission'; end if;
  if not public.fv_category_allowed(p_group_id, owner, acct, p_category_id) then
    raise exception 'category not allowed'; end if;
  if p_vendor_id is not null and not exists (
    select 1 from public.vendors v where v.id = p_vendor_id and v.user_id = owner
  ) then raise exception 'vendor not allowed'; end if;
  update public.transactions set
    kind = p_kind, amount = p_amount, date = p_date, category_id = p_category_id,
    vendor_id = p_vendor_id, vendor = (select name from public.vendors where id = p_vendor_id),
    notes = p_notes, updated_at = now()
  where id = p_tx_id;
end $$;

create or replace function public.fv_group_delete_transaction(p_group_id uuid, p_tx_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare owner uuid; acct uuid;
begin
  select user_id, account_id into owner, acct from public.transactions where id = p_tx_id;
  if owner is null then return; end if;
  if not public.fv_can_edit_account(p_group_id, owner, acct) then
    raise exception 'no edit permission'; end if;
  delete from public.transactions where id = p_tx_id;
end $$;

-- Id dei conti condivisi che POSSO modificare (per abilitare la UI di edit).
create or replace function public.fv_group_editable_account_ids(p_group_id uuid)
returns setof uuid language sql stable security definer set search_path = public as $$
  select a.id from public.accounts a
  where public.fv_is_group_member(p_group_id, auth.uid())
    and a.user_id <> auth.uid()
    and public.fv_can_edit_account(p_group_id, a.user_id, a.id);
$$;

-- Categorie del PROPRIETARIO di un conto condiviso, se posso modificarlo
-- (servono a categorizzare i movimenti che aggiungo su quel conto).
-- ESCLUSE le categorie nascoste dalla share che copre il conto: un co-membro
-- non deve nemmeno vederne il nome (fix 2026-07-10).
create or replace function public.fv_group_account_categories(p_group_id uuid, p_account_id uuid)
returns setof public.categories language sql stable security definer set search_path = public as $$
  select c.* from public.categories c
  join public.accounts a on a.id = p_account_id
  where c.user_id = a.user_id
    and public.fv_can_edit_account(p_group_id, a.user_id, p_account_id)
    and public.fv_category_allowed(p_group_id, a.user_id, p_account_id, c.id);
$$;

-- --- Realtime sulle tabelle gruppo (fix "collegamento non istantaneo") -------
-- Chi invita vede il nuovo membro comparire senza riaprire l'app: le tabelle
-- entrano nella publication `supabase_realtime` e il client si iscrive ai
-- postgres_changes (consegna filtrata dalle RLS: solo i membri del gruppo).
do $$
declare t text;
begin
  foreach t in array array['groups','group_members','group_shares','group_share_category_exclusions']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; -- già nella publication
    end;
  end loop;
end $$;

-- --- Hardening: le funzioni fv_* NON eseguibili da anon ----------------------
-- Sono già guardate da auth.uid() (un non-loggato non ottiene nulla), ma
-- rimuoviamo del tutto la superficie: solo gli utenti AUTENTICATI possono
-- chiamarle (le regole di sharing restano applicate internamente).
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'fv\_%' escape '\'
      and p.proname <> 'fv_lww_guard'   -- trigger di sync, non-RPC (fuori scope)
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- --- Reload schema cache PostgREST -------------------------------------------
notify pgrst, 'reload schema';
