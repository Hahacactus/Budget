# Collegamenti Account (Famiglia) — Design Spec

> **Stato:** ✅ APPROVATA (2026-07-05). In implementazione a tappe.
> **Data:** 2026-07-05
>
> **Decisioni approvate:** (1) **Approccio B** (accesso condiviso isolato via funzioni SQL, RLS strict invariata). (2) **Budget NON condivisi** in v1. (3) **Audit "chi ha modificato" NO** per ora. (4) **Categorie e fornitori: solo quelli referenziati dai movimenti VISIBILI** (una categoria esclusa sparisce del tutto, nome incluso — aggiornato 2026-07-05 su richiesta utente). (5) **Ordine tappe OK** (v1 = sola lettura conti, poi portafogli/modifica). Review sicurezza prima del merge.

## 1. Obiettivo

Permettere a più persone di collegarsi in un **Gruppo** (nucleo famigliare) e condividere in modo **selettivo** i propri dati finanziari (conti + movimenti, portafogli investimenti), con **permessi scelti** (sola lettura o modifica), mantenendo **privato** tutto ciò che non è esplicitamente condiviso. La privacy è garantita **a livello di database** (non solo lato client).

## 2. Requisiti (decisi insieme)

1. **Gruppo con molti membri** (non solo 2).
2. **Ogni membro decide cosa condividere** col gruppo: **nulla**, oppure **conti/portafogli selezionati** (+ "tutto" come scorciatoia), con **filtro per categoria** (es. condividi un conto ma nascondi la categoria "Salute").
3. **Permesso per condivisione**, deciso dal **proprietario** dei dati: **sola lettura** o **anche modifica**. **Asimmetrico**: ognuno sceglie per i propri dati (io posso darti modifica sui miei conti, tu darmi solo lettura sui tuoi).
4. Un membro può condividere **nulla** → di fatto un collegamento "a senso unico".
5. **Invito tramite codice/link**.
6. **Vista combinata**: ognuno vede i propri dati **+** quelli condivisi dagli altri, con **etichetta del proprietario**.
7. **Privacy enforced dal DB** (RLS/funzioni SQL): un bug lato client non deve poter esporre dati non condivisi.

## 3. Modello dati (nuove tabelle Supabase)

```sql
-- Gruppo condiviso (nucleo)
create table groups (
  id uuid primary key,
  name text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  invite_code text unique not null,          -- token invito (rigenerabile/revocabile)
  invite_expires_at timestamptz,             -- opzionale: scadenza codice
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Appartenenza al gruppo
create table group_members (
  group_id uuid not null references groups(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',       -- 'owner' | 'member'
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- Cosa un membro condivide col gruppo
create table group_shares (
  id uuid primary key,
  group_id uuid not null references groups(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,  -- chi condivide
  scope text not null,                        -- 'all' | 'account' | 'portfolio'
  account_id uuid references accounts(id) on delete cascade,               -- se scope='account'
  portfolio_id uuid references investment_portfolios(id) on delete cascade, -- se scope='portfolio'
  permission text not null default 'view',    -- 'view' | 'edit'
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- coerenza scope↔colonna garantita da un CHECK
  check (
    (scope = 'all'       and account_id is null and portfolio_id is null) or
    (scope = 'account'   and account_id is not null and portfolio_id is null) or
    (scope = 'portfolio' and portfolio_id is not null and account_id is null)
  )
);

-- Filtro fine: categorie ESCLUSE da una condivisione (movimenti in quelle
-- categorie NON sono visibili al gruppo, pur essendo il conto condiviso)
create table group_share_category_exclusions (
  share_id uuid not null references group_shares(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  primary key (share_id, category_id)
);
```

Note:
- Tutte con `user_id`/`owner_user_id` + RLS (vedi §5). Indici su `group_members(user_id)`, `group_members(group_id)`, `group_shares(group_id, owner_user_id)`, `group_shares(account_id)`.
- Coerente con lo schema esistente (uuid, `updated_at` per LWW, FK cascade come le altre tabelle).

