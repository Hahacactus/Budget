-- =============================================================================
-- fv_group_members restituiva i membri di TUTTI i gruppi del database
-- =============================================================================
-- Segnalato il 12 agosto 2026: una persona che non era mai entrata nel gruppo
-- compariva nell'elenco dei membri — con la coroncina — e non si riusciva né a
-- espellerla né a farla uscire.
--
-- Non era entrata. Aveva un gruppo SUO, ed è la lista dei membri a essere
-- sbagliata:
--
--     select gm.user_id, gm.role, gm.joined_at, u.email::text
--     from public.group_members gm
--     join auth.users u on u.id = gm.user_id
--     where public.fv_is_group_member(p_group_id, auth.uid());   -- ← e basta
--
-- Quel `where` controlla CHI CHIEDE, mai QUALI RIGHE TORNANO: è un predicato
-- costante rispetto a `gm`. Vero il chiamante, vera per ogni riga della
-- tabella. Mancava `gm.group_id = p_group_id`.
--
-- Da cui, in fila, tutti i sintomi osservati:
--   · si vedevano i membri di ogni altro gruppo, con la loro EMAIL;
--   · portavano la coroncina, perché `role` era 'owner' — del LORO gruppo;
--   · `fv_remove_member` non funzionava, e faceva benissimo: cancella dove
--     `group_id = p_group_id`, e lì dentro quella persona non c'era;
--   · `fv_leave_group`, per lo stesso motivo, non aveva niente da cancellare.
--
-- ⚠️ **Nessun dato finanziario è mai uscito.** Tutte le altre `fv_group_*`
-- filtrano correttamente (verificato una per una), e infatti chi compariva
-- "non vedeva gli importi". È trapelato l'elenco degli utenti: id ed email.
--
-- ⚠️ La lezione, per le prossime `SECURITY DEFINER`: **le RLS erano giuste.**
-- La policy di `group_members` è `fv_is_group_member(group_id, auth.uid())`,
-- valutata riga per riga, e una `select` diretta non avrebbe fatto trapelare
-- niente. A perdere è stata la funzione che le RLS le SCAVALCA per mestiere.
-- Una `security definer` si porta dietro il filtro che ha appena disattivato:
-- se prende un `p_<qualcosa>_id`, quel parametro deve comparire nel `where`
-- **anche per restringere le righe**, non solo per autorizzare il chiamante.
-- =============================================================================

create or replace function public.fv_group_members(p_group_id uuid)
returns table(user_id uuid, role text, joined_at timestamptz, email text)
language sql stable security definer set search_path = public as $$
  select gm.user_id, gm.role, gm.joined_at, u.email::text
  from public.group_members gm
  join auth.users u on u.id = gm.user_id
  where gm.group_id = p_group_id                              -- ← quali righe
    and public.fv_is_group_member(p_group_id, auth.uid());    -- ← chi chiede
$$;

revoke all on function public.fv_group_members(uuid) from public, anon;
grant execute on function public.fv_group_members(uuid) to authenticated;

-- =============================================================================
-- Allineamento: `fv_my_shared_label_ids` esisteva SOLO in produzione
-- =============================================================================
-- Applicata a suo tempo senza finire in un file versionato, quindi chi avesse
-- fatto un deploy da zero si sarebbe ritrovato senza il dizionario delle
-- etichette condivise. Riportata qui identica a com'è live (già verificata:
-- restituisce esclusivamente id di chi chiama).
--
-- Dice quali delle MIE entità sono coperte da una condivisione, così l'app sa
-- di quali nomi depositare la traduzione in `group_labels` per gli altri.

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
  )
  select 'account'::text, id from acc
  union select 'portfolio'::text, id from pf
  union select 'category'::text, t.category_id from public.transactions t
    where t.user_id = auth.uid() and t.account_id in (select id from acc)
      and t.category_id is not null
  union select 'vendor'::text, t.vendor_id from public.transactions t
    where t.user_id = auth.uid() and t.account_id in (select id from acc)
      and t.vendor_id is not null
  union select 'asset'::text, it.asset_id from public.investment_transactions it
    where it.user_id = auth.uid() and it.portfolio_id in (select id from pf)
      and it.asset_id is not null;
$$;

revoke all on function public.fv_my_shared_label_ids(uuid) from public, anon;
grant execute on function public.fv_my_shared_label_ids(uuid) to authenticated;

notify pgrst, 'reload schema';

-- =============================================================================
-- VERIFICHE — da rieseguire dopo ogni modifica alle funzioni di gruppo.
-- ⚠️ Vanno lanciate SEPARATAMENTE dalle `create function` qui sopra: sollevano
-- un'eccezione per riportare l'esito e per annullare tutto, e nella stessa
-- transazione il rollback si porterebbe via anche le funzioni appena create.
-- Non leggono mai un valore: solo conteggi.
-- =============================================================================

-- 1) Ogni membro, chiedendo il PROPRIO gruppo, riceve esattamente quel gruppo.
--    Atteso: «disallineati: 0».
--
-- do $$
-- declare r record; viste int; veri int; falliti int := 0;
-- begin
--   for r in select gm.group_id, gm.user_id from public.group_members gm loop
--     perform set_config('request.jwt.claims',
--       json_build_object('sub', r.user_id, 'role', 'authenticated')::text, true);
--     select count(*) into viste from public.fv_group_members(r.group_id);
--     select count(*) into veri  from public.group_members where group_id = r.group_id;
--     if viste <> veri then falliti := falliti + 1; end if;
--   end loop;
--   raise exception 'controlli: %, disallineati: %',
--     (select count(*) from public.group_members), falliti;
-- end $$;

-- 2) Un estraneo che chiede un gruppo altrui riceve 0 righe.
--
-- do $$
-- declare g uuid; estraneo uuid; viste int;
-- begin
--   select group_id into g from public.group_members limit 1;
--   select u.id into estraneo from auth.users u
--    where not exists (select 1 from public.group_members m
--                      where m.group_id = g and m.user_id = u.id) limit 1;
--   perform set_config('request.jwt.claims',
--     json_build_object('sub', estraneo, 'role','authenticated')::text, true);
--   select count(*) into viste from public.fv_group_members(g);
--   raise exception 'estraneo vede: % (atteso 0)', viste;
-- end $$;

-- 3) LA CACCIA CHE HA TROVATO QUESTO DIFETTO, da rifare quando si aggiunge o si
--    modifica una `fv_*`. Una funzione che riceve un `p_group_id` e lo nomina
--    UNA VOLTA SOLA nel proprio corpo lo sta usando solo per autorizzare chi
--    chiama, e non per restringere ciò che restituisce — che è esattamente la
--    forma del difetto. Il conteggio include la firma, quindi il minimo sano è
--    2; chi delega a un'altra `fv_group_*` già filtrata si ferma legittimamente
--    a 2 e va letto a occhio.
--
-- select p.proname,
--        (length(pg_get_functiondef(p.oid)) -
--         length(replace(pg_get_functiondef(p.oid), 'p_group_id', ''))) / 10 as volte,
--        has_function_privilege('anon', p.oid, 'EXECUTE') as anonimi
-- from pg_proc p join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and pg_get_function_identity_arguments(p.oid) like '%p_group_id%'
-- order by volte, p.proname;
