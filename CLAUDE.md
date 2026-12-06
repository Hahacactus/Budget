# BudgetBase — guida di progetto

App di **budget personale** (per tutti): movimenti, categorie a due livelli,
fornitori, budget per periodo, ricorrenti, report, più conti, scansione degli
scontrini, import/export Excel, condivisione fra account, italiano e inglese.
Next.js 14 + Capacitor 8: app nativa iOS/Android offline-first, e la stessa app
per Windows e Mac dentro Tauri.

Questo file è ciò che serve per ripartire da zero. Il resto sta altrove:

- **Cosa si è fatto e perché**: `git log` e GitHub
  (`https://github.com/Hahacactus/Budget`, privato). I commit descrivono
  l'effetto per l'utente.
- **Come si fa una cosa**: le skill in `.claude/skills/` (tabella in fondo).
- **Passi per l'utente**: `docs/`.

## Identità (non si toccano mai)

- Nome pubblico `BudgetBase`. Codename interno `familyvault`: chiavi
  `localStorage` `familyvault.*`, cache `fv-*` **invariati di proposito** (sennò
  si perdono i dati esistenti).
- Bundle id iOS **`app.iVault`** (V maiuscola), applicationId Android e
  identificatore Tauri **`app.budgetbase`**.
- Cartella `/Volumes/SamsungT9/Progetti/Budget_Famiglia` su disco esterno:
  ⚠️ **mai rinominarla** (si scollega il worktree git). DerivedData e simulatori
  sul disco interno, quasi pieno.
- Sito **budgetbase.it** su **Cloudflare** Workers gratis (DNS compresi; OVH
  resta registrar e inoltro di `support@`), pubblicato da GitHub Actions al push
  su `main` (`docs/cloudflare.md`, skill `pubblicazione`). L'utente **non paga**.
  Vercel (`budget-sooty-theta.vercel.app`) **in pausa** dal 5 ottobre: non
  cancellarlo finché le vecchie build che lo usano non sono scadute (il nome
  resterebbe libero per altri); piano in `docs/registro-trattamenti.md`
  («Dismissione di Vercel») · DB/Auth **Supabase** (progetto `beuixaqvebnnpeeplymx`).
  Non è FaceUnlockAI.

## Come lavorare con l'utente

- Si risponde **in italiano**, semplice: l'utente non è uno sviluppatore.
- 🔴 **L'utente non vuole vedere i dati degli utenti**: sul database solo
  conteggi, mai valori.
- 🔴 **Credenziali mai da Claude**: password, chiavi segrete, `.jks`, certificati
  li crea e li inserisce l'utente. Mai il prefisso `NEXT_PUBLIC_` sulle chiavi
  server.
- **Nel dubbio si chiede**: davanti a un bivio che cambia materialmente il lavoro
  (cosa cifrare, se una funzione sopravvive, se una scelta è reversibile) ci si
  ferma e si chiede; le convenzioni ordinarie si decidono e si dichiarano.
- **Si corregge su una prova, non su una deduzione**: un giro sbagliato costa una
  build all'utente.
- Commit e push solo quando l'utente lo chiede; prima del push `tsc` e
  `npm run build`. Mai cartelle nuove fuori dal progetto; i file obsoleti vanno
  nel Cestino, mai `rm`.
- Decisioni ferme: il **blocco con Face ID** resta com'è (non accenderlo, non
  proporlo); ⛔ **accesso con Apple/Google fermato**, non riproporlo (la E2EE
  parte dalla password); **tre notifiche sole**, col permesso chiesto da Apple
  appena finito il tutorial, e solo se non l'ha mai chiesto; verifica dell'età solo quella di
  Apple, solo dove la legge la impone (USA); **età minima 18 ovunque** (3
  ottobre, parere legale); tutorial, pallini e suggerimenti **solo sul
  dispositivo** (7 ottobre: salvarli sull'account aggiungeva una voce in App
  Privacy). Tutorial **4 passi** (conti, categorie, fornitori, movimento; 4
  novembre: era troppo lungo), menu insegnato solo al primo, poi l'app cambia
  pagina da sola: «da provare», si torna indietro con `MENU_OGNI_PASSO`.
  I suggerimenti di pagina (`PageTip`) spariscono da soli dopo 3 ingressi.
  Aperta la finestra, il tutorial **compila da solo** l'esempio (Conto
  corrente blu, Tecnologia, Apple, movimento da 1,99 con nota «Esempio del
  tutorial») e indica il bottone; il movimento resta, lo si elimina a mano.
