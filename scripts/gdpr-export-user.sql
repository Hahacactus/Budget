-- =============================================================================
-- Esportazione dei dati di UN utente — richiesta di accesso (art. 15 GDPR)
-- =============================================================================
-- Da incollare nel SQL Editor di Supabase. Produce UNA riga con un JSON che
-- contiene tutto ciò che il progetto conserva su quella persona.
--
-- COME SI USA
--   1. Trova l'uuid: Authentication -> Users -> cerca l'email -> copia l'UID.
--   2. Sostituisci l'uuid nella riga `with me as (...)` qui sotto. E' l'UNICO
--      punto da cambiare.
--   3. Esegui, poi "Download CSV" o copia il risultato in un file .json.
--
-- ⚠️ PRIMA DI MANDARLO: verifica che la richiesta arrivi dall'email registrata
--    sull'account (art. 12 par. 6). Stai per spedire lo storico finanziario
--    completo di una persona: mandarlo all'indirizzo sbagliato E' una
--    violazione di dati, con le 72 ore e tutto il resto.
--
-- ⚠️ LE IMMAGINI DEGLI SCONTRINI NON SONO QUI: stanno nello Storage, bucket
--    privato `receipts`, percorso `<uuid-utente>/<id-movimento>`. Nel JSON
--    trovi il marcatore in `movimenti[].receipt_image`. Si scaricano da
--    Storage -> receipts -> cartella con l'uuid dell'utente.
--
-- ⚠️ NON contiene i dati di ALTRI utenti visti tramite un gruppo condiviso, ed
--    e' corretto cosi': l'art. 15 par. 4 dice che il diritto di ottenere copia
--    non deve ledere i diritti altrui.
-- =============================================================================

with me as (
  select '00000000-0000-0000-0000-000000000000'::uuid as uid   -- <<< SOSTITUISCI QUI
)
select jsonb_pretty(jsonb_build_object(

  'esportato_il', now(),
  'titolare', 'Lorenzo Filipetta',
  'nota', 'Export dei dati personali ai sensi dell''art. 15 GDPR. Le finalita'', '
        || 'i destinatari e i tempi di conservazione sono descritti nella '
        || 'Privacy Policy dell''app.',

  'utente', (
    select jsonb_build_object(
      'id',                  u.id,
      'email',               u.email,
      'registrato_il',       u.created_at,
      'email_confermata_il', u.email_confirmed_at,
      'ultimo_accesso',      u.last_sign_in_at
    )
    from auth.users u, me where u.id = me.uid
  ),

  'conti', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]'::jsonb)
    from public.accounts t, me where t.user_id = me.uid
  ),

  'categorie', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]'::jsonb)
    from public.categories t, me where t.user_id = me.uid
  ),

  'fornitori', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]'::jsonb)
    from public.vendors t, me where t.user_id = me.uid
  ),

  'movimenti', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.date), '[]'::jsonb)
    from public.transactions t, me where t.user_id = me.uid
  ),

  'budget', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]'::jsonb)
    from public.budgets t, me where t.user_id = me.uid
  ),

  'movimenti_ricorrenti', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]'::jsonb)
    from public.recurring_rules t, me where t.user_id = me.uid
  ),

  'portafogli', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]'::jsonb)
    from public.investment_portfolios t, me where t.user_id = me.uid
  ),

  'titoli_seguiti', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]'::jsonb)
    from public.investment_assets t, me where t.user_id = me.uid
  ),

  'operazioni_investimento', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.date), '[]'::jsonb)
    from public.investment_transactions t, me where t.user_id = me.uid
  ),

  -- Memoria delle scansioni: associazione esercente -> categoria/conto.
  'memoria_scansioni', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]'::jsonb)
    from public.scan_memory t, me where t.user_id = me.uid
  ),

  -- Condivisione: a quali gruppi appartiene, quali ha creato, cosa condivide.
  'gruppi_di_cui_e_membro', (
    select coalesce(jsonb_agg(jsonb_build_object(
             'gruppo_id', gm.group_id, 'nome', g.name,
             'ruolo', gm.role, 'iscritto_il', gm.joined_at)), '[]'::jsonb)
    from public.group_members gm
    join public.groups g on g.id = gm.group_id, me
    where gm.user_id = me.uid
  ),

  'gruppi_creati_da_lui', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'invite_code'), '[]'::jsonb)
    from public.groups t, me where t.created_by = me.uid
  ),

  'cosa_ha_condiviso', (
    select coalesce(jsonb_agg(to_jsonb(t) - 'owner_user_id'), '[]'::jsonb)
    from public.group_shares t, me where t.owner_user_id = me.uid
  ),

  'categorie_escluse_dalla_condivisione', (
    select coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb)
    from public.group_share_category_exclusions e
    join public.group_shares s on s.id = e.share_id, me
    where s.owner_user_id = me.uid
  )

)) as export_gdpr
from me;
