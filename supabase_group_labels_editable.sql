-- =============================================================================
-- supabase_group_labels_editable.sql
-- I nomi delle categorie che un co-membro può SCEGLIERE entrano nel dizionario.
-- =============================================================================
-- Sintomo (22 settembre 2026): aggiungendo un movimento sul conto condiviso di
-- un altro membro, con permesso di modifica, l'elenco delle categorie mostrava
-- molti involucri cifrati al posto dei nomi, e qualche nome vero in mezzo.
--
-- Causa: il modulo elenca TUTTE le categorie del proprietario che la
-- condivisione non nasconde (`fv_group_account_categories`), ma il dizionario
-- ne conteneva solo quelle già scritte su un movimento dei conti condivisi,
-- più i loro padri. Una categoria mai usata lì non aveva nome per il gruppo.
-- Misurato sul database prima della correzione, solo conteggi: 23 categorie
-- sceglibili, 9 con un nome pubblicato.
--
-- ⚠️ Non allarga la condivisione. Sono le categorie che chi può modificare
-- quel conto riceve già da `fv_group_account_categories` (id, colore, icona e
-- nome cifrato): qui diventa leggibile il nome di ciò che il modulo gli mostra
-- comunque. Le categorie nascoste dalla condivisione restano fuori, e con un
-- permesso di sola lettura non cambia niente.
--
-- In più una fessura chiusa: una categoria NASCOSTA dalla condivisione ma
-- scritta su un movimento di un conto condiviso finiva nel dizionario, perché
-- l'elenco la prendeva dai movimenti senza guardare le esclusioni (misurato:
-- nessun caso reale). Ora vale la stessa regola delle righe che il gruppo vede
-- davvero (`fv_group_transactions`), anche per i fornitori.
--
-- ⚠️ Serve il dispositivo del PROPRIETARIO: i nomi sono chiusi con la sua
-- chiave personale, e li ripubblica lui all'avvio dell'app
-- (`refreshMyGroupLabels`). Nessun aggiornamento dell'app gli serve: cambia
-- solo l'elenco che questa funzione gli restituisce.
--
-- Additiva e idempotente: `create or replace` della sola funzione.
-- =============================================================================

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
  -- I miei conti che gli altri possono MODIFICARE: su questi scelgono una delle
  -- mie categorie, e il nome deve arrivargli.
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
  -- Solo i movimenti che il gruppo vede davvero: non quelli di una categoria
  -- nascosta dalla condivisione che copre il conto.
  cat as (
    select distinct t.category_id as id
    from public.transactions t
    where t.user_id = auth.uid()
      and t.account_id in (select id from acc)
      and t.category_id is not null
      and public.fv_category_allowed(p_group_id, auth.uid(), t.account_id, t.category_id)
  )
  select 'account'::text, id from acc
  union select 'portfolio'::text, id from pf
  union select 'category'::text, id from cat
  union select 'category'::text, c.parent_id
    from public.categories c
    where c.user_id = auth.uid()
      and c.parent_id is not null
      and c.id in (select id from cat)
  -- 🔴 LA RIGA CHE MANCAVA: le categorie sceglibili sui conti modificabili,
  --    con la stessa regola di `fv_group_account_categories` (del proprietario
  --    e non nascoste dalla condivisione che copre quel conto).
  union select 'category'::text, c.id
    from public.categories c
    where c.user_id = auth.uid()
      and exists (
        select 1 from acc_edit ae
        where public.fv_category_allowed(p_group_id, auth.uid(), ae.id, c.id)
      )
  union select 'vendor'::text, t.vendor_id from public.transactions t
    where t.user_id = auth.uid() and t.account_id in (select id from acc)
      and t.vendor_id is not null
      and public.fv_category_allowed(p_group_id, auth.uid(), t.account_id, t.category_id)
  union select 'asset'::text, it.asset_id from public.investment_transactions it
    where it.user_id = auth.uid() and it.portfolio_id in (select id from pf)
      and it.asset_id is not null;
$$;

-- ⚠️ Dopo ogni `create or replace` i privilegi vanno ricontrollati: una
-- funzione ricreata nasce con EXECUTE a PUBLIC (vedi
-- supabase_rpc_execute_hardening.sql).
revoke all on function public.fv_my_shared_label_ids(uuid) from public, anon;
grant execute on function public.fv_my_shared_label_ids(uuid) to authenticated;

notify pgrst, 'reload schema';

-- =============================================================================
-- VERIFICHE — da lanciare SEPARATAMENTE dalla create qui sopra: sollevano
-- un'eccezione per riportare l'esito, e nella stessa transazione il rollback si
-- porterebbe via anche la funzione appena creata. Solo conteggi, mai un nome.
-- =============================================================================

-- 1) Ogni categoria che un co-membro può scegliere è ora nell'elenco del suo
--    proprietario. Atteso: «mancanti: 0».
--
-- do $$
-- declare r record; mancanti int := 0; n int;
-- begin
--   for r in select distinct gs.group_id, gs.owner_user_id
--              from public.group_shares gs where gs.permission = 'edit' loop
--     perform set_config('request.jwt.claims',
--       json_build_object('sub', r.owner_user_id, 'role', 'authenticated')::text, true);
--     select count(distinct c.id) into n
--       from public.group_shares gs
--       join public.accounts a on a.user_id = gs.owner_user_id
--        and (gs.scope = 'all' or (gs.scope = 'account' and gs.account_id = a.id))
--       join public.categories c on c.user_id = a.user_id
--      where gs.group_id = r.group_id and gs.owner_user_id = r.owner_user_id
--        and gs.permission = 'edit'
--        and public.fv_category_allowed(r.group_id, a.user_id, a.id, c.id)
--        and not exists (select 1 from public.fv_my_shared_label_ids(r.group_id) f
--                         where f.kind = 'category' and f.entity_id = c.id);
--     mancanti := mancanti + n;
--   end loop;
--   raise exception 'mancanti: %', mancanti;
-- end $$;

-- 2) Nessuna categoria NASCOSTA dalla condivisione entra nell'elenco, salvo
--    il padre di una categoria visibile (serve all'albero, come prima).
--    Atteso: «nascoste: 0».
--
-- do $$
-- declare r record; nascoste int := 0; n int;
-- begin
--   for r in select gm.group_id, gm.user_id from public.group_members gm loop
--     perform set_config('request.jwt.claims',
--       json_build_object('sub', r.user_id, 'role', 'authenticated')::text, true);
--     select count(*) into n
--       from public.fv_my_shared_label_ids(r.group_id) f
--       join public.group_share_category_exclusions e on e.category_id = f.entity_id
--       join public.group_shares gs on gs.id = e.share_id
--      where f.kind = 'category' and gs.group_id = r.group_id
--        and gs.owner_user_id = r.user_id
--        and not exists (select 1 from public.categories ch
--                         join public.fv_my_shared_label_ids(r.group_id) f2
--                           on f2.kind = 'category' and f2.entity_id = ch.id
--                         where ch.parent_id = f.entity_id);
--     nascoste := nascoste + n;
--   end loop;
--   raise exception 'nascoste: %', nascoste;
-- end $$;
