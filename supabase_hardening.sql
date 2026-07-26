-- =============================================================================
-- supabase_hardening.sql (v11) — irrobustimento sicurezza/integrità
-- =============================================================================
-- Applicato dopo l'audit di sicurezza del 2026-07-26. NON cambia il modello di
-- autorizzazione (RLS e funzioni fv_* sono risultate corrette e verificate sul
-- campo): aggiunge i controlli di INTEGRITÀ che finora vivevano SOLO nel client.
--
-- Perché conta: le RLS impediscono a un utente di toccare i dati ALTRUI, ma non
-- gli impediscono di scrivere valori assurdi nei PROPRI (o, con permesso di
-- modifica, in un conto condiviso) chiamando PostgREST direttamente, senza
-- passare dall'interfaccia. Un importo negativo falsa i saldi; un campo di testo
-- da megabyte è abuso di storage.
--
-- Idempotente: si può rilanciare senza effetti collaterali.
-- =============================================================================

-- 1) IMPORTI MAI NEGATIVI ----------------------------------------------------
-- >= 0 e non > 0: la cassa collegata a un investimento usa Math.abs() e in un
-- caso limite (asset a costo zero) può valere 0. Il caso dannoso è il negativo.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'transactions_amount_nonneg') then
    alter table public.transactions
      add constraint transactions_amount_nonneg check (amount >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'budgets_amount_nonneg') then
    alter table public.budgets
      add constraint budgets_amount_nonneg check (amount >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'investment_transactions_fees_nonneg') then
    alter table public.investment_transactions
      add constraint investment_transactions_fees_nonneg check (fees is null or fees >= 0);
  end if;
end $$;

-- 2) LUNGHEZZE MASSIME DEI CAMPI TESTO ---------------------------------------
-- Limiti generosi (i dati reali stanno sotto i 65 caratteri): servono solo a
-- impedire che un client ostile riempia il database con blob di testo.
do $$
declare
  v record;
begin
  for v in
    select * from (values
      ('transactions','notes',2000),
      ('transactions','vendor',200),
      ('transactions','receipt_image',64),   -- solo il marker '@receipt'
      ('accounts','name',120),
      ('accounts','color',32),
      ('categories','name',120),
      ('categories','color',32),
      ('categories','icon',64),
      ('vendors','name',200),
      ('vendors','notes',2000),
      ('vendors','color',32),
      ('vendors','icon',64),
      ('budgets','month_key',16),
      ('scan_memory','fingerprint',200),
      ('groups','name',120),
      ('investment_portfolios','name',120),
      ('investment_portfolios','note',2000),
      ('investment_portfolios','color',32),
      ('investment_assets','name',200),
      ('investment_assets','symbol',40),
      ('investment_assets','isin',12),
      ('investment_assets','exchange',40),
      ('investment_assets','currency',8),
      ('investment_assets','asset_type',40),
      ('investment_transactions','notes',2000)
    ) as t(tbl, col, maxlen)
  loop
    if not exists (
      select 1 from pg_constraint where conname = format('%s_%s_maxlen', v.tbl, v.col)
    ) then
      execute format(
        'alter table public.%I add constraint %I check (%I is null or length(%I) <= %s)',
        v.tbl, format('%s_%s_maxlen', v.tbl, v.col), v.col, v.col, v.maxlen
      );
    end if;
  end loop;
end $$;

-- 3) search_path FISSATO SUL TRIGGER LWW --------------------------------------
-- Una funzione senza search_path esplicito risolve i nomi secondo il percorso
-- del CHIAMANTE: chi può creare oggetti in uno schema che precede public
-- potrebbe far risolvere una tabella/funzione diversa da quella attesa.
-- fv_lww_guard è SECURITY INVOKER (impatto limitato), ma è comunque il default
-- corretto e azzera l'avviso del linter Supabase.
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'fv_lww_guard') then
    execute 'alter function public.fv_lww_guard() set search_path = public, pg_temp';
  end if;
end $$;

-- 4) BUCKET SCONTRINI: SOLO IMMAGINI -----------------------------------------
-- Il bucket è già privato e isolato per utente (policy su storage.objects con
-- foldername[1] = auth.uid()) con tetto di 10 MB, ma accettava QUALSIASI tipo
-- di file: senza questo vincolo la cartella personale diventa hosting di file
-- arbitrari. L'app comprime sempre in JPEG; gli altri tipi sono per sicurezza.
update storage.buckets
set allowed_mime_types = array[
  'image/jpeg','image/png','image/webp','image/heic','image/heif'
]
where id = 'receipts';
