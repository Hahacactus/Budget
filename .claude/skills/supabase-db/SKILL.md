---
name: supabase-db
description: Database Supabase di BudgetBase — migrazioni SQL, RLS per utente, funzioni SECURITY DEFINER, privilegi, verifiche di sicurezza e audit della cifratura senza leggere i dati, rate limit auth, variabili d'ambiente. Usala prima di scrivere SQL, applicare una migrazione, aggiungere una tabella o una colonna, o indagare un problema di dati o di accesso.
---

# Supabase

Progetto `beuixaqvebnnpeeplymx` («Budget», eu-central-1), via MCP Supabase.

## 🔴 L'utente non vuole vedere i dati degli utenti

Verifiche **solo per conteggi**: mai `select` di valori, email, importi o nomi.
Per capire lo stato di un account: `user_keys`, `auth.users.last_sign_in_at`,
conteggi per tabella.

## Migrazioni

- File in radice `supabase_*.sql`, **additivi e idempotenti**: si aggiungono,
  non si riscrivono (sono la storia dello schema per chi deploya da zero).
- Ogni DDL applicato con `apply_migration` va **replicato** nel file versionato.
- Applicare le `create function` **senza** test che sollevano eccezioni nella
  stessa transazione: il rollback si porta via anche la funzione.
- **Tabella nuova** ⇒ `user_id uuid NOT NULL` + FK a `auth.users(id) ON DELETE
  CASCADE` + 4 policy strict (`select`/`insert`/`update`/`delete` con
  `user_id = auth.uid()`) + indice su `user_id` + trigger `fv_lww_guard` +
  publication `supabase_realtime`.
- **Colonna nuova** ⇒ decidere se va cifrata (skill `cifratura`): un campo
  cifrato è `text` con tetto ≈ 1,34·n + 25, e lo schema deve accettarlo PRIMA
  che la migrazione del client parta.

## Regole nate da buchi veri

- **Le policy RLS si combinano in OR**: una sola `using (true)` sopravvissuta
  scavalca tutte le strict. Aggiungendo policy si droppano quelle aperte. Le RLS
  si cambiano solo via SQL versionato.
- 🔴 **Una `SECURITY DEFINER` scavalca le RLS**: se prende un `p_<x>_id`, quel
  parametro deve stare nel `where` anche per **restringere le righe**, non solo
  per autorizzare chi chiama (`fv_group_members` restituiva i membri di tutti i
  gruppi). Caccia da rifare a ogni `fv_*` nuova: in coda a
  `supabase_group_members_scope_fix.sql`.
- 🔴 **Dopo ogni `create function` con firma cambiata si ricontrollano i
  privilegi**: nasce con `EXECUTE` a `PUBLIC` (query in
  `supabase_rpc_execute_hardening.sql`). `search_path=public` sulle definer.
- **Deriva di schema**: ogni funzione in produzione sta in un file:
  `select proname from pg_proc … where proname like 'fv\_%'` contro il repo.
- **PostgREST tronca a 1000 righe e risponde successo**: ogni `.select()` su una
  tabella intera va paginata (`selectAllPaginated`, `.range()`).
- **Mai gli uuid legacy** `PRIMARY_ACCOUNT_ID` (`…001`) e `UNKNOWN_VENDOR_ID`
  (`…099`) come lookup o fallback: usare `getSystemVendorId` / `isSystem`.

## Verifiche di sicurezza

- Attacco simulato: JWT finti via `request.jwt.claims`, in una transazione con
  rollback, **solo conteggi**. Esito atteso: un estraneo autenticato legge,
  modifica e cancella 0 righe altrui e non tocca le chiavi E2EE.
- **Audit della cifratura** quando si aggiungono colonne: confrontare
  `information_schema.columns` con la mappa di `src/lib/storage/crypto-rows.ts`,
  poi contare per colonna le righe col prefisso dell'involucro (`\u0001fvenc1:`)
  senza leggerne i valori. Stringhe vuote «in chiaro» sono giuste.
