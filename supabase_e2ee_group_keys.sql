-- =============================================================================
-- supabase_e2ee_group_keys.sql — chiavi di gruppo e dizionario condiviso
-- =============================================================================
-- Secondo pezzo di schema della E2EE (dopo supabase_e2ee_keys.sql).
--
-- IL PROBLEMA CHE RISOLVE. Con i contenuti cifrati, un membro che apre un conto
-- condiviso vede importi e date ma NON sa di cosa si tratta: il nome della
-- categoria appartiene al proprietario ed e' cifrato con la sua chiave
-- personale. I fornitori no — `transactions.vendor` e' gia' denormalizzato
-- sulla riga, quindi viaggia con la chiave del conto — ma le categorie sono
-- solo un `category_id`.
--
-- LA SOLUZIONE SCELTA (8 agosto 2026). Ogni gruppo ha una CHIAVE DI GRUPPO, e
-- accanto un piccolo DIZIONARIO: le etichette che servono a dare un senso alle
-- righe condivise, cifrate con quella chiave.
--
-- L'alternativa era denormalizzare il nome della categoria su ogni movimento.
-- Scartata perche' rendeva costosa un'operazione banale: rinominare una
-- categoria avrebbe richiesto di riscrivere tutti i suoi movimenti. Qui si
-- aggiorna una riga per gruppo.
--
-- LA GERARCHIA COMPLETA, per non perdersi:
--   coppia RSA per utente   riceve le chiavi altrui. Privata incartata dalla password
--   chiave personale        cio' che non si condivide (categorie, budget, memoria scansioni)
--   chiave per conto        i contenuti dei movimenti di quel conto
--   chiave di gruppo        il dizionario condiviso qui sotto
--
-- Additivo e idempotente.
-- =============================================================================

