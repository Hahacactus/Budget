-- =============================================================================
-- supabase_group_identity.sql — il gruppo ha una faccia e un nome che si cambia.
-- =============================================================================
-- Con PIÙ gruppi (roadmap 7) il selettore deve far riconoscere quale è quale in
-- un colpo d'occhio. Finora un gruppo aveva solo il nome scelto alla creazione e
-- non modificabile: bastava con un gruppo solo, non basta con quattro.
--
-- 🔴 **La foto è cifrata con la CHIAVE DI GRUPPO**, non con quella personale di
-- chi la carica. È la sola scelta che funziona: la chiave di gruppo ce l'hanno
-- tutti i membri, quindi la foto si apre per tutti — e chi entra domani la vede
-- appena riceve la chiave, senza che nessuno debba tornare online a
-- re-incartarla. Per lo stesso motivo NON serve la copia `wrapped_for_self` che
-- `group_keys` e `profiles` hanno: quelle esistono perché dipendono da una
-- password, questa no.
--
-- ⚠️ Due permessi DIVERSI, deciso il 14 agosto:
--   - il **nome** lo cambia solo chi ha creato il gruppo (è la sua identità, e
--     sta con il codice di invito e l'espulsione dei membri, già suoi);
--   - la **foto** la mette qualunque membro (è decorazione, e pretendere il
--     creatore significa che un gruppo il cui fondatore ha smesso di usare
--     l'app resta senza faccia per sempre).
--
-- Additivo e IDEMPOTENTE. Sicuro da rilanciare.
-- =============================================================================

-- --- 1. La colonna ------------------------------------------------------------
-- `text` e senza tetto di lunghezza: ci finisce un involucro `fvenc1:`, che
-- cresce di circa un terzo sul base64 della foto (vedi la regola in CLAUDE.md
-- sulle colonne che verranno cifrate).
alter table public.groups add column if not exists photo text;

-- --- 2. Rinominare (solo il creatore) -----------------------------------------
-- ⚠️ `security definer` come tutte le `fv_*`: le RLS di `groups` danno la sola
-- SELECT ai membri, nessun UPDATE a nessuno. Il permesso lo decide qui.
create or replace function public.fv_rename_group(p_group_id uuid, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from public.groups
                  where id = p_group_id and created_by = auth.uid()) then
    raise exception 'only the owner can rename the group';
  end if;
  -- Il nome resta IN CHIARO, come già oggi: lo legge il server per nessun
  -- motivo particolare, ma cifrarlo vorrebbe dire non poterlo mostrare nel
  -- selettore senza prima aprire la chiave di ogni gruppo a ogni avvio — che è
  -- esattamente il costo che si è deciso di non pagare.
  v_nome := nullif(trim(p_name), '');
  if v_nome is null then raise exception 'empty group name'; end if;
  if length(v_nome) > 40 then raise exception 'group name too long'; end if;
  update public.groups set name = v_nome, updated_at = now() where id = p_group_id;
end $$;

-- --- 3. La foto (qualunque membro) --------------------------------------------
-- `p_photo` arriva GIÀ CIFRATO dal client con la chiave di gruppo. Il server
-- non sa cosa contiene e non deve saperlo: qui si controlla solo CHI scrive.
-- È lo stesso confine di `fv_group_add_transaction` — permesso al server,
-- contenuto al client.
create or replace function public.fv_set_group_photo(p_group_id uuid, p_photo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not public.fv_is_group_member(p_group_id, auth.uid()) then
    raise exception 'not a member of this group';
  end if;
  -- Un tetto generoso ma reale: la foto è ridimensionata a 256px e tagliata a
  -- 48 KB dal client, che cifrata e in base64 diventa ~70 KB. 200 000 lascia
  -- margine e impedisce a un client modificato di piazzare un megabyte in una
  -- colonna che ogni membro rilegge a ogni apertura del selettore.
  if p_photo is not null and length(p_photo) > 200000 then
    raise exception 'group photo too large';
  end if;
  update public.groups
     set photo = p_photo, updated_at = now()
   where id = p_group_id;
end $$;

-- --- 4. Privilegi -------------------------------------------------------------
-- 🔴 Una funzione appena creata nasce con EXECUTE a PUBLIC (successo l'11
-- agosto con `fv_group_add_transaction`). Qui si revoca subito.
revoke execute on function public.fv_rename_group(uuid, text)     from anon, public;
revoke execute on function public.fv_set_group_photo(uuid, text)  from anon, public;
grant  execute on function public.fv_rename_group(uuid, text)     to authenticated;
grant  execute on function public.fv_set_group_photo(uuid, text)  to authenticated;

-- --- Verifica ----------------------------------------------------------------
-- select proname,
--        has_function_privilege('authenticated', oid, 'EXECUTE') as auth_ok,
--        has_function_privilege('anon', oid, 'EXECUTE')          as anon_ko
--   from pg_proc where proname in ('fv_rename_group','fv_set_group_photo');
