-- =============================================================================
-- supabase_advisor_hardening.sql — gli avvisi di sicurezza di Supabase
-- =============================================================================
-- Applicato live il 1° ottobre 2026, dopo i 40 avvisi del Security Advisor.
--
-- 1. Cinque funzioni di controllo (`fv_account_shared`, `fv_can_edit_account`,
--    `fv_category_allowed`, `fv_vendor_allowed`, `fv_portfolio_shared`) erano
--    chiamabili dall'app via `/rest/v1/rpc`, ma l'app non le chiama mai: le
--    usano solo le altre `fv_*`, che sono SECURITY DEFINER e girano come
--    proprietario. Verificato prima di revocare: nessuna policy, vista o
--    funzione INVOKER le usa. Una porta che non serve è solo da sorvegliare.
--
-- 2. `unaccent_safe` senza `search_path` fisso: `translate` sta in
--    `pg_catalog`, che si cerca sempre, quindi il percorso vuoto basta.
--
-- Restano, VOLUTI (l'avviso stesso dice «se non è intenzionale»):
--  - le 31 `fv_*` che l'app chiama per i gruppi: devono leggere righe di altri
--    membri, quindi SECURITY DEFINER; ognuna controlla `auth.uid()` e
--    l'appartenenza al gruppo, e anon non può chiamarle;
--  - `fv_is_group_member`: la usano 9 policy RLS, che girano coi permessi di
--    chi legge. Revocarla romperebbe la lettura dei dati condivisi.
--  - «Leaked password protection»: si accende dal pannello Auth (piano Pro).
--    L'app fa già lo stesso controllo su HaveIBeenPwned alla registrazione,
--    al cambio e al reset della password (`lib/pwned-password.ts`).
-- =============================================================================

revoke execute on function public.fv_account_shared(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.fv_can_edit_account(uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.fv_category_allowed(uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.fv_vendor_allowed(uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.fv_portfolio_shared(uuid, uuid, uuid) from public, anon, authenticated;

alter function public.unaccent_safe(text) set search_path = '';