-- --- Chiave di gruppo, incartata per ogni membro -----------------------------
-- Una riga per (gruppo, membro): la stessa chiave, cifrata con la chiave
-- pubblica di ciascuno. Il server le trasporta e non puo' aprirne nessuna.
create table if not exists public.group_keys (
  group_id   uuid not null references public.groups(id) on delete cascade,
  user_id    uuid not null references auth.users(id)    on delete cascade,
  -- Prodotto da `wrapKeyForRecipient()`: prefisso di versione + cifrato RSA.
  wrapped_key text not null check (length(wrapped_key) <= 2048),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

alter table public.group_keys enable row level security;

drop policy if exists "gk select own" on public.group_keys;
drop policy if exists "gk insert member" on public.group_keys;
drop policy if exists "gk update member" on public.group_keys;
drop policy if exists "gk delete member" on public.group_keys;

-- SELECT solo la PROPRIA riga: l'incarto di un altro membro non serve a nessuno
-- (e' apribile solo dalla sua chiave privata), ma non c'e' ragione di mostrarlo.
create policy "gk select own" on public.group_keys for select to authenticated
  using (user_id = auth.uid());

-- INSERT: chiunque sia nel gruppo puo' depositare l'incarto per un altro
-- membro — e' il gesto di "condividere con lui". Entrambi devono essere del
-- gruppo, cosi' non si puo' consegnare una chiave a un estraneo.
create policy "gk insert member" on public.group_keys for insert to authenticated
  with check (
    public.fv_is_group_member(group_id, auth.uid())
    and public.fv_is_group_member(group_id, user_id)
  );

create policy "gk update member" on public.group_keys for update to authenticated
  using (public.fv_is_group_member(group_id, auth.uid()))
  with check (public.fv_is_group_member(group_id, auth.uid()));

-- DELETE: la propria riga (esco dal gruppo) o quella di chi si rimuove.
create policy "gk delete member" on public.group_keys for delete to authenticated
  using (user_id = auth.uid() or public.fv_is_group_member(group_id, auth.uid()));

create index if not exists group_keys_user_idx on public.group_keys (user_id);

-- --- Dizionario condiviso ----------------------------------------------------
-- Le etichette che rendono leggibili le righe condivise, cifrate con la chiave
-- di gruppo. `kind` c'e' dal principio perche' la stessa esigenza si presenta
-- gia' per i titoli dei portafogli: aggiungerla dopo significherebbe migrare
-- una tabella su cui nel frattempo si scrive.
create table if not exists public.group_labels (
  group_id   uuid not null references public.groups(id) on delete cascade,
  kind       text not null check (kind in ('category', 'vendor', 'account', 'portfolio', 'asset')),
  entity_id  uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  -- Involucro `fvenc1:` prodotto con la chiave di GRUPPO, non con quella
  -- personale del proprietario.
  label_enc  text not null check (length(label_enc) <= 2048),
  updated_at timestamptz not null default now(),
  primary key (group_id, kind, entity_id)
);

alter table public.group_labels enable row level security;

drop policy if exists "gl select member" on public.group_labels;
drop policy if exists "gl insert own" on public.group_labels;
drop policy if exists "gl update own" on public.group_labels;
drop policy if exists "gl delete own" on public.group_labels;

-- SELECT: tutti i membri del gruppo — e' il senso stesso del dizionario.
-- Restano comunque illeggibili senza la chiave di gruppo.
create policy "gl select member" on public.group_labels for select to authenticated
  using (public.fv_is_group_member(group_id, auth.uid()));

-- INSERT/UPDATE/DELETE: solo il PROPRIETARIO dell'entita'. Nessuno puo'
-- riscrivere le etichette altrui.
create policy "gl insert own" on public.group_labels for insert to authenticated
  with check (
    owner_user_id = auth.uid()
    and public.fv_is_group_member(group_id, auth.uid())
  );
create policy "gl update own" on public.group_labels for update to authenticated
  using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
create policy "gl delete own" on public.group_labels for delete to authenticated
  using (owner_user_id = auth.uid());

create index if not exists group_labels_owner_idx on public.group_labels (owner_user_id);

-- --- Guardia LWW su entrambe -------------------------------------------------
drop trigger if exists fv_lww_guard_group_keys on public.group_keys;
create trigger fv_lww_guard_group_keys
  before insert or update on public.group_keys
  for each row execute function public.fv_lww_guard();

drop trigger if exists fv_lww_guard_group_labels on public.group_labels;
create trigger fv_lww_guard_group_labels
  before insert or update on public.group_labels
  for each row execute function public.fv_lww_guard();

-- Nessuna delle due entra nella publication realtime: `group_keys` trasporta
-- materiale crittografico (stessa ragione di `user_keys`), e il dizionario si
-- rilegge al caricamento del gruppo.

-- =============================================================================
-- La chiave di gruppo, incartata anche con la PROPRIA chiave personale
-- =============================================================================
-- ⚠️ Aggiunta il 9 agosto per un motivo trovato sul campo: `wrapped_key` si
-- apre con la chiave privata RSA, che al riavvio dell'app NON torna dal
-- Keychain (per scelta: in cache va solo la chiave personale). Risultato, la
-- vista condivisa funzionava subito dopo un accesso con password e tornava a
-- mostrare involucri al riavvio successivo.
--
-- Qui si tiene una seconda copia della stessa chiave di gruppo, incartata con
-- la chiave personale del membro: quella dal Keychain c'e' sempre. Si scrive
-- da se' la prima volta che l'involucro RSA viene aperto.
--
-- Non allarga niente: e' la stessa chiave, chiusa con un'altra chiave dello
-- stesso utente. Chi legge la riga senza nessuna delle due non ottiene nulla.
-- =============================================================================

alter table public.group_keys
  add column if not exists wrapped_for_self text;

alter table public.group_keys
  drop constraint if exists group_keys_self_len;
alter table public.group_keys
  add constraint group_keys_self_len
  check (wrapped_for_self is null or length(wrapped_for_self) <= 2048);

-- =============================================================================
-- Le chiavi PUBBLICHE dei co-membri — senza aprire il resto della riga
-- =============================================================================
-- ⚠️ Bug trovato il 9 agosto, e sarebbe passato inosservato. Per consegnare la
-- chiave di gruppo a un membro serve la sua chiave PUBBLICA, che sta in
-- `user_keys` — dove la RLS e' `user_id = auth.uid()`. Nessuno poteva leggerla,
-- quindi la chiave di gruppo non raggiungeva mai il secondo membro e la
-- condivisione restava illeggibile per sempre, senza nessun errore.
--
-- La tentazione era allargare la policy di SELECT su `user_keys`. NO: la RLS
-- filtra le RIGHE, non le colonne, e quella riga contiene anche `wrapped_dek` e
-- `wrapped_private_key` — cioe' esattamente il materiale con cui si attacca
-- offline la password di un altro. Si passa da una funzione che restituisce
-- due colonne e basta.
-- =============================================================================

create or replace function public.fv_group_public_keys(p_group_id uuid)
returns table (user_id uuid, public_key text)
language sql stable security definer set search_path = public as $$
  select k.user_id, k.public_key
  from public.user_keys k
  where public.fv_is_group_member(p_group_id, auth.uid())
    and public.fv_is_group_member(p_group_id, k.user_id)
    and k.public_key is not null;
$$;

revoke all on function public.fv_group_public_keys(uuid) from public, anon;
grant execute on function public.fv_group_public_keys(uuid) to authenticated;

-- Consegnare la chiave a un membro nuovo e' un INSERT: l'UPDATE aperto a tutto
-- il gruppo serviva solo a permettere di sovrascrivere l'involucro di un altro.
drop policy if exists "gk update member" on public.group_keys;
create policy "gk update own" on public.group_keys for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =============================================================================
-- Chi ha GIA' la chiave di gruppo — la guardia contro il doppione
-- =============================================================================
-- ⚠️ Secondo bug della stessa famiglia, trovato il 9 agosto. La RLS di
-- `group_keys` mostra a ognuno la SOLA propria riga: alla domanda «qualcuno ha
-- gia' la chiave?» un membro riceveva sempre «no», e la guardia che doveva
-- impedire di crearne una seconda era quindi inerte. Due chiavi di gruppo
-- significano due meta' del gruppo che non si leggono a vicenda, senza nessun
-- errore visibile.
--
-- Restituisce solo gli uuid: nessun involucro lascia la tabella.
-- =============================================================================

create or replace function public.fv_group_key_holders(p_group_id uuid)
returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select k.user_id
  from public.group_keys k
  where public.fv_is_group_member(p_group_id, auth.uid())
    and k.group_id = p_group_id;
$$;

revoke all on function public.fv_group_key_holders(uuid) from public, anon;
grant execute on function public.fv_group_key_holders(uuid) to authenticated;