- **Come si presenta l'app** (sito, store, testi): la privacy è un punto di
  forza da far vedere, ma non l'unico né sempre il primo; contano anche
  semplicità, budget, report, scontrini, condivisione.
- **Fine lavoro**: due hook di fine turno (agente Sonnet, `.claude/settings.json`)
  controllano che CLAUDE.md sia aggiornato (aggiunte **e** tolte) e che il
  messaggio finale dica se serve una build. Regole: skill `consegna`.

## Stato (6 dicembre 2026)

- **iOS**: **sull'App Store dal 26 ottobre 2026** (1.0, build 38;
  `https://apps.apple.com/app/id6795594158`, sul sito al posto di «Presto»).
  **1.1 (build 39) uscita** (13 novembre l'utente la usa dallo store). La
  correzione della tastiera nel movimento (13 novembre, provata sul
  simulatore) e i nomi lunghi su due righe (22 novembre, provati nel browser)
  vanno nella prossima: **1.2 (build 40)**, già alzata nel progetto il 6 dicembre, da archiviare e mandare su TestFlight. Nella 40 anche la
  revisione del 2 dicembre: il bug di un utente sulla 1.1 (categoria con nome
  lungo, il «+» faceva scorrere di lato la finestra del movimento: già
  corretto dal 22 novembre), lo «0» dell'importo che spariva, la data
  proposta dopo mezzanotte, budget annuali nel report e importi «1,234,567»
  nell'import (correzioni del 25 ottobre, ora su `main`). Nella 40 anche il
  bug di un utente del 4 dicembre: un'occorrenza di un ricorrente eliminata o
  spostata ricompariva; ora la regola ricorda le date saltate (`skipped_dates`,
  cifrata; `supabase_recurring_skipped_dates.sql` applicata il 4 dicembre).
  Nella 40 anche avvio più rapido e sagome di caricamento (4 dicembre) e il
  selettore del conto in alto su Movimenti, Budget e Report (nell'app c'era
  solo in Dashboard). Nella 40 anche il bug di un utente del 6 dicembre sul
  Mac (1.1): dopo la lente la finestra del movimento restava schiacciata in
  alto, tagliata; WebKit sul Mac non ascolta più la tastiera (mai provato su
  un Mac). Aggiornamenti: `docs/aggiornamento-app-store.md` (build e TestFlight:
  `docs/come-fare-una-build.md`, dove il percorso `Desktop` è obsoleto). 🔴 **Mai il
  binario del 28 luglio** (la sua tempesta di refresh dei token bloccava il login
  a tutti). L'utente candida **senza aspettare Xcode 27.1 definitivo** (3
  ottobre; all'uscita si fanno i controlli); stato DSA già sistemato.
  Scheda in `docs/app-store-listing.md`.
- **Account degli store**: Google Play creato (10 novembre, l'utente è nella
  Console alla schermata «Crea app»); Microsoft ancora da fare. Intestati ad
  **Alessio Filipetta** come quello Apple (`LEGAL_PUBLISHER`, deciso il 3
  ottobre): privacy e termini restano giusti così.
- **Email di contatto**: `support@budgetbase.it` (3 ottobre: inoltro OVH verso la
  Gmail dell'utente, risposte da Gmail via SMTP di Resend). Sta in
  `LEGAL_EMAIL` e in `delete-account/page.tsx`; sul sito dal 3 ottobre, nelle
  app dalla prossima build.
- **Android**: gira su un Galaxy A56 vero, mai pubblicata. Google Play:
  `docs/play-store-setup.md` (guida unica passo per passo; nome
  «BudgetBase», lingua predefinita en-US). Il 19 novembre, dopo
  gli avvisi di Play (offuscamento all'1%, edge-to-edge), l'`.aab` 1.0
  `versionCode` **2** ha R8 acceso (`minifyEnabled`, regole in
  `proguard-rules.pro`) ed `EdgeToEdge.enable`; provato sull'emulatore
  (Android 16), sta in Scrivania › «BudgetBase Google play store»
  (`BudgetBase-1.0-play-build2.aab`, chiave dell'utente): **superato**, non ha
  i nomi lunghi né la finestra del movimento del 22 e 26 novembre; per Play si
  rifà l'`.aab` con `versionCode` 3. Il `versionCode` 1 è già caricato e non
  si riusa. Gli usi deprecati rimasti sono dentro
  androidx/material di Google (solo Android vecchi): l'avviso può restare.
  🔴 La password della chiave è finita in chat: l'utente deve cambiarla
  (`keytool -storepasswd`), riscrivere `android/keystore.properties` e
  ricostruire l'`.aab`. `android/local.properties` punta all'SDK in
  `/Volumes/SamsungT9/Progetti/Android/sdk` (il vecchio percorso non esiste).
- **Computer**: Windows per il Microsoft Store, Mac Intel con un `.dmg` dal sito
  che si aggiorna da sé; compilati da GitHub Actions, si aprono (foto
  dell'avvio), ma accesso e chiavi mai provati su un computer vero. Mancano gli
  account e i certificati dell'utente (`docs/windows-store-setup.md`,
  `docs/mac-setup.md`). Dal 4 dicembre, sul computer con lo schermo grande,
  le Impostazioni aprono la sezione accanto all'elenco (provato nel browser).
- **Email**: da Resend col dominio `budgetbase.it` (SMTP di Supabase, mittente
  `noreply@budgetbase.it`, 30/ora), reset arrivato davvero il 1° ottobre;
  privacy e registro aggiornati. Resta all'utente: **Confirm email ON** in
  Supabase (`docs/supabase-email-setup.md` §3). Skill `pubblicazione`.
- **Sito e ricerca**: `https://budgetbase.it` online dal 30 settembre (`/` e
  `/en`; su Cloudflare dal 5 ottobre, `www` e `http` rimandano; DNSSEC di
  Cloudflare attivo dal 6 ottobre), Search Console e Bing verificati, home già indicizzata da Google (30
  settembre). Home rifatta l'8 novembre: poche parole, bottone App Store. Instagram `@budgetbase26` collegato (piè di pagina + `sameAs`,
  profili in `(public)/social.ts`); gli altri si aggiungono lì. Il nome BudgetBase lo usano anche altri nella finanza personale
  (budgetbase.eu, .org, thebudgetbase.com): l'utente lo tiene, senza marchio né
  domini extra. Passi suoi (Search Console, Bing, store, profili):
  `docs/google-e-ai.md`.
- **Nascoste, non cancellate** (`lib/features.ts`): investimenti (manca una fonte
  di prezzi con licenza) e import dagli estratti conto (tornerà rifatto).
- Distribuzione in tutto il mondo tranne Cina, Regno Unito, Russia, Bielorussia,
  Turchia, Arabia Saudita, Vietnam, Indonesia e, per ora, Canada; su Google
  Play esclusi anche gli **Stati Uniti** finché Android non ha il controllo
  dell'età di Google («Play Age Signals»). Solo EUR, USD e
  GBP (`lib/i18n/config.ts`). iOS minimo 17.

### Coda di lavoro aperta

- ⬜ Dopo l'audit legale (3 ottobre, **audit finale il 6**; fatto e aperto in
  `BudgetBase-Policy-TXT/seguito-revisione.md`, anche sulla Scrivania). Fatti
  il 6: Termini **2026-10-06** da riaccettare (anche senza account, con export
  ed eliminazione per chi rifiuta), backup Supabase e iCloud dichiarati, copia
  della foto nelle segnalazioni, niente email nei gruppi, nomi utente non
  enumerabili, HIBP via Worker, accordo Lorenzo/Alessio **firmato**. Scelte
  del Titolare contro il revisore: tutto il mondo tranne gli esclusi, nessun
  recapito postale. Aperti:
  - Blocco del download Mac per Paese mai provato dall'estero. Redirect URLs
    di `vercel.app` in Supabase da togliere, e Vercel da eliminare, quando la
    build nuova è sugli store;
  - all'utente: App Store 18+ con override e App Privacy (cinque voci),
    Google Data Safety, Microsoft IARC; casella dell'assistenza su OVH invece
    di Gmail. Nessuna richiesta a Supabase sui backup (scelta dell'utente, 7
    ottobre: i testi non promettono termini). Alessio gestisce le richieste
    privacy come responsabile art. 28 con la sua Gmail personale (Google
    titolare autonomo; le email le gira Lorenzo, le segnalazioni no). Accordo
    e addendum **firmati** (7 ottobre): non pubblici, nella cartella del
    revisore solo senza dati anagrafici;
  - dal revisore: matrice dei Paesi (ha offerto di farla); India (DPDP) da
    rivedere prima di maggio 2027;
  - da provare sul telefono: finestra dei Termini (con e senza account),
    segnalazione di una foto con l'email allegata, ML Kit sul Galaxy.

- ⬜ Finestra del movimento che si chiudeva da sola scegliendo categoria o
  fornitore (una volta su venti, mai riprodotta): dal 22 novembre si chiude
  solo con ✕, «Annulla» o salvando. Da confermare sul telefono; se capita
  ancora, la causa è un'altra (la finestra smontata, non un tocco fuori).
- ⬜ «Senza categoria» fisso in italiano in Home e Report (revisione del 25
  ottobre, da decidere con l'utente). Nel «Elimina» di un ricorrente,
  «Tutta la serie (0 future)» non fa nulla: le righe future non esistono più;
  per fermarlo si passa dalla lista dei ricorrenti.
- ⬜ Revisione della pagina Budget.
- ⬜ Consigliare da qualche parte di generare il codice di recupero.
- ⬜ Revisione dell'import: correggere le assegnazioni **per esercente**, non per riga.
- ⬜ Obiettivi di risparmio e patrimonio nel tempo — **si parte chiedendo**.
- ⬜ Qualche testo parla ancora di «un gruppo» al singolare.
- ⬜ Aggiornamento automatico del Mac mai provato da una versione all'altra.
- ⬜ Sul Mac, nella lista dei movimenti, due intestazioni di giorno disegnate
  una sopra l'altra (4 novembre), subito dopo aver cambiato i filtri. Nel
  browser (Chromium) cambiando e azzerando i filtri le posizioni restano giuste:
  sembra un difetto di disegno di WebKit sul Mac. Va riprodotta sul Mac.
- ⬜ Avvio più veloce, da confermare sul telefono: niente rete prima della
  prima schermata (1° ottobre); il 4 dicembre metà del JavaScript in meno
  all'avvio (Excel e grafici caricati quando servono), gruppi e membri
  dell'ultima apertura subito dalla memoria (`membership-cache.ts`) e una
  sagoma per pagina al posto dello schermo nero e delle scritte «caricamento»,
  che compare solo se l'apertura supera i 400 ms (sotto, scattava e sembrava
  un difetto).
  Da confermare anche il link di reset lasciato a metà (deve portare al login,
  non a «chiavi bloccate»).

## Architettura

- **Un solo codice** per web, iOS, Android e computer. `npm run build:native`
  produce l'export statico `out/` (senza `/api` e sito pubblico);
  Capacitor lo copia nelle app, Tauri lo usa sul computer. `npm run build:site`
  fa lo stesso per il sito, in `.site-out/` (con le pagine pubbliche).
- **Il web è chiuso**: `worker/index.mjs` (Cloudflare) lascia passare, a
  match esatto, il sito
  pubblico (`/` e `/en`; `/privacy`, `/cookie`, `/termini`, `/delete-account`,
  `/support`,
  ognuna già pronta per lingua in `(public)/[lang]/`), `/login/reset` e
  `/login/confirmed` (dove atterrano i link delle email) e i file statici
  (`download/` col blocco per Paese); il resto va a `/`. L'app non chiama
  route del sito: l'account si elimina con `fv_delete_my_account()` nel
  database.
- **Piattaforme**: `isNative()` vero in app e sul computer; `isDesktop()` spegne
  ciò che un computer non ha (`lib/desktop.ts`, piattaforma Capacitor `desktop`).
  Plugin nativi nostri registrati a mano (skill `ios`, `android`).
- **Storage** (`getRepository()`): **Sync** se nativo (locale + coda persistente
  verso Supabase, retry con backoff), altrimenti Supabase, altrimenti Local.
  Modalità **«solo su questo dispositivo»** (`storage/mode.ts`): nessun client
  Supabase, nessuna email; scelta con conferma e reversibile.
  - 🔴 **Entrare con un account esce sempre dalla modalità locale** e toglie i
    dati rimasti senza marcatore (`enterAccount` nel login); senza account non
    c'è «Esci». Il 7 ottobre «Esci» portava al login lasciando l'app locale.
  - 🔴 All'avvio si dipinge **prima il locale** (`loadFast()`), poi si allinea.
  - `load()` paginato: **PostgREST tronca a 1000 righe e risponde successo**.
  - Scritture multiple sempre in blocco (`bulkInsertTransactions` 200,
    `bulkUpdate`/`bulkDelete` 500), mai un `await` per riga.
  - Più dispositivi: last-write-wins per riga (`updatedAt` + trigger
    `fv_lww_guard`) e Realtime autenticato con `realtime.setAuth(jwt)`.
  - Foto degli scontrini **mai caricate**: restano sul dispositivo.
- **Auth** (nativa, client-side, sessione nelle Preferences): `AuthGate` fa
  entrare chi ha già fatto l'accesso **senza aspettare la rete**, ma **aspetta la
  chiave dal Portachiavi**. 🔴 Prima della prima schermata niente
  `getSession()`: col token scaduto lo rinnova in rete (uid da `lastKnownUid`).
  `userId()` usa `getSession()`, mai `getUser()`. 🔴 Una sessione venuta da un
  link della mail senza chiave sul dispositivo manda al login, non dentro.
  🔴 Il rinnovo del token si riaccende al ritorno in primo piano (iOS congela i
  timer). 🔴 **Il rate limit auth è per progetto**: un client che ritenta
  all'infinito blocca il login a tutti. Senza rete non si accede, e va detto
  (mappa in `lib/auth-errors.ts`).
- **Multi-utente**: ogni tabella ha `user_id` con RLS strict per utente; ogni
  insert include `user_id`; mai gli uuid legacy `…001`/`…099`. Dettagli e
  migrazioni: skill `supabase-db`.

### Cifratura end-to-end (dettagli: skill `cifratura`)

Si cifrano **testi e importi**; il server sa solo che un movimento esiste e
quando. Chiavi per conto (per poter condividere), personale, di gruppo, coppia
RSA; incartate dalla password (PBKDF2 600k).

- 🔴 **In lettura un valore in chiaro è un errore**; un importo che non si decifra
  interrompe il caricamento, mai uno zero.
- 🔴 **Ogni scrittura su un campo cifrato passa da `encryptOut`**, RPC di gruppo
  comprese; **spostare una riga fra conti = ricifrarla** (`moveRowsToAccount`).
- 🔴 Chiavi solo nell'archivio protetto del sistema (`lib/secure-store.ts`),
  **mai** nelle Preferences.
- 🔴 **Colonna nuova ⇒ decidere se cifrarla** e aggiornare
  `storage/crypto-rows.ts`: una colonna che manca dalla mappa resta in chiaro e
  nessun test se ne accorge.
- La migrazione gira sul client, per account, a lotti da 200.
- Password dimenticata: tre reti (vecchia password, link aperto nell'app, codice
  di recupero); senza, i dati si perdono, e lo dicono i Termini.

### Dominio

- **Conti**: ogni movimento ha un conto; `defaultAccountId()` = il primo dello
  stato, mai un uuid fisso. `store.deleteAccount(id, moveTo)` elimina un **conto**, non
  l'utente (quello è `fv_delete_my_account()`): movimenti, budget e ricorrenti
  passano a `moveTo`, o con `null` spariscono con lui. 🔴 I ricorrenti vanno
  spostati a mano: la FK li cancella a cascata.
- **Categorie**: due livelli (`parent_id`), `income | expense`; eliminando un
  padre i figli salgono.
- **Fornitori**: nome unico per utente; «Sconosciuto» di sistema
  (`isSystem`), non eliminabile.
- 🔴 **Il saldo conta la data** (`date <= oggi`), non il flag pianificato, e si
  calcola **solo in `getAccountBalance`**; non dipende dall'anno scelto.
- **Budget**: mensile, trimestrale o annuale (`monthKey` `2026-04` / `2026-Q2` /
  `2026`); `accountId: null` = complessivo.
- **Ricorrenti**: una regola (`recurring_rules`); l'occorrenza nasce alla sua
  data e `(series_id, date)` esiste una volta sola, anche in locale.
- **Gruppi**: un gruppo attivo alla volta; le scritture sul conto altrui passano
  da `scope-context`, ciò che scrive nel mio repo usa lo store non filtrato.
  Skill `gruppi`.
- Altre funzioni (notifiche, widget, Siri, scansione, impostazioni, nascoste):
  skill `funzioni`.

## Regole di scrittura del codice

1. TypeScript strict, zero `any`, nessun `@ts-ignore` senza motivo.
2. Errori con `errorMessage(e)` da `utils.ts`, non `String(e)`.
3. Date: `new Date("yyyy-mm-dd")` è mezzanotte UTC: usare `parseIsoDate`.
4. Un nome che viene da un altro utente passa da `sharedDisplayName`, mai grezzo.
5. File SQL di migrazione: si aggiungono, non si riscrivono.
6. Interfaccia: prima di toccarla la skill `interfaccia` (dialog, tastiera, tocco,
   safe area, 246 px, importi, `window.confirm` vietato).
7. Commenti nello stile del file, in italiano; si spiega il perché.
8. Le pagine grandi (reports, transactions, form del movimento, import) sono
   state rilette e promosse: non si ristrutturano. Le finestre del «+» del
   movimento stanno in `transactions/quick-create.tsx`.

## Comandi

```bash
npm run dev                          # http://localhost:3000
npm run build                        # controllo completo con lint, prima del push
node_modules/.bin/tsc --noEmit -p .
npm run build:native                 # export statico in out/
npm run build:site                   # il sito per Cloudflare in .site-out/
npx cap sync ios                     # obbligatorio dopo build:native
npm run apk                          # APK Android sul Desktop
node scripts/build-licenses.mjs      # public/licenses.txt, quando cambiano le dipendenze
```

Swift: compilare sempre con `xcodebuild` (skill `ios`). Test: skill `test`.

## Mappa del codice

```
src/
├── app/(main)/        pagine dell'app: dashboard, accounts, budget, categories,
│                      import, reports, scan, settings, sharing, transactions, vendors
├── app/(public)/[lang]/ sito pubblico, una copia per lingua: scarica, privacy,
│                      cookie, termini, delete-account
├── app/api/           market/* (prezzi, spento: tornando, va su un Worker)
├── app/login/         login, reset, confirmed
├── components/        ui/, settings/, legal/, onboarding/, native/, sharing/, …
├── lib/
│   ├── storage/       repository (local, supabase, sync), mode, crypto-rows,
│   │                  key-ring, migrate-e2ee, unlock, password-change
│   ├── crypto.ts · crypto-session.ts · secure-store.ts
│   ├── groups/        condivisione e scope-context
│   ├── analytics/     calcoli derivati, storico del saldo
│   ├── ocr/ · notifications/ · widget/ · profile/ · settings/ · i18n/
│   ├── store.tsx      StoreProvider + useStore: unica fonte di verità
│   ├── features.ts    interruttori delle funzioni nascoste
│   ├── desktop.ts     app per computer (Tauri)
│   └── types.ts
worker/index.mjs       chiude il web su Cloudflare (wrangler.jsonc)
ios/ · android/ · src-tauri/ · scripts/ (test e strumenti) · supabase_*.sql
```

## Skill e documenti

| Skill | Quando |
|---|---|
| `consegna` | fine lavoro: righe di build, CLAUDE.md, commit, push |
| `interfaccia` | componenti, layout, interazioni |
| `prove-browser` | verificare l'interfaccia senza simulatore |
| `cifratura` | storage, crypto, password, link delle email |
| `gruppi` | condivisione, profilo, nomi utente |
| `funzioni` | saldo, ricorrenti, notifiche, widget, Siri, scansione, impostazioni, computer |
| `supabase-db` | SQL, RLS, migrazioni, sicurezza, audit per conteggi |
| `ios` · `android` | codice nativo, compilazione, trappole |
| `test` | quale test lanciare per ogni area |
| `testi-legali` | privacy, cookie, termini, età |
| `pubblicazione` | store, Mac dal sito, dominio, Resend, Vercel |

| Documento | Per l'utente |
|---|---|
| `docs/app-store-listing.md` | scheda App Store: testi, screenshot, moduli, account demo |
| `docs/aggiornamento-app-store.md` | pubblicare un aggiornamento iOS, passo per passo |
| `docs/come-fare-una-build.md` | build iOS e TestFlight passo passo |
| `docs/play-store-setup.md` | Google Play |
| `docs/android-sul-tuo-telefono.md` | APK su un proprio telefono |
| `docs/windows-store-setup.md` · `docs/mac-setup.md` | app per computer |
| `docs/registro-trattamenti.md` | registro GDPR, con la matrice dei fornitori |
| `docs/procedure-privacy.md` | segnalazioni, richieste degli utenti, violazioni, pulizie |
| `docs/cloudflare.md` | il sito su Cloudflare: passi del trasloco |
| `docs/i18n.md` · `docs/supabase-email-setup.md` | traduzioni · email di Supabase |
| `docs/google-e-ai.md` | farsi trovare su Google, Bing e nelle AI |
