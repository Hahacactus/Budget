-- =============================================================================
-- supabase_group_labels_parents.sql
-- Le categorie PADRE entrano nel dizionario delle etichette condivise.
-- =============================================================================
-- Sintomo (19 agosto 2026): in un gruppo condiviso, nei Report, UNA riga di
-- «Uscite per categoria — dettaglio» mostrava un involucro cifrato al posto del
-- nome — sempre la stessa, mentre tutte le altre si leggevano benissimo.
--
-- Causa: `fv_my_shared_label_ids` elencava le categorie prendendole da
-- `transactions.category_id`, cioè **solo quelle scritte su un movimento**. Ma
-- le righe di primo livello di quella lista sono le categorie PADRE
-- (`analytics/categories.ts`: `categories.filter(c => !c.parentId)`), e un
-- padre non sta mai su un movimento — i movimenti puntano alla figlia. Quindi
-- il nome di un padre non veniva pubblicato mai, in nessun gruppo, da nessuno.
-- Misurato sul database prima della correzione: 19 categorie condivise avevano
-- un padre, e **14 di quei padri non avevano etichetta**.
--
-- ⚠️ Non allarga la condivisione. Si pubblica il nome del padre di una
-- categoria **che il gruppo già vede**: chi legge «Farmacia» sui movimenti
-- condivisi sta già vedendo il dato più specifico dei due, e «Salute» è il
-- contenitore di quello. Le categorie usate solo su conti mai condivisi
-- restano fuori come prima — è il motivo per cui questa funzione esiste.
--
-- ⚠️ Un salto solo, non una ricorsione: lo schema ha DUE livelli e una
-- sotto-categoria non può averne altre (`supabase_subcategories.sql`).
--
-- Additiva e idempotente: `create or replace` della sola funzione.
-- =============================================================================

create or replace function public.fv_my_shared_label_ids(p_group_id uuid)
returns table (kind text, entity_id uuid)
language sql stable security definer set search_path = public as $$
  with mine as (
    select gs.scope, gs.account_id, gs.portfolio_id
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
  pf as (
    select p.id from public.investment_portfolios p
    where p.user_id = auth.uid()
      and ((select si from tutto)
           or p.id in (select portfolio_id from mine where portfolio_id is not null))
  ),
  -- Le categorie scritte sui movimenti dei conti condivisi: com'era prima,
  -- estratta in una CTE perché ora serve due volte.
  cat as (
    select distinct t.category_id as id
    from public.transactions t
    where t.user_id = auth.uid()
      and t.account_id in (select id from acc)
      and t.category_id is not null
  )
  select 'account'::text, id from acc
  union select 'portfolio'::text, id from pf
  union select 'category'::text, id from cat
  -- 🔴 LA RIGA CHE MANCAVA: i padri di quelle categorie. Senza, la lista dei
  --    Report mostra un involucro al posto del nome su ogni riga di primo
  --    livello, per sempre.
  union select 'category'::text, c.parent_id
    from public.categories c
    where c.user_id = auth.uid()
      and c.parent_id is not null
      and c.id in (select id from cat)
  union select 'vendor'::text, t.vendor_id from public.transactions t
    where t.user_id = auth.uid() and t.account_id in (select id from acc)
      and t.vendor_id is not null
  union select 'asset'::text, it.asset_id from public.investment_transactions it
    where it.user_id = auth.uid() and it.portfolio_id in (select id from pf)
      and it.asset_id is not null;
$$;

-- ⚠️ Dopo ogni `create or replace` i privilegi vanno ricontrollati: una
-- funzione ricreata in Postgres nasce con EXECUTE a PUBLIC, ed è esattamente
-- così che l'11 agosto `fv_group_add_transaction` era finita eseguibile da
-- `anon` (vedi supabase_rpc_execute_hardening.sql).
revoke all on function public.fv_my_shared_label_ids(uuid) from public, anon;
grant execute on function public.fv_my_shared_label_ids(uuid) to authenticated;

notify pgrst, 'reload schema';

-- =============================================================================
-- VERIFICHE — da lanciare SEPARATAMENTE dalla create qui sopra: sollevano
-- un'eccezione per riportare l'esito, e nella stessa transazione il rollback si
-- porterebbe via anche la funzione appena creata.
-- Non leggono mai un nome: solo conteggi.
-- =============================================================================

-- 1) Per ogni membro di ogni gruppo, quante categorie in più elenca la funzione
--    rispetto alle sole categorie scritte sui movimenti. Atteso: > 0 per chi
--    usa le sotto-categorie, 0 per chi non ne ha.
--
-- do $$
-- declare r record; con_padri int; totale int := 0;
-- begin
--   for r in select gm.group_id, gm.user_id from public.group_members gm loop
--     perform set_config('request.jwt.claims',
--       json_build_object('sub', r.user_id, 'role', 'authenticated')::text, true);
--     select count(*) into con_padri
--       from public.fv_my_shared_label_ids(r.group_id) where kind = 'category';
--     totale := totale + con_padri;
--   end loop;
--   raise exception 'categorie elencate in totale: %', totale;
-- end $$;

-- 2) Nessuna categoria di un conto MAI condiviso entra nell'elenco.
--    Atteso: «fughe: 0».
--
-- do $$
-- declare r record; fughe int := 0; n int;
-- begin
--   for r in select gm.group_id, gm.user_id from public.group_members gm loop
--     perform set_config('request.jwt.claims',
--       json_build_object('sub', r.user_id, 'role', 'authenticated')::text, true);
--     select count(*) into n from public.fv_my_shared_label_ids(r.group_id) f
--      where f.kind = 'category'
--        and not exists (
--          select 1 from public.categories c
--           where c.id = f.entity_id and c.user_id = r.user_id);
--     fughe := fughe + n;
--   end loop;
--   raise exception 'fughe: %', fughe;
-- end $$;