- Difese attive: rate limit su `/api/market/*` (60 richieste/min per IP, per
  istanza: non ferma un attacco distribuito, `lib/rate-limit.ts`); password
  compromesse via HaveIBeenPwned in k-anonymity nei tre punti dove si imposta una
  password (fail-open voluto; quella di Supabase resta spenta); header e CSP in
  `security-headers.mjs`; l'account si elimina con `fv_delete_my_account()`
  (`supabase_delete_account.sql`): uid da `auth.uid()`, mai da un parametro,
  il resto va via in cascata (ogni FK verso `auth.users` è `on delete cascade`:
  una tabella nuova che non lo fosse bloccherebbe l'eliminazione).
- Periodicamente: `npm audit`, policy attive, advisor, log Vercel. Advisor al
  1° ottobre 2026 (`supabase_advisor_hardening.sql`): restano 34 avvisi VOLUTI,
  le 32 `fv_*` che l'app chiama via RPC più `fv_is_group_member` (la usano le
  policy) e la protezione password di Supabase (piano Pro, la facciamo noi).
  Una funzione di controllo usata solo da altre `SECURITY DEFINER` non va
  concessa ad `authenticated`.

## Auth e limiti

- 🔴 **Il rate limit auth è per progetto**, non per utente: un client che
  ritenta il rinnovo all'infinito blocca il login a tutti. Diagnosi: Logs →
  Auth, `remote_addr` + `grant_type`.
- Password sbagliata = **400**; `over_email_send_rate_limit` = **429**.
- L'SMTP incluso manda 2 email/ora e solo agli indirizzi del team: serve Resend
  col dominio.
- Registrazioni: Authentication → Providers → Email → `Enable signups`.

## Variabili d'ambiente

`.env.local` e segreti di GitHub: `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY` (la *publishable*). Nessuna chiave segreta
fuori da Supabase: il sito su Cloudflare è statico;
`TWELVE_DATA_API_KEY` / `EODHD_API_KEY` (inutili finché gli investimenti sono
spenti). 🔴 **Mai il prefisso `NEXT_PUBLIC_` sulle chiavi server.** Le chiavi
segrete le crea l'utente.

## Le migrazioni esistenti (tutte applicate)

| File | Cosa fa |
|---|---|
| `supabase_schema_v2.sql` | tabelle base, multi-conto, fornitori, budget per periodo |
| `supabase_subcategories.sql` | `parent_id` sulle categorie |
| `supabase_multi_tenant.sql` | `user_id` + RLS strict: la base di tutto |
| `supabase_planned.sql` | movimenti pianificati |
| `supabase_icons.sql` | icone delle categorie |
| `supabase_investments.sql` | portafogli, asset, operazioni + `investment_tx_id` |
| `supabase_sync.sql` | `updated_at`, trigger `fv_lww_guard`, publication realtime |
| `supabase_groups.sql` | gruppi, membri, condivisioni, funzioni `fv_*` |
| `supabase_scan_memory.sql` | memoria esercente → fornitore/categoria/conto |
| `supabase_receipts_storage.sql` | bucket `receipts` (ora in sola lettura) |
| `supabase_hardening.sql` | vincoli, limiti di lunghezza, MIME del bucket |
| `supabase_recurring_rules.sql` | `recurring_rules` + indice unico `(series_id, date)` |
| `supabase_e2ee_keys.sql` | `user_keys` (fuori da realtime di proposito) |
| `supabase_e2ee_group_keys.sql` | `group_keys` + `group_labels` |
| `supabase_e2ee_group_account_keys.sql` | `group_account_keys` |
| `supabase_rpc_execute_hardening.sql` | revoca `EXECUTE` a `anon`/`PUBLIC`, con verifica |
| `supabase_group_members_scope_fix.sql` | `fv_group_members` ristretto al gruppo, con la caccia alle definer |
| `supabase_profiles.sql` | nomi utente e foto cifrate, vincoli nel database |
| `supabase_group_invite_expiry.sql` | codici d'invito che scadono in 7 giorni |
| `supabase_group_identity.sql` | nome e foto del gruppo |
| `supabase_group_labels_parents.sql` | categorie padre nel dizionario condiviso |
| `supabase_group_labels_editable.sql` | nel dizionario ciò che un membro può scegliere |
| `supabase_group_edit_parity.sql` | col permesso di modifica, tutto come sul proprio conto |
| `supabase_recurring_skipped_dates.sql` | date saltate dei ricorrenti + `fv_group_skip_recurring_dates` |

`scripts/gdpr-export-user.sql`: esportazione dei dati di un utente (art. 15),
da incollare nel SQL Editor su richiesta dell'interessato.
