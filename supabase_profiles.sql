-- =============================================================================
-- supabase_profiles.sql — nome utente e foto profilo.
-- =============================================================================
-- Additiva e idempotente, come tutte le altre.
--
-- DUE DATI CON DUE REGOLE OPPOSTE, ed è la cosa da capire prima di leggere il
-- resto:
--
--   * il NOME UTENTE sta IN CHIARO. Non è una dimenticanza: l'unicità globale
--     — «non possano esistere nomi utenti uguali» — pretende che il server
--     possa confrontare, e non esiste modo di confrontare ciò che non si legge.
--     È l'unico dato non cifrato che rientra nell'app dopo la scelta di
--     minimizzazione, ed è un soprannome scelto apposta per farsi riconoscere,
--     non un importo.
--
--   * la FOTO è CIFRATA e il server non la vede mai. Una faccia è il dato più
--     identificante che l'app tratterebbe, e la regola presa sugli scontrini
--     vale a maggior ragione qui. Due copie dello stesso blocco cifrato:
--       - `profiles.photo_self`, sotto la chiave PERSONALE → è la copia con cui
--         il proprietario la ri-apre e la re-incarta quando entra in un gruppo
--         nuovo. Senza, cambiare gruppo da un altro dispositivo perderebbe la
--         foto (stesso schema di `wrapped_for_self` in `group_keys`);
--       - `group_profiles.photo`, sotto la chiave del GRUPPO → è quella che
--         leggono gli altri membri.
--
-- ⚠️ Il nome utente NON è enumerabile. Le policy dirette danno la sola riga
-- propria; per tutto il resto si passa da due funzioni che restituiscono
-- l'esatto minimo: chi cerca un nome preciso lo trova, chi vuole l'elenco di
-- tutti gli utenti non lo ottiene.

-- -----------------------------------------------------------------------------
-- 1. Volgarità, lato server
-- -----------------------------------------------------------------------------
-- ⚠️ QUESTE LISTE SONO IL GEMELLO DI `src/lib/profile/username.ts`. Se ne tocchi
-- una tocca anche l'altra, e rilancia `sh scripts/test-username.sh`.
-- Il controllo lato client serve a dire subito cosa non va; questo serve perché
-- il client lo salta chiunque sappia fare una POST con la chiave anon, che è
-- pubblica per definizione.
--
-- ⚠️ Le radici si confrontano come PAROLA INTERA, mai come sottostringa:
-- «Cazzaniga» è un cognome di persone vere, e una lista di sottostringhe fa più
-- danni di quanti ne eviti. Le parole che sono insulti E toponimi («Troia» in
-- provincia di Foggia, «Bastardo» in Umbria) si bloccano solo da sole.

-- `unaccent` è un'estensione che potrebbe non esserci: si fa a mano sulle
-- lettere che servono davvero all'italiano e alle lingue vicine.
create or replace function public.unaccent_safe(p text)
returns text language sql immutable as $$
  select translate(
    p,
    'àáâãäåèéêëìíîïòóôõöùúûüçñÀÁÂÃÄÅÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÇÑ',
    'aaaaaaeeeeiiiiooooouuuucnAAAAAAEEEEIIIIOOOOOUUUUCN'
  );
$$;

create or replace function public.fv_username_key(p_name text)
returns text language sql immutable set search_path = public as $$
  -- Stessa normalizzazione di `normalizeUsername`: niente accenti, niente
  -- maiuscole, niente punteggiatura, spazi singoli. Lo spazio RESTA — «Lorenzo
  -- F» e «LorenzoF» si distinguono a occhio e fonderli rifiuterebbe nomi buoni.
  select nullif(
    btrim(
      regexp_replace(
        translate(
          lower(unaccent_safe(p_name)),
          '._''-', ''
        ),
        '\s+', ' ', 'g'
      )
    ),
    ''
  );
$$;

