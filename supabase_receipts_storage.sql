-- =============================================================================
-- supabase_receipts_storage.sql — v10: immagini scontrino su Supabase STORAGE
-- =============================================================================
-- Le immagini degli scontrini NON vivono più nella colonna
-- public.transactions.receipt_image (che riempiva il Postgres e veniva
-- riscaricata per intero a ogni load): stanno nel bucket PRIVATO "receipts"
-- al path <user_id>/<transaction_id>. La colonna resta come FLAG e contiene
-- solo il marker '@receipt' (o NULL).
--
-- RLS: ogni utente vede/scrive SOLO la propria cartella (primo segmento del
-- path = auth.uid()). Nessun accesso anon.
--
-- Additivo/idempotente: si può rilanciare senza effetti collaterali.
-- La migrazione DATI (base64 in colonna → file nel bucket + marker) è
-- un'operazione una-tantum lato service_role, non fa parte di questo script.
-- =============================================================================

-- 1) Bucket privato. file_size_limit 10 MB (le immagini nuove sono JPEG
--    compresse ~200 KB; il margine serve alle legacy pre-compressione).
insert into storage.buckets (id, name, public, file_size_limit)
values ('receipts', 'receipts', false, 10485760)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit;

-- 2) Policy per-utente sul bucket (drop+create per idempotenza).
drop policy if exists "fv receipts select" on storage.objects;
create policy "fv receipts select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "fv receipts insert" on storage.objects;
create policy "fv receipts insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "fv receipts update" on storage.objects;
create policy "fv receipts update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "fv receipts delete" on storage.objects;
create policy "fv receipts delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
