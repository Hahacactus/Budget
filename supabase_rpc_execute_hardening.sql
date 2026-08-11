-- =============================================================================
-- supabase_rpc_execute_hardening.sql — chi può CHIAMARE le funzioni condivise
-- =============================================================================
-- Applicato live l'11 agosto 2026.
--
-- ⚠️ LA TRAPPOLA, e va conosciuta perché si ripresenta a ogni modifica di
-- firma: in Postgres una funzione con parametri diversi non è la stessa
-- funzione "aggiornata", è una funzione NUOVA — e una funzione nuova nasce con
-- `EXECUTE` concesso a `PUBLIC`. Le revoche fatte sull'originale non la
-- seguono.
--
-- È successo con `fv_group_add_transaction` quando `p_amount` è passato da
-- `numeric` a `text` per cifrare l'importo: la funzione è rimasta l'unica delle
-- 26 `fv_*` chiamabile **senza aver fatto l'accesso**, con la sola chiave anon
-- (che sta dentro l'app, quindi ce l'ha chiunque). Verificato dal vivo: la
-- chiamata anonima arrivava a interrogare il database e rispondeva «account not
-- found», mentre le funzioni sorelle rispondono «permission denied».
--
-- Non era sfruttabile per scrivere — `fv_can_edit_account` comincia con
-- `auth.uid() is not null` — ma era una porta aperta su una funzione
-- SECURITY DEFINER, che gira coi privilegi del proprietario e scavalca le RLS.
-- Bastava una modifica futura a quel controllo per trasformarla in una
-- scrittura sui dati altrui.
--
-- REGOLA: dopo ogni `create function` con firma cambiata, ricontrollare i
-- privilegi. La verifica sta in coda a questo file.
-- =============================================================================

revoke all on function public.fv_group_add_transaction(
  uuid, uuid, text, text, date, uuid, uuid, text
) from public, anon;

grant execute on function public.fv_group_add_transaction(
  uuid, uuid, text, text, date, uuid, uuid, text
) to authenticated;

-- -----------------------------------------------------------------------------
-- fv_group_update_transaction: eliminata.
-- -----------------------------------------------------------------------------
-- Firma vecchia, con `p_amount numeric`: avrebbe scritto l'importo IN CHIARO
-- scavalcando la cifratura, e avrebbe copiato `vendors.name` — cifrato con la
-- chiave PERSONALE del proprietario — dentro una riga che va aperta con la
-- chiave del CONTO. Il risultato è una riga che nemmeno il proprietario riesce
-- più a decifrare, e siccome una decifratura fallita interrompe il
-- caricamento, la sua app smetterebbe di aprirsi.
--
-- Nessun client l'ha MAI chiamata (verificato su tutta la storia di `src/`): la
-- modifica di un movimento condiviso passa da `updateTxWithEncrypted`, che
-- cifra prima di scrivere. Una porta che non serve a nessuno è solo una porta
-- da sorvegliare. La definizione resta in `supabase_groups.sql` per chi volesse
-- ricostruirne una versione corretta.
drop function if exists public.fv_group_update_transaction(
  uuid, uuid, text, numeric, date, uuid, uuid, text
);

-- -----------------------------------------------------------------------------
-- Verifica: nessuna `fv_*` dev'essere eseguibile da anon o da PUBLIC.
-- `fv_lww_guard` è l'unica eccezione legittima — è un trigger, non è
-- raggiungibile via `/rest/v1/rpc`.
-- -----------------------------------------------------------------------------
--   select p.proname
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public' and p.proname like 'fv\_%'
--     and (has_function_privilege('anon', p.oid, 'EXECUTE')
--          or has_function_privilege('public', p.oid, 'EXECUTE'));
--   -- deve restituire solo: fv_lww_guard