## 4. Come funziona la condivisione (+ filtro categoria)

- Un membro apre "Il mio gruppo" → **Cosa condivido**: seleziona conti e/o portafogli (o "Tutto"), imposta per ciascuno **view/edit**, ed eventualmente **esclude categorie** (per i conti).
- Regola di visibilità di un **movimento** per un co-membro:
  `conto del movimento è condiviso col gruppo` **AND** `la categoria del movimento NON è nelle esclusioni di quella condivisione`.
- Movimento senza categoria (`category_id null`) → non escludibile → visibile se il conto è condiviso.
- La condivisione è **verso il gruppo** (tutti i membri la vedono), non verso il singolo: l'asimmetria nasce dal fatto che ognuno sceglie per i propri dati.

## 5. Sicurezza / accesso ai dati (il cuore)

Oggi ogni riga è visibile **solo** al proprietario (`user_id = auth.uid()`). Servono due proprietà **contemporanee**: (a) i dati condivisi diventano leggibili/(scrivibili) dai co-membri; (b) **zero rischio** di esporre dati non condivisi o di rompere le query esistenti.

Propongo **Approccio B (isolato) come raccomandato**, con A come alternativa:

- **Approccio A — estendere le RLS delle tabelle esistenti** con un `OR (è condiviso con un mio gruppo)`. Pro: la "vista combinata" arriva gratis (una `select *` ritorna miei+condivisi). Contro: cambia il comportamento di TUTTE le query esistenti (anche il sync offline-first inizierebbe a tirarsi dietro righe altrui), subquery per-riga costose, superficie d'errore ampia.
- **Approccio B — dati propri invariati + accesso condiviso ISOLATO** *(raccomandato)*. Le RLS delle tabelle restano **strict** (`user_id = auth.uid()`): il flusso "dati miei" e il sync offline **non cambiano**. I dati **condivisi** si leggono/scrivono tramite **funzioni SQL dedicate** (`security definer`) che applicano ESATTAMENTE le regole di sharing:
  - `group_readable_transactions(p_group_id)` → i movimenti dei co-membri visibili a me in quel gruppo (conto condiviso ∧ categoria non esclusa), con `owner_user_id` per l'etichetta.
  - analoghe per conti, saldi, portafogli/asset/operazioni.
  - `group_add_transaction(...)`, `group_update_transaction(...)` → consentite **solo** se ho permesso `edit` sul conto target; il movimento resta di proprietà del **proprietario del conto** (`user_id = owner`), così lo storico resta coerente.
  - Vantaggi: superficie di rischio **concentrata** in poche funzioni (facili da revisionare/testare), query "mie" **immutate**, e per il **nativo** i dati condivisi diventano una **vista online on-demand** (non entrano nel DB locale offline → niente stravolgimenti al sync LWW/Realtime).

In entrambi gli approcci le regole vivono nel **DB**. La scelta A/B è una delle cose su cui voglio il tuo ok (io propendo per **B**).

## 6. Flussi UX (bozza)

- **Impostazioni → "Gruppo / Famiglia"**:
  - Se non sei in un gruppo: **Crea gruppo** (nome) → ottieni **codice/link d'invito** (copiabile/condivisibile). Oppure **Unisciti** con un codice.
  - Se sei in un gruppo: elenco **membri**; **codice d'invito** (rigenera/revoca); **Esci dal gruppo**; (owner) **rimuovi membro**.
- **Cosa condivido** (per il gruppo): lista dei miei conti/portafogli con toggle **Condividi** + **view/edit** + (conti) **categorie escluse**. Scorciatoia **"Condividi tutto"**.
- **Vista combinata**: in Dashboard / Movimenti / Investimenti un selettore **"Solo io / Gruppo"**; le righe altrui mostrano un **badge col nome del proprietario** e (se sola lettura) sono non editabili. Chi ha `edit` può aggiungere/modificare sui conti condivisi.

## 7. Integrazione con sync offline-first / app nativa