create or replace function public.fv_username_is_clean(p_name text)
returns boolean language plpgsql immutable set search_path = public as $$
declare
  k text := public.fv_username_key(p_name);
  leet text;
  compatto text;
  radice text;
  suffissi constant text :=
    '(?:o|a|i|e|one|oni|ona|ata|ate|ato|ati|uto|uti|ing|er|ers|s|ed|y)?';
  radici constant text[] := array[
    'cazz','cazzo','minchi','stronz','coglion','vaffanculo','figa',
    'puttan','merd','inculat','sborr','pompin',
    'fanculo','porcodio','dioporco','diocan','madonnaputtana',
    'fuck','fucker','shit','bitch','cunt','asshole','dick','pussy',
    'whore','slut','nigger','faggot','rape','nazi','hitler'
  ];
  ambigue constant text[] := array[
    'troia','troie','bastardo','bastarda','bastardi','bastarde'
  ];
  riservati constant text[] := array[
    'budgetbase','budget base','budget','familyvault','admin','administrator',
    'amministratore','support','supporto','assistenza','staff','moderatore',
    'moderator','system','sistema','root','help','info','noreply','no reply',
    'ufficiale','official'
  ];
begin
  if k is null then return false; end if;
  if k = any(riservati) then return false; end if;

  -- 0->o 1->i 3->e 4->a 5->s 7->t @->a $->s
  leet := translate(k, '013457@$', 'oieastas');
  if leet = any(ambigue) then return false; end if;
  compatto := regexp_replace(leet, '\s+', '', 'g');

  foreach radice in array radici loop
    if leet ~ ('(^|[^[:alpha:]])' || radice || suffissi || '($|[^[:alpha:]])')
       or compatto ~ ('(^|[^[:alpha:]])' || radice || suffissi || '($|[^[:alpha:]])')
    then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Tabelle
-- -----------------------------------------------------------------------------

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  -- Come l'ha scritto l'utente: è questo che si mostra.
  username text,
  -- Forma normalizzata, l'unica su cui esiste il vincolo di unicità.
  -- Riempita dal trigger: se la calcolasse il client, due client diversi
  -- potrebbero calcolarla in due modi e il vincolo non impedirebbe niente.
  username_key text,
  -- Foto cifrata con la chiave PERSONALE (involucro `fvenc1:`).
  photo_self text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_len
    check (username is null
           or char_length(username) between 2 and 20),
  constraint profiles_username_clean
    check (username is null or public.fv_username_is_clean(username))
);

-- ⚠️ Indice PARZIALE: i profili senza nome sono la maggioranza (il nome è
-- facoltativo) e un indice unico normale li farebbe collidere tutti fra loro
-- al primo `null`… in realtà Postgres i null li ammette, ma il parziale evita
-- anche di indicizzare righe che non servono a nessuna ricerca.
create unique index if not exists profiles_username_key_uniq
  on public.profiles (username_key)
  where username_key is not null;

create or replace function public.fv_profiles_before_write()
returns trigger language plpgsql set search_path = public as $$
begin
  new.username_key := public.fv_username_key(new.username);
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists fv_profiles_key on public.profiles;
create trigger fv_profiles_key
  before insert or update on public.profiles
  for each row execute function public.fv_profiles_before_write();

