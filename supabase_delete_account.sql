-- =============================================================================
-- supabase_delete_account.sql — eliminazione dell'account dal database
-- (trasloco del sito da Vercel a Cloudflare, 4 ottobre 2026).
-- =============================================================================
-- Prima l'app chiamava POST /api/account/delete su Vercel, che con la chiave
-- service_role cancellava l'utente. Ora lo fa questa funzione: il sito diventa
-- statico e la chiave service_role non esce più da Supabase.
-- Idempotente: si può rilanciare.
-- =============================================================================

-- Elimina SOLO chi chiama (auth.uid(), mai un parametro). Tutte le tabelle che
-- puntano ad auth.users hanno ON DELETE CASCADE: dati, gruppi, chiavi, profilo,
-- accettazioni e segnalazioni se ne vanno con l'utente.
create or replace function public.fv_delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke execute on function public.fv_delete_my_account() from public, anon;
grant execute on function public.fv_delete_my_account() to authenticated;

-- Le foto degli scontrini non si caricano più (restano sul dispositivo) e il
-- bucket è vuoto: senza scrittura non possono nascere file che la funzione
-- qui sopra non vedrebbe (Supabase non lascia cancellarli da SQL). Lettura e
-- cancellazione restano per eventuali vecchi file.
drop policy if exists "fv receipts insert" on storage.objects;
drop policy if exists "fv receipts update" on storage.objects;