- Con l'**Approccio B**, i **dati propri** e il **sync** (SyncRepository, coda, LWW, Realtime) **restano identici**: nessuna regressione.
- I **dati condivisi** sono una **vista online** (chiamate alle funzioni SQL / endpoint dedicati). Sul nativo, la vista "Gruppo" richiede connessione (ragionevole: vedere i dati di un'altra persona). Cache leggera opzionale in v2.
- Le **modifiche** ai dati condivisi (permesso edit) passano da endpoint dedicati (online), con permesso verificato dal DB.

## 8. Casi limite & sicurezza (da coprire nei test)

- **Revoca immediata**: togliere una condivisione / uscire dal gruppo / rimuovere un membro → l'accesso sparisce subito (nessuna cache lato server).
- **Eliminazioni a cascata**: elimino un conto condiviso → la relativa `group_share` sparisce (FK cascade); elimino l'account utente → tutto pulito.
- **Edit**: un co-membro con `edit` che aggiunge un movimento → `user_id = proprietario del conto`; audit di "chi ha creato/modificato" (colonna opzionale `last_edited_by`) da valutare.
- **Codice invito**: token lungo e non indovinabile, **rigenerabile** (invalida i vecchi), con scadenza opzionale; unirsi richiede login.
- **Categorie/fornitori del proprietario**: i co-membri devono poter leggere (sola lettura) le categorie/fornitori **referenziati** dai movimenti condivisi per renderli; da scopare con attenzione (non esporre categorie non necessarie).
- **Budget**: in v1 fuori scope (o solo per conti condivisi) — da confermare.
- **Abuso**: limiti su numero gruppi/membri; solo utenti autenticati.
- ⚠️ **Questa fase passa dalla revisione sicurezza interna PRIMA del merge** (gate roadmap).

## 9. Implementazione a tappe (ognuna verificata)

- **T0 — Fondamenta DB**: tabelle `groups/group_members/group_shares/exclusions` + RLS strict sulle nuove tabelle + funzioni SQL di accesso condiviso (Approccio B) + indici. File SQL versionato `supabase_groups.sql`. Test isolati (temp-table/E2E) sulle regole.
- **T1 — Gruppi & membri (web)**: crea/entra/esci gruppo, codice invito, elenco membri. Nessuna condivisione dati ancora.
- **T2 — Condivisione conti in **sola lettura** + vista combinata (web)**: scegli conti da condividere (+ esclusioni categoria), i co-membri vedono conti/movimenti/saldi con badge proprietario.
- **T3 — Portafogli investimenti (sola lettura)**.
- **T4 — Permesso **modifica** sui conti condivisi** (endpoint dedicati, verifica permesso).
- **T5 — Nativo**: la vista "Gruppo" nell'app iOS (online) + rifiniture.
- **Revisione sicurezza → merge**.

## 10. Test

- Regole di accesso (SQL): utente A condivide conto X (view) col gruppo → B legge i movimenti di X ma **non** quelli in categorie escluse, **non** i conti non condivisi, **nulla** se non è nel gruppo. Con `edit`: B può scrivere; con `view`: la scrittura è **rifiutata dal DB**.
- Revoca: rimossa la condivisione → B non legge più (verifica immediata).
- Non-regressione: le query "mie" e il sync restano identici (Approccio B).
- E2E multi-utente su dev reale (come già fatto per multi-device).

## 11. Domande aperte (per la revisione)

1. **Approccio A vs B** per l'accesso condiviso — io propongo **B** (isolato, zero regressioni, nativo semplice). Ok?
2. **Budget** condivisi: fuori da v1 o inclusi per i conti condivisi?
3. **Audit** "chi ha modificato" un movimento condiviso (colonna `last_edited_by`): utile o superfluo per ora?
4. **Categorie/fornitori** del proprietario visibili ai co-membri: solo quelli referenziati dai movimenti condivisi (più privato) o tutti (più semplice)?
5. Ordine tappe ok? (v1 = sola lettura conti; modifica e portafogli subito dopo.)