create table if not exists public.group_profiles (
  group_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Foto cifrata con la chiave del GRUPPO: la aprono i membri, non il server.
  photo text,
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists group_profiles_user_idx
  on public.group_profiles (user_id);

-- -----------------------------------------------------------------------------
-- 3. RLS — la sola riga propria, sempre
-- -----------------------------------------------------------------------------
-- Nessuno legge il profilo di nessun altro passando dalla tabella. Per gli
-- altri ci sono le due funzioni del punto 4, che restituiscono l'esatto minimo.

alter table public.profiles enable row level security;
alter table public.group_profiles enable row level security;

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;
drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (user_id = auth.uid());
create policy profiles_insert_own on public.profiles
  for insert with check (user_id = auth.uid());
create policy profiles_update_own on public.profiles
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy profiles_delete_own on public.profiles
  for delete using (user_id = auth.uid());

drop policy if exists group_profiles_select_own on public.group_profiles;
drop policy if exists group_profiles_insert_own on public.group_profiles;
drop policy if exists group_profiles_update_own on public.group_profiles;
drop policy if exists group_profiles_delete_own on public.group_profiles;
create policy group_profiles_select_own on public.group_profiles
  for select using (user_id = auth.uid());
create policy group_profiles_insert_own on public.group_profiles
  for insert with check (user_id = auth.uid());
create policy group_profiles_update_own on public.group_profiles
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy group_profiles_delete_own on public.group_profiles
  for delete using (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 4. Le due sole strade verso il profilo altrui
-- -----------------------------------------------------------------------------

-- (a) «Questo nome è libero?» / «Chi si chiama così?»
--     Corrispondenza ESATTA sulla forma normalizzata. Non esiste nessun modo,
--     da qui, di ottenere l'elenco dei nomi: si può solo chiedere di uno alla
--     volta, che è precisamente quanto serve per invitare qualcuno per nome.
create or replace function public.fv_find_profile(p_name text)
returns table(user_id uuid, username text)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.username
  from public.profiles p
  where auth.uid() is not null
    and p.username_key is not null
    and p.username_key = public.fv_username_key(p_name);
$$;

-- (b) I profili dei membri di UN gruppo, con la foto cifrata per quel gruppo.
--     ⚠️ `p_group_id` compare DUE volte e devono esserci entrambe: una
--     autorizza CHI chiede, l'altra restringe QUALI righe tornano. La seconda
--     è quella che mancava a `fv_group_members` il 12 agosto, ed è il motivo
--     per cui la lista dei membri restituiva i membri di tutti i gruppi.
create or replace function public.fv_group_profiles(p_group_id uuid)
returns table(user_id uuid, username text, photo text)
language sql stable security definer set search_path = public as $$
  select gm.user_id,
         p.username,
         gp.photo
  from public.group_members gm
  left join public.profiles p on p.user_id = gm.user_id
  left join public.group_profiles gp
         on gp.user_id = gm.user_id and gp.group_id = p_group_id
  where gm.group_id = p_group_id                              -- QUALI righe
    and public.fv_is_group_member(p_group_id, auth.uid());    -- CHI chiede
$$;

-- ⚠️ In Postgres una funzione appena creata nasce con EXECUTE a PUBLIC, e
-- l'11 agosto è già costato un buco su `fv_group_add_transaction`. Qui si
-- revoca subito.
revoke execute on function public.fv_find_profile(text) from public, anon;
revoke execute on function public.fv_group_profiles(uuid) from public, anon;
grant execute on function public.fv_find_profile(text) to authenticated;
grant execute on function public.fv_group_profiles(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Sincronizzazione multi-dispositivo
-- -----------------------------------------------------------------------------
-- Realtime, così il nome cambiato su un telefono compare sull'altro.
--
-- ⚠️ **Niente `fv_lww_guard` qui, a differenza di tutte le altre tabelle**, ed
-- è deliberato. Su `profiles` esiste UN SOLO scrittore per riga — il
-- proprietario, e lo impongono le RLS — quindi non esiste la scrittura
-- concorrente che la guardia serve a dirimere. In più `fv_profiles_before_write`
-- timbra `updated_at` lato server: le due cose sono entrambe trigger BEFORE
-- UPDATE, si eseguirebbero in ordine alfabetico, e la guardia si troverebbe a
-- confrontare un valore che il trigger successivo riscrive comunque. Un
-- meccanismo che sembra attivo e non decide niente è peggio di uno assente.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'profiles'
  ) then
    execute 'alter publication supabase_realtime add table public.profiles';
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'group_profiles'
  ) then
    execute 'alter publication supabase_realtime add table public.group_profiles';
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- VERIFICHE (da eseguire a mano dopo l'applicazione, non lasciare in migrazione)
-- -----------------------------------------------------------------------------
-- 1) Nessuna funzione fv_* eseguibile da anon:
--    select p.proname, array_agg(a.privilege_type)
--    from pg_proc p
--    join information_schema.routine_privileges a
--      on a.routine_name = p.proname
--    where p.proname like 'fv\_%' and a.grantee in ('anon','PUBLIC')
--    group by 1;
--    -- atteso: zero righe
--
-- 2) Ogni fv_* con un p_<qualcosa>_id lo nomina almeno DUE volte:
--    select proname,
--           (length(prosrc) - length(replace(prosrc,'p_group_id',''))) / 10 as usi
--    from pg_proc where proname like 'fv\_group%';
--    -- una sola occorrenza = sospetta, si rilegge il where
--
-- 3) Il vincolo sulle volgarità morde davvero:
--    insert into public.profiles (user_id, username) values (auth.uid(), 'stronzo');
--    -- atteso: errore su profiles_username_clean
