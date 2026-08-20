# BudgetBase — guida di progetto

App di **budget personale** (per tutti, non solo famiglie): movimenti, categorie
con sotto-categorie, fornitori, budget per periodo, movimenti ricorrenti, report,
multi-conto, investimenti, OCR scontrini, import/export Excel, condivisione fra
account, IT/EN. Next.js 14 + Capacitor (app nativa iOS/Android offline-first).

- **Nome pubblico**: `BudgetBase`. Codename interno `familyvault`, chiavi
  `localStorage` `familyvault.*`, cache `fv-*`: **invariati di proposito**, non
  rinominarli o si perdono i dati esistenti.
- **Bundle id iOS `app.iVault`** (V maiuscola) e **applicationId Android
  `app.budgetbase`**: identità registrate, non si toccano mai.
- Repo `https://github.com/Hahacactus/Budget.git` (privato) · path
  `/Users/lollo/Desktop/Budget_Famiglia` · hosting **Vercel** (auto-deploy su
  push a `main`, `budget-sooty-theta.vercel.app`) · DB/Auth **Supabase**.
- Niente a che vedere con **FaceUnlockAI** (`/Users/lollo/FaceUnlockAI`).

> ⚠️ Non rinominare la cartella `Budget_Famiglia`: scollega il worktree git e i
> tool "perdono" i file finché non torna al nome originale.

---

## Stato (19 agosto 2026)

- **iOS: APPELLO ACCOLTO (18 agosto).** L'App Review Board dichiara risolta la
  contestazione **5.6.4** e chiede di **ricandidare una build nuova**; una
  seconda email di App Review conferma che le risposte ai chiarimenti bastano e
  che la revisione prosegue. La scheda non è più sospesa.
  ⚠️ **La 5.6.4 è «App Quality»**, e il suo innesco letterale — troppe
  segnalazioni dei clienti, recensioni negative, rimborsi — **non può essere
  scattato qui**: l'app non è mai stata in vendita e non ha un solo utente.
  Resta quindi un segnale legato all'**account sviluppatore**, non a questa app,
  oppure il modo in cui il revisore ha vissuto una app in cui non riusciva a
  entrare. Conservare la lettera del Board: è la prova che quel punto è chiuso.
- **La submission è stata ritirata dall'utente** («Rifiutata dallo
  sviluppatore»): la revisione era ripartita da sola sulla build vecchia e si è
  preferito fermarla. **Non serve nessuna autorizzazione di Apple per
  ripresentarla**: lo stato lo ha prodotto lo sviluppatore e lo sviluppatore lo
  scioglie creando una submission nuova. Si aspetta solo la coda normale.
  🔴 **E fermarla è stato giusto**: la build ferma su App Store Connect è quella
  del 28 luglio, cioè **quella con la tempesta di refresh dei token** — il
  difetto che saturava il rate limit auth di progetto e **impediva l'accesso a
  chiunque**, revisore compreso. Ricandidare *quel* binario significava
  riconsegnare al revisore la stessa app rotta.
- Testi, screenshot e risposte dei moduli in `docs/app-store-listing.md`. Nome
  sullo store `BudgetBase · Personal Budget` / `BudgetBase · Budget personale`
  ("BudgetBase" da solo era già riservato da un altro sviluppatore).
- **Prima di ricandidare** serve `npm run build:native` → `npx cap sync ios` →
  archivio nuovo con **build number incrementato nei DUE target**. Fra il 28
  luglio e oggi sono entrati: cifratura E2EE, notifiche, widget, Siri, import
  bancario, più gruppi condivisi, profili e tutte le correzioni di agosto.
- **Gli 8 screenshot iPad vanno rifatti**: l'arco grigio in basso a destra è la
  cornice della finestra del Simulatore, non un bug della app — catturare senza
  chrome (`xcrun simctl io … screenshot`) o da device reale. Non ritoccarli a
  pixel: già provato, distrugge bordi e ombre delle card.
- **Android**: progetto generato e compilato, parità OCR verificata su emulatore.
  **Primo avvio su hardware vero il 10 agosto** (Galaxy A56, Android 16): la app
  si chiudeva subito dopo l'accesso — causa `kotlin-stdlib` forzato a una
  versione vecchia, vedi le trappole native. Restano da provare sul telefono
  fotocamera dal vivo, biometrico e share sheet.
  Pubblicazione su Play **non avviata**: manca l'account (25 $ una tantum) e la
  chiave di firma. Il `signingConfig` legge `android/keystore.properties`
  (ignorato da git), assente = build di release non firmata. Procedura completa
  in `docs/play-store-setup.md`. ⚠️ Il `java` di sistema è **Java 8**: le build
  Android vogliono `JAVA_HOME` sul JDK 21 di Android Studio.
- **Conferma email SPENTA** (deciso il 9 agosto). L'SMTP integrato invia **2
  email all'ora in tutto il progetto** e quel tetto **non è alzabile**, nemmeno
  su Pro: solo un SMTP proprio sblocca l'impostazione. Misurato nei log del 9
  agosto — una conferma partita e quattro `/signup` di fila a **429 `email rate
  limit exceeded`**; dal lato utente sembra che «la mail una volta su due non
  arriva», e la terza persona che si registra nella stessa ora resta fuori,
  revisore Apple compreso. Si riaccende **quando c'è il dominio** e con esso
  Resend (§3 di `docs/supabase-email-setup.md`, dove stanno anche i template
  già a `token_hash` e la redirect allowlist ⭐fatta).
  Il codice regge entrambi gli stati senza modifiche: senza conferma `signUp`
  restituisce già una sessione e la registrazione nativa crea le chiavi E2EE
  subito (`setUpKeysForNewUser`), che è il percorso migliore dei due.
  ⚠️ Un `200` su `/recover` **non prova che l'email sia partita**: per
  anti-enumeration GoTrue risponde 200 anche a un indirizzo inesistente.
- **In sospeso, lato utente**: dominio (sito marketing + mittente Resend);
  eventuale rotazione della `SUPABASE_SERVICE_ROLE_KEY` (incollata in chat una
  volta).
- `SUPABASE_SERVICE_ROLE_KEY` **non è su Vercel Preview**: le deploy di preview
  non possono eliminare account.

---

## Minimizzazione dei dati — direzione presa (8 agosto 2026)

L'utente **non vuole poter vedere i dati degli utenti**. Fatto e da fare:

- ✅ **Immagini scontrini mai più caricate.** `pushReceiptImage` è un no-op: le
  foto restano sul dispositivo. Il bucket `receipts` è in **sola lettura** —
  serve solo alle immagini caricate prima del cambio, e si svuota da sé. È la
  categoria più rivelatrice (luogo, ora, salute se è una farmacia) e non serve
  ai report.
- ✅ **Modalità «solo su questo dispositivo».** `src/lib/storage/mode.ts` è il
  punto di verità unico; la leggono `getRepository()` e `AuthGate`. Senza
  account non esce niente: nessun client Supabase creato, nessuna email
  raccolta. Si sceglie dal login (solo nativo: sul web il gate è il middleware,
  che gira sul server e non vede `localStorage`). Default `cloud`, così chi ha
  già un account non si accorge di nulla. Fixture:
  `scripts/test-storage-mode.ts`.
  **Nessuna migrazione locale↔cloud**: si passa esportando in Excel e
  reimportando. Costruirla sarebbe over-engineering, l'import esiste già.
  ⚠️ **La scelta deve essere reversibile e confermata.** Il bottone «Usa senza
  account» sta sotto il form di accesso ed è facilissimo toccarlo per sbaglio
  quando il login non riesce al primo colpo: chi ha già un account si ritrovava
  l'app **vuota** e — mancando una via di ritorno — nessun modo di uscirne
  (successo l'8 agosto). Ora chiede conferma dicendo che l'app partirà vuota, e
  le Impostazioni hanno «Accedi con il tuo account» per tornare al cloud.
- 🔨 **Cifratura end-to-end — in corso.** L'app **non si pubblica** finché non
  è finita: è una decisione dell'utente, quindi non c'è fretta e si fa bene.
  - ✅ **Nucleo**: `src/lib/crypto.ts` — AES-256-GCM per i contenuti, DEK
    casuale incartata da una KEK derivata dalla password (PBKDF2-SHA256 600k).
    Due livelli perché il cambio password deve re-incartare la sola chiave, non
    ricifrare 4482 movimenti. Involucri con prefisso `fvenc1:` /
    `fvkey1:`: il carattere di controllo rende impossibile confondere un
    testo utente con un cifrato, e il numero di versione permetterà di passare
    ad Argon2id senza toccare i dati. 30 asserzioni in `scripts/test-crypto.ts`.
  - ✅ **In lettura un valore in chiaro è un ERRORE** (10 agosto): `decryptText`
    lo rifiuta. Prima passava intatto per permettere la migrazione, e finché
    passava un server ostile poteva sostituire un involucro con un valore a sua
    scelta — un importo, un nome — e l'app lo mostrava come autentico. Con
    AES-GCM un cifrato manomesso non si apre; il chiaro si "apriva" sempre, ed
    era l'ultima strada per iniettare un dato dall'esterno.
    ⚠️ La tolleranza **non si è potuta togliere del tutto**: la migrazione
    rilegge le righe ancora in chiaro per confrontarle con quelle cifrate, e
    senza morirebbe. Vive in `decryptTextAllowingPlain` / `decryptRow(…, true)`
    ed è ammessa in **tre soli percorsi**, tutti su dati NOSTRI che stanno per
    essere cifrati: verifica della migrazione, `moveRowsToAccount`,
    `publishMyLabels`. In lettura mai — se serve lì, il problema è un altro.
    ⚠️ Il prezzo: un account con le chiavi ma **non ancora migrato** ora si
    ferma invece di funzionare in chiaro. In pratica non capita — la migrazione
    gira PRIMA del `load()` sia all'accesso sia al riavvio — e si ripara da sé
    al lancio dopo; ma se un giorno ricompare un'app che "non carica" su un
    account vecchio, la causa è questa e si guarda `lastMigrationError`.
  - ✅ **Tabella `user_keys`** (`supabase_e2ee_keys.sql`): la DEK incartata,
    RLS strict, guardia LWW, **fuori da realtime di proposito**.
  - **DECISO l'8 agosto, non rimetterlo in discussione senza motivo:**
    1. **Si cifrano testi E IMPORTI.** Il server saprà solo *che* esiste un
       movimento e *quando*. Conseguenza: cadono i `check (amount >= 0)` e i
       tetti di lunghezza, e `amount` diventa testo — ogni calcolo dipende
       dalla decifratura riuscita.
    2. **La condivisione resta.** Quindi le chiavi vanno organizzate **per
       conto/portafoglio**, non per utente: è l'unità che si condivide. Ogni
       utente ha in più una coppia di chiavi per ricevere quelle altrui.
       ⚠️ La revoca smette di essere retroattiva: chi ha già decifrato
       conserva. È inevitabile con la E2EE, va scritto nei Termini.
  - ✅ **Primitive di condivisione** in `crypto.ts`: coppia RSA-OAEP 3072 per
    utente (3072 e non 4096 — misurato: keygen 40 ms contro 838 ms, per un
    margine che arriva comunque oltre il 2030), incarto di una chiave con la
    pubblica del destinatario, chiave privata incartata dalla password.
  - ✅ **`group_keys` + `group_labels`** (`supabase_e2ee_group_keys.sql`).
  - **Gerarchia delle chiavi — quattro livelli, decisa e da non reinventare:**

    | Chiave | Copre | Dove sta |
    |---|---|---|
    | coppia RSA per utente | riceve le chiavi altrui | pubblica in chiaro, privata incartata dalla password |
    | chiave personale | ciò che non si condivide: categorie, budget, memoria scansioni | `user_keys.wrapped_dek` |
    | chiave per conto | i contenuti dei movimenti di quel conto | `accounts.wrapped_key` (personale) + `group_account_keys` (incartata con la chiave di gruppo) |
    | chiave di gruppo | il dizionario delle etichette condivise | `group_keys`, una riga per membro |

  - **Perché serve il dizionario** (`group_labels`): un membro che apre un conto
    condiviso vede importi e date ma non *di cosa si tratta*, perché il nome
    della categoria è cifrato con la chiave personale del proprietario. I
    fornitori no — `transactions.vendor` è già denormalizzato sulla riga e
    viaggia con la chiave del conto. Scartata l'alternativa di denormalizzare
    anche il nome della categoria: avrebbe reso costoso rinominarla (riscrivere
    tutti i movimenti) invece che una riga per gruppo.
  - ✅ **Ciclo di vita delle chiavi**: `src/lib/crypto-session.ts` — creazione
    ⚠️ **Nel Keychain vanno la chiave personale E la coppia RSA**, su due
    `server` distinti (il plugin restituisce una sola coppia per server).
    L'assunto «la RSA serve solo quando si accettano condivisioni, e lì la
    password è appena stata chiesta» era falso: **ricevere la chiave di un
    gruppo È accettare una condivisione**, e capita quando l'altro membro apre
    l'app — mesi dopo il tuo ultimo accesso digitato. Senza, chi riceveva una
    chiave non riusciva ad aprirla e restava «in attesa» per sempre.
    alla registrazione, sblocco con password, cache nel **Keychain iOS /
    Keystore Android** (via `@capgo/capacitor-native-biometric`, **mai** nelle
    Capacitor Preferences: su iOS sono `NSUserDefaults`, un plist che finisce
    nei backup). Le righe create prima della coppia RSA si completano da sole al
    primo accesso. 41 asserzioni in `scripts/test-crypto-session.sh`.
  - **Password dimenticata — tre reti**, in ordine di solidità. Nessuna
    sostituisce le altre, e chi non ha nessuna delle tre perde i dati:
    1. `rewrapWithOldPassword` — l'utente esibisce la **vecchia password**.
       Non dipende da niente, funziona su qualunque dispositivo. ✅ Collegata
       in `components/native/change-password-setting.tsx`. **Chiede la vecchia
       password anche a sessione attiva**: fidarsi della sessione significa che
       chi cambia password da un dispositivo con le chiavi bloccate si rende i
       dati illeggibili senza un avviso.
       ⚠️ Sono **due scritture su sistemi diversi** (`user_keys` e Supabase
       Auth) senza una transazione che le tenga insieme: prima gli involucri,
       poi la password, e se la seconda fallisce la prima **si annulla**.
       L'ordine e il ripristino stanno isolati in `storage/password-change.ts`
       — senza import, così si provano davvero: 12 asserzioni in
       `scripts/test-password-change.sh`.
    2. `rewrapForNewPassword` — ✅ collegata in `/login/reset`, chiamata
       **prima** di `updateUser`: se fallisce non si cambia niente e si
       riprova, mentre l'ordine inverso lascia la password nuova su involucri
       vecchi ed è senza ritorno.
       ⚠️ **In pratica non scatta quasi mai**: il link della mail apre Safari,
       non l'app, e senza chiavi sbloccate non c'è niente da re-incartare.
       Per farla scattare servirebbe `applinks` nell'AASA (oggi c'è solo
       `webcredentials`). Finché non c'è: **un reset via email su un account
       cifrato rende i dati illeggibili**, tranne sui dispositivi che tengono
       ancora la chiave nel Keychain.
    3. `unlockWithRecoveryCode` — codice da 120 bit, alfabeto senza caratteri
       ambigui, tollerante su minuscole e spazi. **Facoltativo e nascosto nelle
       impostazioni**: chi non lo cerca non deve sapere che esiste. ✅ UI in
       `components/native/recovery-code-setting.tsx`, **due stati dello stesso
       argomento**: a chiavi aperte lo genera, a chiavi bloccate lo usa — ed è
       l'unica schermata da cui si esce da una password reimpostata. Usarlo
       **ri-incarta subito sotto la password attuale**: un codice che serve a
       ogni accesso finisce in un blocco note. L'errore è generico di
       proposito, per non dire a chi tenta quale metà ha indovinato.
  - ✅ **Quali campi si cifrano**: `src/lib/storage/crypto-rows.ts`, con la
    mappa tabella→campi. Sta **fra PostgREST e i mapper**, che restano funzioni
    pure sincrone: renderli async avrebbe voluto dire riscrivere ogni
    `.map(fromTxRow)` di `supabase.ts` come `Promise.all`.
    Restano in chiaro per necessità: `id`, `user_id`, le FK, `date`
    (paginazione), `created_at`/`updated_at` (guardia LWW), e gli enum chiusi
    (`kind`, `period`, `frequency`, `checked`, `planned`) — cifrarli non
    nasconderebbe nulla e romperebbe i `check`. In chiaro anche i **prezzi di
    mercato**: sono dati pubblici di borsa, uguali per tutti.
    ⚠️ **Gli importi non hanno valore di ripiego**: una decifratura fallita
    **interrompe il caricamento** invece di produrre uno zero che falserebbe
    saldi e report in silenzio. 42 asserzioni in `scripts/test-crypto-rows.sh`,
    fra cui che gli importi non si arrotondino nel giro.
  - ✅ **Quale chiave apre quale riga**: `src/lib/storage/key-ring.ts`.
    I movimenti usano la chiave del loro **conto**, tutto il resto la personale.
    ⚠️ **Ogni conto ha la sua chiave dalla nascita, condiviso o no**
    (`accounts.wrapped_key`, incartata con la personale del proprietario):
    condividere diventa "incarta una chiave che esiste già", istantaneo. Con la
    chiave assegnata solo al momento della condivisione avremmo dovuto
    **ricifrare tutti i movimenti del conto** — migliaia di righe, e se si
    interrompe a metà il conto resta in due forme. 18 asserzioni in
    `scripts/test-key-ring.sh`. Le chiavi aperte stanno in una cache per conto:
    un `load()` di 4482 movimenti su 3 conti fa 3 aperture, non 4482.
  - ✅ **Cablato in `supabase.ts`**: `load()` decifra e le 14 scritture cifrano.
    ⚠️ **Inerte finché non esiste una sessione sbloccata**: senza chiavi i
    metodi restituiscono le righe intatte. È voluto — permette di avere il
    percorso in piedi mentre i dati sono ancora in chiaro, e di accenderlo con
    la migrazione invece che con un rilascio "tutto o niente".
    Nel `load()` **l'ordine non è arbitrario**: i conti per primi, perché
    aprono le chiavi con cui tutto il resto si decifra.
  - ✅ **Migrazione**: `src/lib/storage/migrate-e2ee.ts`, provata su **4482
    righe** (la dimensione vera) in `scripts/test-migrate-e2ee.sh` — 0,11 ms a
    riga, quindi ~0,5 s per l'intero database. È **idempotente** (rieseguirla
    non fa danni), **riprendibile a lotti da 200**, e **verifica ogni lotto
    ridecifrandolo prima di considerarlo fatto**: una chiave sbagliata produce
    un cifrato validissimo che non si riaprirà mai, e l'errore deve emergere
    sul primo lotto — quando gli originali sono ancora in chiaro nel database.
    Uno stato misto (metà cifrato, metà no) è **legittimo**: `decryptText` fa
    passare il chiaro, l'app funziona, e la ripresa finisce il lavoro.
    ⚠️ **Gira sul CLIENT e non può essere altrimenti**: le chiavi non lasciano
    il dispositivo, quindi non esiste una versione SQL di questa operazione —
    né una branch Supabase su cui provarla (le branch replicano lo schema, non
    i dati).
    ⚠️ **Ne segue che è PER-ACCOUNT**: i dati di un account restano in chiaro
    finché *quell'* account non fa un accesso nell'app nativa. Non è un difetto
    ed è inutile cercarlo nel codice — verificato l'8 agosto, quando su 4482
    movimenti ne risultavano cifrati 2248: i restanti erano di account che non
    accedevano da luglio. Prima di indagare un "non si cifra", guardare
    `user_keys` e `auth.users.last_sign_in_at`.
  - ✅ **Orchestrazione**: `SupabaseRepository.migrateToE2EE()` legge, migra a
    lotti e riscrive; `createKeys()` / `unlockKeys()` gestiscono la riga
    `user_keys`. La migrazione dà **prima** una chiave a ogni conto e
    portafoglio: senza, i movimenti finirebbero sotto la chiave personale e
    sarebbero illeggibili a chi riceve il conto condiviso.
  - ✅ **Cablato all'accesso**: `src/lib/storage/unlock.ts` è il ponte fra
    "ho fatto l'accesso" e "posso leggere i miei dati". Registrazione → chiavi
    create prima di ogni scrittura; accesso → sblocco + migrazione silenziosa;
    riavvio → chiave dal Keychain **e la migrazione riprova** (le serve la sola
    chiave personale: la coppia RSA riguarda la condivisione); logout → chiavi
    cancellate insieme ai dati locali. Tutto **best-effort**: se la cifratura
    non si attiva l'utente entra lo stesso e vede i dati in chiaro.
    ⚠️ **Senza il tentativo al riavvio un account che resta connesso non
    riproverebbe mai** dopo un errore, e i dati resterebbero in chiaro a tempo
    indeterminato. Il flag `familyvault.e2ee.migrated` (vale l'uid, non `true`,
    perché su un dispositivo con più account non deve zittire gli altri) salta
    la rilettura quando non è rimasto niente da fare.
    ⚠️ **Solo nativo.** Sul web l'accesso passa da una POST a una Route
    Handler e da un redirect: la password non esiste mai sul client, quindi gli
    involucri non si possono aprire. Coerente con la web app che sparirà.
  - ✅ **Condivisione cifrata** (9 agosto): `src/lib/groups/group-crypto.ts`.
    Prima mostrava **NaN** — le righe dei co-membri sono cifrate con la chiave
    del LORO conto e non esisteva nessun percorso per aprirle. Tre livelli:
    chiave di gruppo (in `group_keys`, incartata con la pubblica RSA di ogni
    membro) → chiavi dei conti (`group_account_keys`, incartate con quella di
    gruppo) → dizionario dei nomi (`group_labels`).
    ⚠️ **Cambiata di proposito la decisione dell'8 agosto**: la chiave del
    conto non è incartata per ogni membro ma con la chiave di gruppo. Motivo
    operativo: con l'incarto per-membro, far entrare qualcuno richiede che
    OGNI proprietario torni online, e chi non apre l'app lascia il nuovo
    membro con metà dei dati. Così entrare costa **un solo incarto**, che può
    fare chiunque sia già dentro. L'accesso non cambia: le condivisioni sono
    per gruppo.
    ⚠️ `fv_group_*` restituisce **solo le righe altrui** (`user_id <>
    auth.uid()`): non esiste una scorciatoia che decifri "i propri" da qui.
    ⚠️ `group_labels.owner_user_id` e' NOT NULL **senza default**, al contrario
    di `group_account_keys`: ometterlo faceva fallire l'insert e l'errore
    arrivava all'utente come «serve la connessione». Depositare e' best-effort
    — serve agli ALTRI — e non deve mai impedire di leggere.
    ⚠️ La chiave di gruppo sta in `group_keys` in **due involucri**: uno con
    la pubblica RSA (per consegnarla) e uno con la propria chiave personale
    (`wrapped_for_self`). Il secondo non è ridondanza: la coppia RSA **non
    torna dal Keychain**, quindi senza di esso la vista condivisa funzionava
    solo subito dopo un accesso digitato e tornava a mostrare involucri al
    riavvio.
    ⚠️ **Le RLS di `user_keys` e `group_keys` rendono ciechi verso gli altri
    membri** (`user_id = auth.uid()`), e le due conseguenze sono state due bug
    veri: non si leggeva la chiave PUBBLICA altrui (la consegna falliva in
    silenzio) e non si vedeva che la chiave di gruppo esisteva già (se ne
    sarebbe creata una seconda, spaccando il gruppo in due metà che non si
    leggono a vicenda). Si passa da `fv_group_public_keys` e
    `fv_group_key_holders`: allargare quelle policy non è un'opzione — RLS
    filtra le righe, non le colonne, e lì dentro ci sono gli involucri della
    password. 15 asserzioni in `scripts/test-group-crypto.sh`.
  - ✅ **Termini** (§5), in italiano e inglese: la revoca della condivisione
    **non è retroattiva**; la password è la chiave e **non esiste una copia di
    riserva**, quindi nessuna richiesta di assistenza recupera i dati; le due
    strade per non perderli (cambio dall'app, codice di recupero) e il fatto
    che il reset via email **non** apre ciò che è già cifrato.
    ✅ **Avviso nel reset password**: è l'unico momento in cui l'utente può
    ancora fermarsi prima di rendere illeggibili i dati.
  - ✅ **Lo schema deve accettare il cifrato PRIMA che la migrazione parta**
    (in coda a `supabase_e2ee_keys.sql`). ⚠️ È il contrario di quello che
    sembra, e l'ho sbagliato **due volte**: prima i `numeric` degli importi
    (un testo cifrato non ci entra), poi i tetti di lunghezza sui testi (un
    ISIN di 12 caratteri cifrato ne diventa 53). Ogni volta la migrazione si
    fermava sulla prima tabella incompatibile. Regola per le colonne future:
    **un campo che verrà cifrato dev'essere `text` e con un tetto ≈ 1,34·n + 25**.
  - ⚠️ **Un campo cifrato con la chiave sbagliata è invisibile a
    `needsMigration`**: è già cifrato, quindi sembra fatto. La migrazione lo
    riconosce provando ad aprirlo con la chiave che gli spetta, e in lettura
    `decryptRowTryKeys` ripiega sulla personale — senza, `load()` si
    interrompeva e l'app appariva **vuota**. Successo l'8 agosto su 19 righe.
  - ⚠️ **Ogni `.select()` che deve coprire una tabella intera va PAGINATA**:
    PostgREST tronca a 1000 righe e restituisce un successo. Vale per la
    migrazione come per `load()` — `selectAllPaginated()` in `supabase.ts`.
  - ✅ **Chiavi bloccate: l'app lo dice.** `looksEncrypted()` riconosce le
    righe cifrate quando non c'è nessuna chiave e fa lanciare `KeysLockedError`
    invece di restituirle intatte; lo store lo distingue da un errore
    qualunque, e `KeysLockedGate` mostra cosa è successo con le due vie
    d'uscita (esci e rientra · codice di recupero). ⚠️ Il ripiego "restituisci
    le righe com'erano" resta per lo stato MISTO durante la migrazione — quello
    è legittimo; qui il punto è non far passare un involucro per un importo.
  - ✅ **`applinks` acceso** (9 agosto): il link della mail apre l'app invece
    di Safari, che è l'unico posto dove la chiave può seguire la password
    nuova. Tre pezzi che devono esserci TUTTI: la voce `applinks` nell'AASA,
    l'entitlement (con `?mode=developer`, sennò iOS legge l'AASA dalla CDN
    Apple, che lo tiene in cache per ore e su una build di sviluppo si prova
    la versione vecchia), e `deep-link-handler.tsx` che instrada.
    ⚠️ Due trappole già pagate altrove, evitate qui: la query si perde nel
    cambio pagina del WebView — il token viaggia anche in `localStorage`
    one-shot (`familyvault.deeplink`) e la pagina di reset lo consuma se
    l'URL è vuoto — e `rewrapKeysForNewPassword` **tenta il Keychain**, perché
    l'app aperta da un link non ha niente di sbloccato e senza quel tentativo
    la rete non sarebbe mai scattata.
    ⚠️ **Ad app CHIUSA l'evento `appUrlOpen` non arriva**: iOS consegna l'URL
    al lancio, prima che il listener esista, e nessuno lo raccoglie. L'utente
    tocca il bottone della mail, l'app si apre sul login e **non succede
    niente** — un link che vale una volta sola, bruciato. Si recupera solo con
    `App.getLaunchUrl()` all'avvio (dedup sull'URL: altrimenti a app aperta
    l'evento e l'URL di lancio lo consegnano due volte). Sintomo gemello di un
    link morto, si distinguono dai log auth: **nessun `/verify` = il click non
    è mai partito**; un `/verify` con errore = token scaduto o già speso.
    Accendere `applinks` senza questo era un peggioramento — prima il link
    almeno apriva Safari e funzionava.
  - ⚠️ **Il limite delle email NON è il limite dei tentativi**, e confonderli
    fa incolpare l'utente di niente. Verificato nei log auth: le password
    sbagliate rispondono **400** («Invalid login credentials»), i **429** sono
    `over_email_send_rate_limit`, cioè il tetto d'invio dell'SMTP integrato.
    Codici e messaggi separati (`emailratelimit`). La cura vera è un SMTP
    proprio.
  - ⚠️ **`getUser()` è una chiamata di rete**, e il tetto di richieste del
    progetto è condiviso fra TUTTI gli utenti: sprecarne una avvicina il
    momento in cui a qualcun altro viene rifiutato l'accesso. Nei log `/user`
    era il percorso più battuto (45 chiamate). L'uid si tiene in cache.
  - ⚠️ **Ogni scrittura che tocca un campo cifrato deve passare da
    `encryptOut`.** Tre lo saltavano, e nessuna dava errore: la modifica in
    blocco (`amount`, `notes`, `vendor` in chiaro a ogni edit multiplo), il
    movimento di cassa collegato a un'operazione di investimento, e il
    riassegnamento al fornitore di sistema. Trovate il 9 agosto rileggendo
    tutte le `insert/upsert/update` una per una, non da un sintomo.
    ⚠️ Una `update` che copre PIÙ righe non può cifrare una volta sola: la
    chiave cambia da conto a conto. Si passa da `updateTxWithEncrypted`, che
    raggruppa per conto.
    ⚠️ **E le scritture non stanno solo in `supabase.ts`.** Le RPC `fv_group_*`
    sono scritture a tutti gli effetti: `fv_group_add_transaction` prendeva
    l'importo come `numeric` e lo inseriva in chiaro. Il confine giusto è
    **permesso al server, contenuto al client** — la funzione SQL sa CHI può
    scrivere, non deve poter leggere COSA.
  - ⚠️ **Spostare una riga fra conti significa RICIFRARLA**, e vale per i
    movimenti **e per i budget** (entrambi in `ownerAccountOf`; i budget
    sembrano anagrafica e non lo sono). Cambiare `account_id` e basta lascia la
    riga chiusa con una chiave che nessuno andrà più a cercare. Se il conto di
    partenza viene poi **eliminato**, il suo `wrapped_key` sparisce con lui e
    quelle righe non si riaprono mai più. Si passa da `moveRowsToAccount`.
    13 asserzioni in `scripts/test-move-account.sh`, due delle quali
    riproducono il difetto.
  - **Audit della cifratura, 10 agosto 2026** — sei difetti trovati e chiusi
    (i tre qui sopra, il prezzo manuale in chiaro, la scrittura condivisa in
    chiaro, i nomi delle categorie mostrati come involucri nel form condiviso).
    Verificato pulito: copertura dei dati **100% per ogni utente che ha le
    chiavi** (il residuo in chiaro è di 3 account dormienti senza `user_keys`),
    tutte le 32 scritture di `supabase.ts` passano da `encryptOut` (le 7 su
    `user_keys` scrivono involucri di proposito), nessun valore o chiave nei
    log.
    ⚠️ **Il metodo che ha trovato di più, da rifare quando si aggiungono
    colonne**: confrontare `information_schema.columns` con la mappa di
    `crypto-rows.ts` — una colonna che esiste nel DB e manca dalla mappa è in
    chiaro e nessun test se ne accorge — e poi contare per colonna quante righe
    hanno il prefisso dell'involucro, **senza mai leggerne i valori**. Le
    stringhe vuote risultano "in chiaro" ed è corretto: `encryptRow` le salta
    di proposito.
  - ⚠️ PBKDF2 misurato: 600k iterazioni = **69 ms** su M-series (scala lineare,
    quindi le iterazioni si applicano). È la raccomandazione OWASP, ma PBKDF2
    è parallelizzabile su GPU: Argon2id sarebbe più solido e costerebbe una
    dipendenza WASM. Decisione rimandata, il formato la consente.
  - Non toglie il ruolo di Titolare, ma attiva l'esonero dell'art. 34 par. 3
    lett. a in caso di violazione.
- La **web app è destinata a sparire** (resta il sito pubblico: `/privacy`,
  `/termini`, `/scarica`, `/delete-account` sono richiesti da Apple). È questo
  che rende la E2EE forte davvero: nel nativo il codice è firmato e non si può
  sostituire di nascosto.

---

## Dopo la cifratura — coda di lavoro (decisa il 9 agosto 2026)

Nell'ordine in cui l'utente le ha elencate. Nessuna è iniziata; UI e dettagli
si decidono quando si arriva, non prima.

1. ✅ **Notifiche** (10 agosto). Tre sole, decise col committente — niente
   riepilogo settimanale, niente countdown di fine mese, niente «non registri
   spese da N giorni»: sono quelle che fanno spegnere anche le altre.
   - **Riepilogo mensile**, il **1° di ogni mese alle 09:00** — a calendario,
     non a 30 giorni dall'installazione. Il tocco porta su
     `/reports/month?key=<mese chiuso>`.
   - **Ricorrente in scadenza**, il giorno prima alle 09:00, con nome e importo
     ESATTI: è l'unica famiglia che li può portare, perché data e importo sono
     già scritti nella regola.
   - **Budget: un avviso all'80% e uno al 100%**, la sera alle 20:00 (o la sera
     dopo, se le 20 sono passate), **una volta ciascuno per mese** — non ogni
     sera come prima. ⚠️ «Una volta al mese» è per forza CON STATO: il
     pianificatore è puro, quindi `notify.ts` ricorda in `localStorage`
     (`familyvault.notifications.budgetSeen`, chiave `categoria:mese:soglia` →
     orario) l'istante fissato la prima volta e lo ripassa a `plan.ts`. Un flag
     booleano non basterebbe: il reschedule cancella le pending e le riprogramma,
     e senza l'orario fisso la notifica della sera verrebbe cancellata a ogni
     riapertura. Per categoria si prende la soglia PIÙ ALTA superata non ancora
     avvisata: chi salta dritto oltre il 100% riceve solo quello. La memoria
     tiene solo il mese corrente (si azzera da sé a mese nuovo).
   ⚠️ **Il testo è congelato quando si programma.** A notifica scattata l'app è
   chiusa e non ricalcola niente, e con la E2EE **nemmeno il server può**: gli
   importi non sa leggerli. Quindi ciò che dipende dal futuro (quanto avrai
   speso il 1°) resta generico e i numeri si vedono aprendo. Non è un limite da
   aggirare, è il prezzo della cifratura.
   ⚠️ **Il permesso si chiede quando l'utente accende l'interruttore**, mai al
   primo avvio: su iOS un permesso negato **non si può più richiedere**.
   `src/lib/notifications/plan.ts` decide (puro, 32 asserzioni in
   `scripts/test-notification-plan.sh`), `notify.ts` esegue. Si riprogramma
   tutto a ogni apertura: gli id sono stabili, quindi **sostituiscono** invece
   di accumulare, e iOS tiene al massimo **64 notifiche in attesa**.
   🔴 **`allowWhileIdle: true` su OGNI programmazione, prova compresa.** Non
   pretende affatto l'allarme esatto — quello è un permesso a parte, e non lo
   vogliamo. Su Android decide fra `alarmManager.set(RTC, …)`, che **non
   sveglia il telefono** e fa uscire tutte le notifiche insieme quando si
   riapre l'app (successo sul campo l'11 agosto, con una nota nel codice che
   sosteneva il contrario), e `setAndAllowWhileIdle(RTC_WAKEUP, …)`, che
   sveglia il telefono e attraversa il risparmio energetico. Resta impreciso di
   qualche minuto ed è la scelta voluta. Guardia in coda a
   `scripts/test-notification-plan.sh`: si regredisce togliendo due parole e
   nessun test sul *quando* se ne accorgerebbe.
   ⚠️ **L'ACCENSIONE STA IN FONDO AL TUTORIAL, e il bottone «Non ora» non è
   una cortesia: è la parte che protegge tutto.** Su iOS il permesso si chiede
   **una volta sola** — un «Non consentire» non si ribalta più dall'app, resta
   solo il giro dalle impostazioni di sistema che non fa nessuno. Il fumetto
   del tour è uno schermo NOSTRO: «Attiva» mostra la finestra di sistema,
   «Non ora» **non la mostra affatto**, quindi il colpo resta carico. Il passo
   è `manual` di proposito: con `dialogClose`/`leaveRoute` sparirebbe al primo
   movimento senza aver posto la domanda. Guardie in
   `scripts/test-onboarding-steps.ts`.
   ⚠️ Apple: forzarlo sarebbe un rifiuto — 4.5.4 («non devono essere richieste
   perché l'app funzioni») e soprattutto la **5.6.3** sui modelli manipolatori,
   che è una sotto-sezione della **5.6** sotto cui la scheda è già sospesa.
   Com'è ora (spente di default, opt-in) è la posizione più sicura possibile.
   ⚠️ Da provare su un telefono vero: il tocco ad **app chiusa**. Coi link
   universali quel caso non funzionava; qui il plugin dichiara di tenere
   l'evento in coda, ma non è verificato sul campo. **Si prova col bottone
   «Provala adesso»** nella card Impostazioni → notifica fra 15 secondi, il
   tempo di chiudere del tutto l'app.
2. ✅ **Widget iOS + Siri** (12 agosto). Tre widget — budget del mese, saldo,
   ultimi movimenti — in tutte le misure, schermata di blocco compresa, più la
   scorciatoia «aggiungi una spesa». Quello dei movimenti si **sfoglia a
   pagine** da iOS 17 (bug 14).
   🔴 **Il widget non sa decifrare**, quindi non legge i dati: legge una
   FOTOGRAFIA già calcolata che l'app gli lascia nell'App Group a ogni
   caricamento (`src/lib/widget/snapshot.ts`, puro). Ne segue che **mostra la
   situazione all'ultima apertura dell'app** — stesso prezzo delle notifiche e
   stesso motivo — e per questo ogni widget ne scrive l'ora sotto ai numeri.
   ⚠️ **Nella fotografia va il minimo**: sta **in chiaro** su disco e i widget
   della schermata di blocco la leggono a telefono bloccato. Niente id, note o
   documenti — l'asserzione 11 lo verifica sul JSON vero e sorveglia anche la
   dimensione (562 byte). Si **cancella all'uscita** (`auth-gate`, SIGNED_OUT):
   senza, i numeri di chi esce restano sulla home per il prossimo che accede.
   ⚠️ **Le etichette viaggiano DENTRO la fotografia**: l'estensione non ha i18n
   e prenderebbe la lingua dal telefono invece che dalle impostazioni dell'app.
   ⚠️ **Siri non scrive**: deposita importo e fornitore e apre l'app, che
   precompila il modulo. Scrivere davvero vorrebbe dire portare le chiavi fuori
   dall'app. Il ritiro si tenta al montaggio E al ritorno in primo piano E con
   due ritardi: ad app chiusa la scorciatoia deposita mentre il WebView si sta
   ancora avviando, ed è una corsa che si perde a intermittenza.
   ⚠️ **App Group `group.app.iVault`, in DUE `.entitlements`.** Se manca dal
   profilo di firma non c'è nessun errore: `UserDefaults(suiteName:)` torna nil
   e il widget resta vuoto per sempre.
   ⚠️ **Le viste si guardano senza aggiungere il widget a mano**:
   `sh scripts/render-widgets.sh` le compila per macOS e le disegna su PNG. Ha
   già trovato due difetti che né la compilazione né un simulatore aggiornato
   avrebbero mostrato: il `Gauge` lineare che sulla schermata di blocco
   disegnava il segnaposto d'errore di SwiftUI, e i margini assenti su iOS 16
   (fino a iOS 16 i widget non ricevono margini dal sistema — li ha portati
   `containerBackground`, che è iOS 17). Per questo le viste per famiglia non
   sono `private`: `\.widgetFamily` è di sola lettura e da fuori non si può
   imporre.
   ⚠️ Lo schema `budgetbase://` lo può invocare **chiunque**, anche una pagina
   web: `deep-link-handler` accetta tre destinazioni, tutte di sola lettura.
   🔴 **Due cose rendevano scattosa la schermata dei widget** (segnalato il 12
   agosto con tre widget affiancati), e vanno ricordate entrambe:
   1. si costruiva un `NumberFormatter`/`DateFormatter` **a ogni numero
      scritto** — 26 punti di chiamata, per widget, per disegno. Dietro c'è
      ICU: istanziarlo costa ordini di grandezza più che formattare. Ora c'è
      una cache per chiave (lingua, valuta, decimali) in `Formatters`.
   2. `reloadAllTimelines()` partiva a ogni cambio di IDENTITÀ degli array
      dello store — cioè a ogni refresh, evento realtime o pull, anche con
      dentro esattamente gli stessi dati — e ogni ricarica ridisegna TUTTI i
      widget. Ora `push.ts` confronta il CONTENUTO (senza `updatedAt`, che
      cambierebbe sempre) e salta se è uguale. Conseguenza voluta: se i numeri
      non si muovono, l'ora sotto al widget resta quella dell'ultima volta che
      si sono mossi.
   🔴 **Siri riconosce SOLO le frasi elencate, alla lettera** — non c'è nessuna
   comprensione del linguaggio. Ne segue che *«aggiungi un movimento» da solo
   non può funzionare*: il nome dell'app è obbligatorio in ogni frase, lo impone
   il sistema (`\(.applicationName)`). E le parole vanno indovinate prima: c'è
   voluta una segnalazione per accorgersi che l'app dice «movimenti» mentre le
   frasi dicevano solo «spesa». Ora sono 10 (5+5) e ci sono entrambe; aggiungere
   un sinonimo costa una riga, quindi nel dubbio si aggiunge. `Budget Base` e
   `Budget` sono nomi alternativi accettati (`INAlternativeAppNames`), perché
   «BudgetBase» detto in italiano esce in troppi modi.
   🔴 **Le stringhe di un App Intent devono essere LETTERALI.** A build time
   gira `appintentsmetadataprocessor`, che le estrae staticamente senza mai
   eseguire il nostro codice: una stringa calcolata (un ternario sulla lingua,
   una funzione di supporto) lo fa fallire e **il target resta senza metadati**,
   cioè la scorciatoia sparisce del tutto — non è che perde la traduzione. Da
   qui l'unico `.xcstrings` del progetto (`App/Localizable.xcstrings`, base
   inglese), che vuole `it` fra i `knownRegions` sennò viene compilato e poi
   ignorato. Le **frasi** invece stanno tutte e sei nella stessa lista, IT+EN:
   sono letterali, elencarle costa nulla e non c'è un ramo che possa sbagliare.
   Verifica dopo una build: `it.lproj/Localizable.strings` dentro `App.app` e
   le frasi in `Metadata.appintents/extract.actionsdata`.
3. ✅ **Import CSV bancari** (12 agosto). `src/lib/bank-csv.ts` (puro, 45
   asserzioni in `scripts/test-bank-csv.sh`) + pagina `/import/bank`.
   ⚠️ **Pagina separata da `/import`, di proposito.** Quella pretende le NOSTRE
   colonne e valida contro categorie e fornitori esistenti; qui il file lo
   scrive la banca e non c'è niente da validare. Mettere i due flussi insieme
   avrebbe portato quella pagina oltre le 2000 righe.
   ⚠️ **Non si chiede all'utente di rinominare colonne**: si riconosce il file.
   Separatore dedotto dalla COSTANZA del numero di campi (contare le occorrenze
   sbaglia su un `;` con le causali piene di virgole), intestazione cercata
   nelle prime 40 righe (gli estratti italiani aprono con intestatario e IBAN),
   colonne per sottostringa, importo in una colonna con segno o in due
   (dare/avere), negativo scritto `-12,00` · `12,00-` · `(12,00)`.
   🔴 **`dd/mm` contro `mm/dd` non si risolve guardando una riga**: `01/02` è
   valido in entrambe le letture e sbagliarlo sposta i movimenti di mesi. Si
   guarda TUTTA la colonna cercando un numero sopra 12, e in mancanza di prove
   si sceglie l'europeo — dichiarandolo nella UI.
   ⚠️ **Nessuna riga sparisce in silenzio**: gli scarti tornano con motivo e
   numero di riga, perché un estratto conto lo si confronta col PDF della banca.
   ⚠️ **Categoria e fornitore restano VUOTI.** Un estratto conto non li ha, e
   indovinarli è il punto 4. La causale va nelle note: creare un fornitore per
   ogni causale riempirebbe l'anagrafica di codici.
   ⚠️ **I preset non sono parser**: il file si legge comunque: servono solo a
   dire «Riconosciuto: Intesa» invece di «file CSV». Scritti su tracciati noti e
   **mai verificati su un export vero** — quando arriva un file reale, si
   controlla la firma in `PRESETS` e si corregge (già successo con Revolut, che
   da anni esporta una colonna `Amount` unica invece di `Paid Out`/`Paid In`).
4. ✅ **Auto-categorizzazione degli importati** (12 agosto).
   `src/lib/bank-categorize.ts` (puro, 22 asserzioni in
   `scripts/test-bank-categorize.sh`), applicato in `/import/bank`.
   ⚠️ **Nessun secondo motore di indovinelli**: si riusa `suggestFromReceipt`,
   che già incrocia memoria delle correzioni → storico → dizionario insegne.
   Una causale bancaria è testo come lo è uno scontrino. Tutto il lavoro nuovo
   è UNO: `cleanBankDescription`, che toglie il gergo della banca (POS, SDD,
   bonifico, IBAN, date, codici, numeri di carta) per far emergere il nome del
   negozio.
   🔴 **Quando non si capisce, si lascia vuoto.** «BONIFICO CRO 0123…» non
   nomina nessun negozio: un fornitore inventato su un movimento importato non
   si nota e falsa i report per sempre. Metà delle asserzioni sorveglia questo,
   non il riconoscimento.
   ⚠️ **Si assegnano solo fornitori che ESISTONO.** Il motore riconosce anche
   insegne non in anagrafica, ma crearne quaranta durante un import è un
   effetto collaterale da decidere guardandoli: sta nel punto 8.
   ⚠️ Memoizzato sulla causale ripulita — `suggestFromReceipt` scorre lo
   storico a ogni chiamata, e un estratto conto annuale ha centinaia di righe
   su poche decine di negozi.
5. ✅ **Storico del saldo di un conto** (13 agosto).
   `src/lib/analytics/balance-history.ts` (puro, 30 asserzioni in
   `scripts/test-balance-history.sh`), un punto per mese col saldo a fine mese.
   Sta in **due posti**, entrambi
   agganciati al conto scelto in alto: sparkline nella card di ogni conto
   (Conti) e linguetta «Saldo» in Report con finestra 12 / 24 / 60 mesi / tutto,
   più saldo di oggi, variazione e minimo toccato.
   🔴 **L'ultimo punto DEVE valere quanto il saldo scritto sulla card**, sennò
   la stessa schermata mostra due numeri diversi per la stessa cosa. Ne segue
   che si filtra esattamente come `getAccountBalance`: cassa degli investimenti
   **inclusa** (dal conto esce davvero) e fuori **tutto ciò che ha data futura**.
   La serie finisce quindi **sempre al mese corrente**; il futuro lo racconta la
   previsione tratteggiata, che si presenta come stima — una linea piena che
   prosegue nel domani si legge invece come un fatto. Asserzioni 10, 10b, 10c.
   ⚠️ **La finestra si taglia alla FINE, mai all'inizio**: il saldo di marzo
   dipende da tutto ciò che è successo prima di marzo. Filtrare i movimenti per
   data e far ripartire la somma dal saldo iniziale disegna una linea bassa di
   tutti i soldi movimentati prima della finestra — in una app usata da anni,
   quasi tutti.
   ⚠️ **Assi con `domain` esplicito.** Il default di recharts parte da zero: un
   conto che oscilla fra 12.000 e 13.000 diventa una riga piatta in cima. Il
   grafico grande usa `["auto","auto"]` (i numeri sull'asse ci sono, e lo zero
   si disegna tratteggiato quando il saldo va sotto), la sparkline
   `["dataMin","dataMax"]`.
   I `linearGradient` prendono l'id da `useId()` — due grafici in pagina con lo
   stesso id e tutti i conti si tingono del medesimo colore.
   🔴 **Previsione tratteggiata** (`getBalanceForecast`, aggiunta il 13 agosto
   su richiesta): **non si estrapola la linea del saldo, si estrapola il FLUSSO
   MENSILE.** È la decisione centrale e la ragione è un'obiezione del
   committente: chi non compila il saldo iniziale parte da zero e in un anno
   arriva a 10.000, ma quei soldi c'erano già — tirare avanti quella retta
   direbbe 20.000 l'anno dopo. Il flusso mensile invece è osservato e **non
   dipende in alcun modo dal saldo iniziale**: due utenti con gli stessi
   movimenti e saldi iniziali diversi ottengono rette **parallele**, mai
   divergenti (asserzione 16). Si parte dall'ultimo saldo vero e si somma.
   🔴 **MEDIANA, non media**: un'auto o una tredicesima verrebbero spalmate
   dalla media su *ogni* mese futuro — nel caso provato, 1.183 €/mese invece di
   200, cioè quasi 6.000 € di scarto a sei mesi (asserzione 17).
   ⚠️ **Abbastanza dati = 6 mesi CON MOVIMENTI fra gli ultimi 12 completi**,
   sennò `points` torna vuoto e non si disegna niente. Un mese senza movimenti
   **non** è un mese a flusso zero — quasi sempre è un mese non registrato, e
   contarlo come zero appiattirebbe la stima. Il mese in corso è escluso: è
   mezzo vuoto per definizione e abbasserebbe la mediana ogni volta che si apre
   l'app il giorno 3. Si proiettano 6 mesi.
   ⚠️ **Solo sul grafico grande, mai sulla sparkline**: lì non c'è spazio per
   dire che è una stima, e un tratteggio di 40 px non lo distingue nessuno.
   ⚠️ Il punto di **giunzione** fra linea piena e tratteggiata deve stare in
   entrambe le serie, sennò resta un buco largo un mese che sembra un errore.
6. ✅ **Revisione del menu Impostazioni** (13 agosto) — resta solo un riquadro.
   ✅ **Struttura**: da una pagina di 579 righe a 8 sezioni.
   `src/components/settings/sections.tsx` tiene i contenuti **e il registro**,
   che è l'unica fonte di verità: da lì escono elenco, dettaglio e ricerca.
   Aggiungere un'impostazione = una riga nel registro, e la lente la trova.
   Elenco a sinistra + sezione a destra da `lg:`, su telefono due schermate.
   ⚠️ **La sezione aperta sta nella QUERY (`?s=…`), non in uno stato React**:
   serve al tasto Indietro e allo scorrimento dal bordo, che con uno stato
   interno uscirebbero dalle Impostazioni invece di tornare all'elenco.
   Da qui il confine **Suspense** attorno a `useSearchParams`, obbligatorio
   nelle pagine dell'export statico: senza, `build:native` fallisce.
   ✅ **Ricerca** (`src/lib/settings/search.ts`, pura, 33 asserzioni in
   `scripts/test-settings-search.sh`): cerca le singole voci, non le sezioni —
   «valuta» sta dentro «Aspetto» e nessuno lo indovina. Accenti ignorati,
   sinonimi **IT+EN non tradotti** di proposito (chi ha l'app in italiano
   digita «dark»), e refusi perdonati **da 5 lettere in su** con
   Damerau-OSA: lo scambio di due lettere adiacenti («lingau») è il refuso più
   comune e Levenshtein liscio lo conta due, quindi non lo perdonerebbe.
   Sotto le 5 lettere no: «casa»/«cosa» sono parole diverse.
   ✅ **Riquadro che usciva dallo schermo**: le targhette di categoria e conto
   nel dettaglio di fornitori/categorie erano `shrink-0` **senza `max-w`**,
   quindi un nome lungo spingeva fuori dalla card tutto ciò che aveva a destra.
   ✅ **Regole del nome utente**: `src/lib/profile/username.ts` (puro, 47
   asserzioni in `scripts/test-username.sh`) + `supabase_profiles.sql`, che le
   ripete lato server — il controllo nel client lo salta chiunque sappia fare
   una POST con la chiave anon, che è pubblica per definizione. ⚠️ **Le due
   liste sono gemelle: se ne tocchi una tocca l'altra.**
   🔴 **Le volgarità si confrontano come PAROLA INTERA, mai come
   sottostringa**: una lista di sottostringhe bloccherebbe «Cazzaniga»,
   «Figari», «Merdariu», «Scunthorpe» — cognomi e toponimi di gente vera — e il
   danno lo prende sempre chi non c'entra. Le parole che sono insulti **E**
   toponimi («Troia» in provincia di Foggia, «Bastardo» in Umbria) stanno in una
   lista a parte e si bloccano **solo da sole**: «Troia FG» passa. Metà delle
   asserzioni sorveglia i falsi positivi, non i veri.
   ⚠️ Chiave di unicità: accenti, maiuscole e punteggiatura via, **lo spazio
   resta** — «Lorenzo F» e «LorenzoF» si distinguono a occhio, fonderli
   rifiuterebbe nomi buoni. Il leet (`str0nz0`) si scioglie **solo** per le
   volgarità: usarlo anche per l'unicità darebbe collisioni incomprensibili
   («Anna1» rifiutato perché esiste «Annal»). La chiave la calcola un
   **trigger**, non il client: due client potrebbero calcolarla diversa e il
   vincolo non impedirebbe più niente.
   ✅ **Profilo completo** (13 agosto): `supabase_profiles.sql` **applicato**,
   `src/lib/profile/{username,photo,store}.ts`,
   `src/components/profile/{avatar,profile-editor,username-prompt}.tsx`,
   intestazione in cima alle Impostazioni.
   🔴 **Il nome scelto sostituisce l'email in UN SOLO punto per lato**:
   `labelOf` nel provider di scope e `ownerByUid` in `shared-data.ts`, che
   restituisce ormai **l'etichetta già pronta** (nome, altrimenti l'email
   tagliata alla chiocciola) invece del dato grezzo. Prima il taglio lo faceva
   chi disegnava, e bastava scordarlo in un punto per mostrare l'email intera
   di qualcuno in una schermata a caso.
   ⚠️ **La foto sta in DUE copie cifrate**: `profiles.photo_self` con la chiave
   personale e `group_profiles.photo` con quella del gruppo. La prima non è
   ridondanza — senza, entrare in un gruppo nuovo da un dispositivo diverso da
   quello dove la foto è stata scelta non avrebbe niente da incartare e la foto
   sparirebbe per i membri nuovi. Stesso motivo di `wrapped_for_self`.
   ⚠️ **Ridimensionata a 256px quadrati prima di tutto** (`photo.ts`): una foto
   da telefono pesa 3-5 MB, cifrata e in base64 cresce di un terzo, sta in una
   COLONNA e viene riletta da ogni membro a ogni caricamento. Tetto a 48 KB, si
   scende di qualità finché non ci sta.
   ⚠️ Deposito nei gruppi **best effort**: serve agli ALTRI, e un gruppo
   irraggiungibile non deve impedire di salvare la propria foto.
   ⏳ **Resta solo** il secondo riquadro segnalato («budget vs confronto») — non
   identificato nel codice (`BudgetVsActualList`, scheda Confronto e controlli
   del confronto annuale impilano o vanno a capo sul telefono): **serve uno
   screenshot**.
   ⏳ **Profilo — deciso il 13 agosto, non rimetterlo in discussione:**
   nome **libero** (spazi, accenti, maiuscole) di **2–20 caratteri**, unico a
   livello globale, **in chiaro** (l'unicità pretende che il server legga) e
   leggibile da chiunque sia autenticato ma **non enumerabile** — si cerca il
   nome esatto, non si scarica l'elenco. Foto profilo **cifrata con la chiave
   del gruppo**, più una copia sotto la chiave personale per poterla
   re-incartare quando si entra in un gruppo nuovo (stesso schema di
   `wrapped_for_self` in `group_keys`). Il nome si **propone entrando in un
   gruppo**, saltabile: chi non lo mette continua a mostrare l'email, che è
   quello che succede oggi a tutti.
7. ✅ **Più gruppi condivisi** (14 agosto) (oggi ne esiste uno solo). Lo schema regge già:
   `group_keys` e `group_account_keys` hanno `group_id` nella chiave primaria.
   **A cedere è solo la UI**, e in un punto preciso: `refreshMembership` fa
   `gs[0]` e butta via gli altri. Chi entra in due gruppi non vede il secondo —
   ed è la spiegazione più probabile del «sono uscito e sono rimasto dentro»
   (usciva dal primo e compariva il secondo).
   **Decisioni prese il 14 agosto con l'utente. Non rimetterle in discussione:**
   - **Un gruppo ATTIVO alla volta**, e il resto dell'app si comporta come oggi
     dentro quel gruppo. 🔴 Non è pigrizia: un gruppo è un **confine di
     riservatezza**, e tenerli separati per costruzione rende impossibile
     mostrare i movimenti di casa dentro la vista dei colleghi. Sommandoli, quel
     confine lo terrebbe solo il codice che filtra — e basta scordarne un punto.
   - **Selettore**: un'icona a SINISTRA di «I miei» nella striscia delle
     persone. **Compare solo da 2 gruppi in su**: con uno solo non c'è niente da
     scegliere e la striscia resta com'è.
   - Menu aperto: **solo foto e nome**. La foto **solo se c'è** — nessun
     segnaposto, nessun punto interrogativo (stessa regola già presa per le
     persone).
   - **Il gruppo attivo si RICORDA fra i riavvii; lo scope persona NO**, torna
     sempre a «I miei». Il gruppo decide quali chiavi si aprono: riaprire l'app
     già dentro dati altrui è diverso dal ricordare una preferenza.
   - **Un conto può stare in più gruppi** (la sua chiave si incarta una volta
     per gruppo). **Nessun limite** al numero di gruppi.
   - **Foto del GRUPPO — funzione nuova**: cifrata con la **chiave di gruppo**,
     così ogni membro la apre e chi entra dopo la vede appena riceve la chiave
     (nessuna copia `_self`: la chiave di gruppo non dipende da una password).
     256px / ≤48 KB, stesso `photo.ts` delle personali.
     ⚠️ Si decifra **all'apertura del selettore**, non al caricamento: serve la
     chiave di gruppo, e aprirne N a ogni avvio si pagherebbe sempre per una
     cosa che si guarda di rado.
   - **Nome: solo chi ha creato il gruppo. Foto: qualunque membro.**
   - **Ordine: quello di creazione/ingresso**, mai riordinato — la posizione
     diventa memoria muscolare.
   - **Entrando in un gruppo nuovo, quello diventa subito l'attivo**: è quello a
     cui l'utente sta pensando, e il popup «cosa condividi» parla di lui.
   - **Pagina Condivisione: elenco compatto (foto + nome) → scheda di
     dettaglio**, come le Impostazioni.
   **Fatto finora (14 agosto):**
   - ✅ `supabase_group_identity.sql` — `groups.photo` + `fv_rename_group`
     (solo il creatore) e `fv_set_group_photo` (qualunque membro). Provate sul
     database vero in rollback: creatore rinomina, membro no; membro mette la
     foto, estraneo no; foto sopra i 200 KB respinta.
   - ✅ `scope-context` tiene **tutti** i gruppi, con `groups`, `group`
     (l'attivo) e `setActiveGroup`. La preferenza sta in `localStorage`
     (`familyvault.group.active`) e **non è legata all'utente di proposito**:
     è un id, e si usa solo se compare fra i gruppi veri di chi ha appena
     fatto l'accesso — la ricerca È già la guardia.
   - ✅ Cambiando gruppo lo scope torna a «I miei» e la cache condivisa si
     svuota: sennò per un istante si vedrebbero i numeri del gruppo precedente
     sotto il nome di quello nuovo.
   - ✅ `group-switcher.tsx` + `encryptGroupPhoto`/`decryptGroupPhotos`.
   - ✅ Tolto il blocco: «crea» e «unisciti» stanno **sempre** in fondo alla
     pagina Condivisione. Prima erano in alternativa alla scheda del gruppo, e
     un secondo gruppo non si poteva proprio creare.
   - ✅ **`/sharing` è l'ELENCO, `/sharing/gruppo` la scheda** — stesso schema
     delle Impostazioni. ⚠️ **Nessun id nell'indirizzo, di proposito**: la
     scheda è sempre quella del gruppo ATTIVO, e l'elenco lo rende attivo prima
     di portare lì. Due ragioni: `build:native` è un export statico e una rotta
     dinamica pretenderebbe `generateStaticParams`, che non può conoscere gli
     id; e soprattutto così «quale guardo» e «quale è attivo» sono la STESSA
     COSA — se divergessero si finirebbe a modificare le condivisioni di un
     gruppo mentre il selettore in alto ne mostra un altro.
   - ✅ **`group-identity.tsx`**: foto e nome del gruppo. Il nome ha il tetto in
     `lib/groups/group-name.ts`, **gemello del vincolo in `fv_rename_group`** —
     se cambia uno cambia l'altro, sennò il client accetta ciò che il server
     rifiuta.
   - ✅ **`use-group-photos.ts`** (14 ago, segnalato): le foto si decifravano
     in ogni schermata per conto suo, e il selettore lo faceva **solo
     all'apertura del menu** — quindi il bottone mostrava l'icona generica
     finché non lo si apriva, e una foto appena caricata «arrivava dopo un bel
     po'». Ora la copia è UNA, con gli iscritti, e chi la carica la scrive
     subito in cache: compare ovunque nello stesso istante. Svuotata al logout
     come quella del profilo. ⚠️ La chiave della cache è il **cifrato**, non
     l'id: se un altro membro cambia la foto l'involucro cambia e la voce
     vecchia cade da sé.
   - ✅ **«La chiave non è ancora arrivata» non è più «operazione non
     riuscita»** (14 ago, segnalato come «chi non è leader non può cambiare
     l'immagine»). 🔴 **Non era un problema di permessi**: `fv_set_group_photo`
     accetta ogni membro — provato sul database vero per tutti e cinque i
     membri di tutti i gruppi, in rollback. Falliva nel CLIENT, in
     `encryptGroupPhoto`: senza la chiave di gruppo su quel dispositivo non c'è
     niente da cifrare, e `GroupKeyPendingError` cadeva in «generic» → «non è
     riuscito, riprova». Riprovare non poteva funzionare: la chiave la incarta
     un ALTRO membro quando apre l'app. Ora il bottone della foto è **spento**
     con il motivo scritto sotto, e il codice `keypending` ha la sua frase.
     ⚠️ Verificato che ogni riga di `group_keys` ha `wrapped_key` e ogni utente
     la pubblica RSA: quando la chiave manca è `wrapped_for_self` assente **e**
     la coppia RSA non in sessione.
   - ✅ **Le attese** (14 ago, segnalate come «durano troppo, deve essere tutto
     immediato»). Tre cause distinte, tutte chiuse:
     1. 🔴 **Ogni tocco su una linguetta persona rifaceva TUTTO** — catena delle
        chiavi, dizionario, movimenti, conti modificabili e categorie di
        ciascuno — per ottenere gli stessi dati di due secondi prima. Ora c'è
        una finestra di freschezza (`SHARED_FRESH_MS`, 2 minuti) e con i dati
        già in mano il giro nuovo parte **senza spinner**: si legge quello che
        c'è mentre si aggiorna. `refreshShared(true)` per dopo una scrittura,
        dove rileggere è il punto.
     2. 🔴 **`buildGroupKeyRing` ASPETTAVA i depositi.** `depositMyAccountKeys`
        e `publishMyLabels` servono agli ALTRI e non a ciò che si sta per
        disegnare, ma erano `await`: l'utente guardava una schermata vuota per
        il beneficio di qualcun altro. Ora partono e basta.
     3. 🔴 **La foto del gruppo costava due giri di rete + una RSA a ogni
        avvio.** Ora la copia decifrata sta anche **su disco**
        (`familyvault.group.photos`), caricata al primo import del modulo:
        c'è già al primo disegno. In chiaro sul dispositivo come la fotografia
        del widget — la cifratura difende dal SERVER, non dal telefono di chi
        lo possiede. Svuotata al logout.
   - ✅ **L'errore del selettore si legge** (14 ago): stava accanto alle
     linguette, in quel che restava della riga, e su un telefono usciva
     incolonnato **una parola per riga**. Ora è un riquadro sotto, a tutta
     larghezza.
   ⏳ **Resta**: qualche testo parla ancora di «un gruppo» al singolare; da
   rileggere quando l'uso con due gruppi veri avrà detto cosa suona male.
8. **Grande revisione dell'import** — richiesta il 12 agosto dopo aver provato
   quello nuovo: «per ora fa schifio». Il motivo dichiarato è uno solo: i
   movimenti entrano **senza fornitore e senza categoria**, quindi restano da
   sistemare a mano uno per uno. Il punto 4 ne toglie una parte (indovina
   fornitore e categoria dalla causale), ma la revisione vera riguarda la
   PAGINA: poter correggere le assegnazioni prima di importare, e farlo per
   ESERCENTE invece che per riga — un estratto conto ha 300 righe e forse 40
   negozi. Quando si arriva qui, si parte da lì.
9. **Obiettivi di risparmio e patrimonio netto nel tempo**: conti e
   investimenti ci sono già, manca la vista storica.
   ⚠️ **Spostata in fondo il 12 agosto, su richiesta**: non è calata di
   importanza, è il contrario — l'utente la vuole fare bene e vuole tempo per
   pensarci. Quando si arriva qui, si parte chiedendo, non proponendo.
10. ⛔ **Accesso con Apple e Google — chiesto e FERMATO il 20 agosto.** Non
    ricominciare a proporlo: la decisione è informata, non un rinvio per
    mancanza di tempo.
    🔴 **Il motivo è la cifratura, e non si aggira.** Tutto l'impianto parte
    dalla password (`provisionKeys(password)`, `unlockWithPassword`): con
    Apple o Google una password non esiste, e derivare la chiave da qualcosa
    che il provider conosce vorrebbe dire che la E2EE non è più end-to-end.
    Le quattro strade possibili sono state messe sul tavolo — password di sola
    cifratura, codice di recupero come unica rete, chiave solo nel Keychain
    (niente secondo dispositivo), account social senza E2EE — e nessuna è
    parsa un buon affare adesso.
    ⚠️ Se un giorno si riprende: **Sign in with Apple diventa obbligatorio**
    appena si aggiunge Google (4.8), e la scelta si fa **dopo l'approvazione
    su App Store**, non prima — deciso il 20 agosto. Come trattare chi ha già
    un account con password: rimandato.
    ℹ️ L'unico vantaggio che resta sul tavolo: l'accesso social salterebbe il
    tetto di **2 email/ora** dell'SMTP integrato, che oggi lascia fuori chi si
    registra terzo nella stessa ora.

---

## Bug e rifiniture — segnalati il 13 agosto 2026

Elenco completo dettato dall'utente in una volta sola. **L'ordine e i blocchi
li decido io**; qui si tiene solo cosa c'è e com'è andata. Si spunta man mano,
non si accumula: quando è chiuso, ✅ + una riga sul perché, e basta.

**Blocco 1 — Impostazioni e profilo** (regressioni del lavoro del 13 agosto)
1. ✅ **Pagine vere** (13 ago): una rotta per sezione sotto `/settings/…`, più
   `/settings/legale/{privacy,cookie,termini}` che sostituiscono il riquadro a
   schermo intero. **Niente due colonne su nessuno schermo**: se riemerge la
   tentazione, la risposta è già stata data. «Conti» non ha una pagina propria —
   è una riga che porta dritta a `/accounts` (`href` nel registro).
2. ✅ **Foto immediata** (13 ago): `src/lib/profile/use-profile.ts`, una copia
   sola in memoria con iscritti. Intestazione ed editor sono due PAGINE diverse:
   con un caricamento per ciascuna, la foto nuova non si vedeva finché non si
   riavviava. Svuotata al logout, sennò comparirebbe al prossimo che accede.
3. ✅ **Foto nel selettore persona** (13 ago), 18px e **solo se esiste**: la
   linguetta è stretta e un cerchio di iniziali per ogni persona senza foto
   occuperebbe spazio senza dire niente.
4. ✅ **Via le stelline** (13 ago). Non tolte e basta: sostituite con l'icona
   di ciò che la cosa È — memoria delle correzioni negli scontrini, divisione
   per il budget derivato pro-quota, cartella-più per «crea categoria al volo»,
   spunta per «obiettivo raggiunto». ⚠️ Resta in `lib/icons.ts`: lì è
   un'icona che l'utente può SCEGLIERE per una categoria, non nostra.

**Blocco 2 — Accesso e sessione**
5. ✅ **L'accesso non scade più** (13 ago). ⚠️ **Il blocco con Face ID resta
   com'è**: chiesto esplicitamente di non accenderlo e di non proporlo.
   🔴 **Non era una scadenza, era il rinnovo che non partiva.** Verificato sul
   database: `auth.sessions.not_after` è **nullo su tutte** — nessuna scadenza
   imposta — eppure nessuna sessione superava i **3 giorni**. supabase-js
   rinnova con un `setInterval`, e su un telefono quel timer **non gira mentre
   l'app è sospesa**: iOS congela il processo. Riaprendo dopo giorni il token
   era scaduto e il rinnovo non era mai partito. Ora `AuthGate` chiama
   `startAutoRefresh()` / `stopAutoRefresh()` sull'`appStateChange` — è il
   metodo previsto da supabase-js per React Native e Capacitor, e
   `startAutoRefresh` fa un giro **subito**, quindi il token si rinnova
   nell'istante in cui l'app torna in primo piano.
6. ✅ **iPad: la password non si salva nell'app Password** — risolto
   dall'utente il 14 ago (la causa stava fuori dal codice). Verificati e
   **corretti**: entitlement `webcredentials` + `applinks` (con
   `?mode=developer`), AASA servito dal dominio (HTTP 200,
   `application/json`, app ID giusto), plugin registrato in
   `MainViewController`, attributi `autocomplete` del form. Le cause restanti
   sono tutte **fuori dal codice** — Portachiavi iCloud spento, AASA non ancora
   propagato dalla CDN Apple, profilo di firma senza la capability.
   ⚠️ Il difetto vero era che **fallivano in silenzio**: `saveSharedCredential`
   scriveva un `console.warn` che sul telefono non legge nessuno. Ora torna un
   esito e c'è `SystemPasswordSetting` (Impostazioni → Sicurezza): riprova e
   **dice il motivo**.
   ⚠️ **Il primo tentativo NON è bastato** (riferito il 13 ago). Aggiunta la
   diagnosi che serviva davvero: un entitlement vive in tre posti — il
   `.entitlements`, il profilo di provisioning e l'app FIRMATA — e basta che
   manchi nell'ultimo perché tutto fallisca in silenzio coi file
   apparentemente corretti. `diagnose()` cerca `webcredentials:<dominio>`
   dentro `embedded.mobileprovision`; la card mostra `✓ bundleId → dominio`
   oppure cosa manca, e l'errore di `SecAddSharedWebCredential` ora porta il
   **codice**, non solo la descrizione (che è quasi sempre «unknown error»).
   🔴 **Su iOS non esiste un'API pubblica per leggere i propri entitlement.**
   `SecTaskCreateFromSelf` / `SecTaskCopyValueForEntitlement` sono **solo
   macOS** e non compilano nemmeno; e `CFError` in Swift **non è convertibile a
   `NSError`** (si legge con `CFErrorGetCode`/`CFErrorGetDomain`). Entrambe
   costate una build fallita all'utente — vedi la regola in coda alle trappole
   native.
7. ✅ **I pallini non ricompaiono più** (13 ago). 🔴 La causa era condivisa con
   i suggerimenti di pagina: **tutti i flag di onboarding sono per-utente e la
   chiave si costruisce con l'uid**, che si leggeva dalla sessione VIVA. Ma
   `AuthGate` fa entrare chi ha il marcatore d'accesso **prima** di verificare
   la sessione (è voluto: senza rete quella verifica costava 30 secondi di
   schermo vuoto), quindi nei primi istanti dopo il lancio e a ogni rinnovo del
   token `getSession()` torna null → chiave assente → **flag inesistente**, e
   con esso pallini e suggerimenti da capo. Ora `flags.ts` ricorda l'**ultimo
   uid** (`fv.lastuid`), azzerato al logout insieme al marcatore.

**Blocco 3 — Report e leggibilità**
8. ✅ **Linguette dei Report** (14 ago). ⚠️ Era questo il «riquadro che esce
   dallo schermo» in sospeso dal 12 agosto: erano le LINGUETTE. Scorrevano già;
   non si VEDEVA.
   🔴 **Il primo tentativo — una sfumatura ai bordi — era invisibile per
   costruzione**: `from-secondary` sopra una barra che è già `bg-secondary/70`.
   Segnalato («non si nota neanche»), e la lezione vale oltre le linguette:
   **un'affordance che si può scambiare per decorazione non è un'affordance.**
   Ora ci sono **frecce** — bottoni veri, con bordo e sfondo, come le
   `scrollButtons` di Material UI — e compaiono solo dal lato in cui c'è
   davvero altro, con `pl-9`/`pr-9` sulla lista perché la linguetta al bordo
   non ci finisca sotto. Fuori dalla lista Radix e `aria-hidden`: da tastiera
   le linguette si scorrono già con le frecce.
   ⚠️ Lo scorrimento si calcola **a mano**: `scrollIntoView` su iOS sposta anche
   gli antenati, quindi aprendo una scheda in fondo saltava tutta la pagina.
9. ✅ **La torta non apre più il dettaglio** (13 ago): il tocco seleziona la
   fetta e il centro mostra nome, importo e percentuale; ritoccandola
   deseleziona. Tolti `onSliceClick`, `openDetailCard`, `focusCat` e la frase
   «tocca una fetta per il dettaglio», che prometteva una cosa che non succede
   più. Le schede di dettaglio restano apribili dalla loro intestazione.
10. ✅ **Contrasto del colore del conto** (13 ago).
    🔴 **`deriveAccountTheme` produceva UNA sola versione, buona solo per il
    tema chiaro**, mentre `globals.css` ne definisce due con contrasti già
    tarati. In tema scuro la scheda-suggerimento diventava un blocco quasi
    bianco dentro una pagina scura; in chiaro il colore del conto **grezzo**
    faceva da testo, e un ciano a `l 50%` su fondo `l 96%` dà 2,6:1.
    🔴 **La luminosità HSL non dice quanto un colore è luminoso davvero**: il
    giallo e il blu stanno entrambi a `l 50%`. `readableForegroundFor` decideva
    bianco/nero con una soglia su `l` → bianco su verde 2,6:1, su giallo 1,5:1.
    **Difetto preesistente**, trovato dalla fixture. Ora si misura la luminanza
    WCAG e si sposta la luminosità finché il contrasto c'è: **la tinta del conto
    non si tocca mai**, solo la luminosità.
    ✅ 79 asserzioni in `scripts/test-account-theme.sh` su tutta la tavolozza,
    in entrambi i temi, più i casi estremi (giallo puro, nero, bianco).
    ⚠️ La scheda-suggerimento ora è **opaca** (`bg-accent`, non `/60`) e usa
    `text-accent-foreground`: fondo e testo vengono dalla stessa coppia.

**Blocco 4 — Condivisione e tutorial**
11. ✅ **Chi entra sa cosa sta condividendo** (13 ago).
    ⚠️ **La premessa era sbagliata e va detto**: entrando in un gruppo NON si
    condivideva già tutto. Lo schema lo impedisce — `fv_account_shared` pretende
    una riga in `group_shares`, e né `fv_join_group` né `fv_create_group` ne
    scrivono. Il difetto vero era che **nessuno lo diceva**: si entrava senza
    sapere cosa vedessero gli altri, e nel dubbio si presume il peggio.
    Ora un avviso in cima alla pagina Condivisione dichiara che nessuno vede
    niente, e **sparisce da solo** appena si condivide il primo conto. Nessuna
    migrazione: chi è già dentro non cambia di una virgola.
12. ✅ **Il tutorial si accorge del menu aperto** (13 ago). Il tour gestiva già
    il cambio pagina, ma non il caso «sono sulla pagina giusta E ho aperto il
    menu»: restava in fase pagina, l'anello puntava il bottone finito DIETRO al
    menu e il fumetto diceva di toccarlo. Ora riconosce il menu aperto e dice
    l'unica cosa utile — «sei già in X, chiudi il menu».

**Blocco 5 — Funzioni**
13. ✅ **Dalla pagina Fornitori si va ai movimenti** (14 ago): un'icona per
    riga apre `/transactions?vendor=<id>` già filtrato. Non un elenco a parte —
    lì ci sono già ricerca, modifica ed eliminazione.
14. ✅ **Widget dei movimenti sfogliabile** (14 ago). 🔴 **WidgetKit non ha
    viste scorrevoli**, e non è una mancanza da aggirare: un widget riceve i
    tocchi, non i gesti. Quindi PAGINE, con due frecce e «1/2» in testa —
    bottoni interattivi, che esistono da **iOS 17**; sotto non compaiono e il
    widget resta com'era.
    ⚠️ Il numero di pagina non è decorazione: **è l'unica cosa che dice che
    esiste altro da vedere**. Due frecce sole si leggono come ornamento — è
    esattamente com'è andata con la sfumatura delle linguette dei Report.
    ⚠️ **Quante pagine ci siano lo sa solo la vista**, perché dipende dalla
    misura del widget e sulla stessa schermata possono essercene tre diverse:
    per questo il conto viaggia DENTRO l'intent invece di essere dedotto da chi
    scrive la pagina. E `+ pagine` prima del modulo, sennò «indietro» da pagina
    0 non mostra l'ultima ma una pagina che non esiste.
    ⚠️ `RecentPage` e `RecentPageIntent` stanno in `BudgetWidgetViews.swift` e
    **non** nel bundle, che sarebbe il posto naturale: `render-widgets.sh`
    compila solo quel file e il modello, e il bundle non può aggiungersi perché
    ha il suo `@main`.
    ⚠️ La freccia ricarica **solo** il widget toccato, non tutte le timeline:
    ridisegnare gli altri a ogni tocco è la spesa che rendeva scattosa la
    schermata dei widget. `PagedList` tiene insieme chiave di memoria e `kind`
    da ricaricare — sbagliare il secondo non dà nessun errore: la freccia
    funziona e il widget non si ridisegna.
    ✅ **Anche il widget SALDO si sfoglia** (14 ago, segnalato): ne mostrava 3
    sul medio e chi aveva più conti non vedeva gli altri **né aveva modo di
    saperlo**. `MAX_ACCOUNTS` 5 → **12**, grande da 5 a 6 righe, e le stesse
    frecce. Il TOTALE resta su tutti i conti, anche oltre il tetto.
    🔴 `MAX_RECENT` 5 → **15**, e non di più: la fotografia sta **in chiaro**
    nell'App Group, quindi ogni riga è un movimento leggibile senza la
    password. Il widget grande passa da 5 a **8 righe** — con cinque restava
    mezzo vuoto, visibile in `render-widgets.sh` e in nessun altro modo.
    La pagina si azzera all'uscita dall'account come la fotografia.
15. ✅ **Esempi dell'import anche in inglese** (14 ago). Le colonne e il
    «Tipo» erano localizzati da sempre; a essere scritti in italiano nel codice
    erano i **ripieghi** (`Principale`, `Spesa alimentare`, `Bollette`, `Casa`)
    e l'importo d'esempio `24,50`, che è una cella di foglio di calcolo e in
    inglese si scrive `24.50`. Corretti nei due posti che li usano: la tabella
    «Formato richiesto» e `downloadTemplate`.

**Blocco 6 — segnalati il 14 agosto**
18. ✅ **La torta si apre al primo tocco** (14 ago). 🔴 Un solo stato scritto sia
    dal passaggio del mouse sia dal clic: su iOS il `mouseenter` è
    **sintetizzato prima del `click` nello stesso gesto**, quindi il primo
    selezionava la fetta e il secondo — trovandola già selezionata — la
    deselezionava all'istante. Da fuori: «scatta e torna come prima, devi
    toccare due volte». Ora sono due stati (`hover` mouse, `pinned` clic) e il
    clic non legge più ciò che il passaggio ha appena scritto; il `mouseenter`
    finto si ignora dopo il primo tocco.
    ⚠️ Vale per qualunque grafico: **un handler di hover e uno di clic sullo
    stesso stato non convivono su un touchscreen.**
19. ✅ **Uscire dal gruppo, fallito una volta** (con un messaggio d'errore).
    **Il difetto NON è in SQL**: `fv_leave_group` provata sul database vero per
    owner e member, in transazione con rollback — esce in entrambi i casi; le
    funzioni live combaciano col repo, i privilegi sono giusti e non ci sono
    righe orfane. Resta il trasporto: i gruppi sono l'unica parte dell'app che
    **non funziona offline**, e l'errore grezzo del WebView («Load failed»)
    finiva a schermo così com'era. Ora `codeForGroupError` lo traduce.
    ⚠️ **Chiuso su richiesta il 14 agosto** senza altre indagini: se ricapita
    serve il TESTO del messaggio, l'unica cosa che distingue una sessione
    scaduta da una rete assente.
20. ✅ **Creazione al volo di categoria/fornitore** (14 ago). Segnalato come
    tre difetti — «va sopra, va sotto, non scorre» — ed erano **un difetto
    solo: il pannello era TROPPO ALTO**. Radix lo ribalta quando non ci sta:
    da sopra copriva il campo da compilare, da sotto usciva dallo schermo e
    chiedeva uno scorrimento interno che dentro il blocco dello scroll del
    dialog non è affidabile. Accorciato, il caso non si presenta più.
    🔴 **`autoFocus` senza guardia era il moltiplicatore**: al tocco apriva la
    tastiera nell'istante in cui il pannello si posizionava, dimezzando
    l'altezza disponibile e provocando il ribaltamento. `category-form`,
    `vendor-form` e `new-portfolio` avevano già `!isCoarsePointer()` — questi
    due erano gli ultimi rimasti senza.
    ⚠️ **Colore e icona partono CHIUSI al tocco** (`ColoreEIcona`, richiudibile,
    con l'anteprima del colore accanto all'etichetta): spingevano «Crea e usa»
    sotto la piega, cioè nascondevano la cosa da fare dietro due scelte
    facoltative. Col mouse restano aperti, lì lo spazio c'è.
    ⚠️ I due bottoni ora sono **affiancati e di uguale larghezza**: allineati a
    destra, «Crea e usa» finiva in un angolo mentre il pollice sta al centro.
21. ✅ **I codici di invito scadono dopo 7 giorni** (14 ago),
    `supabase_group_invite_expiry.sql`. La colonna `invite_expires_at` esisteva
    dal primo giorno e `fv_join_group` la controllava già: **nessuno la
    valorizzava**, quindi era sempre NULL, cioè eterna.
    ⚠️ Il default sta sulla **colonna**, non nella funzione: un codice eterno
    non deve poter nascere da un percorso che un domani dimentica di impostarlo.
    Ma `fv_regenerate_invite` fa una UPDATE, e lì il default non si applica —
    senza la riga esplicita il codice nuovo nascerebbe **già scaduto**.
    🔴 **«Scaduto» e «non valido» sono errori diversi**, con rimedi opposti:
    farsene mandare uno nuovo contro ricontrollare la digitazione. Prima erano
    la stessa frase. 22 asserzioni in `scripts/test-group-errors.sh`, e la
    guardia che conta è che «scaduto» non ricada in «non valido»: contengono
    entrambi la parola *invite* e basta invertire due righe.
    ⚠️ `lower(trim())` sul codice: si generano minuscoli, e un incolla con uno
    spazio dava «non valido» a chi non aveva sbagliato niente.
22. ✅ **Entrando nel gruppo si sceglie subito cosa condividere** (14 ago):
    `join-share-prompt.tsx`, conti con la spunta e permesso sola lettura /
    modifica per ciascuno. Compare all'ingresso E alla creazione.
    ⚠️ **Sola lettura di default** e «Per ora niente» alla pari dell'altro
    bottone: un popup che si può solo attraversare condividendo è un consenso
    estorto — ed è il modello che la 5.6.3 di Apple chiama manipolativo.
    ⚠️ Dopo la richiesta del nome utente, non insieme: due finestre sovrapposte
    al primo ingresso si chiudono entrambe senza leggerle.
    ⚠️ Nessuna chiave da consegnare qui: quella di ogni conto la deposita
    `buildGroupKeyRing` alla prima apertura della vista condivisa.

**Blocco 7 — segnalati il 16 agosto (iPad)**
23. ✅ **Il saldo non si stampa più sopra ai movimenti** (16 ago). Card dei conti
    e dei portafogli: `grid-cols-2` dava mezza card a un conteggio di 4 cifre e
    mezza a un importo che non ci stava, e l'importo **usciva dalla sua colonna**
    finendo sull'altro numero. Ora `flex` — il conteggio prende quel che gli
    serve (`shrink-0`), il saldo il resto, e se non basta va a capo invece di
    sovrapporsi. Vedi la regola 11.
24. ✅ **«Complessivo» si legge per intero** (16 ago). Con la targhetta «Attivo»
    accanto restava «comples…», e sotto i 215px si spezzava pure la targhetta.
    🔴 **A cedere la riga dev'essere la targhetta, non il nome**: il nome dice
    *cosa* stai guardando, la targhetta ripete uno stato che il colore già
    mostra. `flex-wrap` + `shrink-0` sulla targhetta; il nome di un conto si
    taglia solo se da solo supera la card. Distanza `gap-x-1.5` e non `2`:
    misurata card per card, tiene tutto su una riga sull'iPad più largo e cede
    solo dove prima si tagliava.
    ⚠️ Riprodotto a 340/237/215/195px compilando il CSS vero in una pagina di
    prova — l'unico modo di vedere una sovrapposizione senza avere l'iPad in
    mano, e ha corretto la larghezza che avevo stimato a occhio.

25. ✅ **I messaggi in-app non finiscono più sotto la status bar** (16 ago).
    «Movimento aggiunto» e compagnia comparivano a 16px dal bordo FISICO dello
    schermo, cioè dentro il notch. Causa: il WebView è `viewport-fit: cover`
    (`app/layout.tsx`), quindi lo zero della pagina non è l'inizio dell'area
    utile — e il toaster era **l'unico** overlay fisso rimasto senza
    `env(safe-area-inset-top)` (verificato: nel codice non ce ne sono altri).
    Sommato anche in basso, dove sul desktop non cambia nulla ma su un telefono
    in orizzontale c'è la barra del gesto home.

26. ✅ **Il saldo della dashboard è quello di oggi** (17 ago). Segnalato come «il
    saldo non è ancora veritiero»: un movimento datato dicembre si vedeva subito
    nel saldo attuale. 🔴 **Non era una regressione della correzione del 14
    agosto: era una COPIA del calcolo** che quella correzione non aveva mai
    toccato — e ce n'erano tre (bandone della dashboard, dettaglio per conto,
    colonna «Saldo a oggi» dell'export). Tutte ricondotte a
    `getAccountBalance`; vedi la regola sotto «Movimenti».
    ⚠️ **Seguito, 17 ago**: allineandola il numero è saltato di 11.000 e l'utente
    l'ha (giustamente) segnalato. Non era un difetto nuovo: 1.000 erano i futuri
    tolti, 10.000 i movimenti degli anni precedenti che la formula vecchia
    scartava — cioè la differenza che c'era già fra dashboard e pagina Conti.
    Aggiunti sotto al saldo i due addendi, così la prossima verifica la fa
    l'utente senza chiedere.

**Blocco 8 — segnalati il 19 agosto**
27. ✅ **Il profilo non è più vuoto all'avvio** (19 ago). `use-profile.ts` teneva
    la copia **solo in memoria**: ogni avvio ripartiva da un giro di rete più la
    decifratura della foto, e nel frattempo le Impostazioni dicevano «non hai
    messo né nome né foto» — una schermata che afferma il falso, non una che
    carica. Ora la copia sta anche su disco (`familyvault.profile`, letta al
    primo import del modulo), come le foto dei gruppi e per lo stesso motivo.
    🔴 **E c'era di peggio della lentezza**: se la chiave personale non era
    ancora arrivata dal Keychain, la foto si decifrava a `null` **e quel
    risultato restava in cache per tutta la sessione**. Da fuori: «a volte la
    vedo, a volte no». Ora `loadMyProfile` distingue «non c'è» da «non ancora
    apribile» (`photoLocked`), non sovrascrive con `null` una foto che stiamo
    già mostrando, e lascia riprovare al montaggio successivo.
28. ✅ **La pagina dei movimenti non scorre più di lato** (19 ago). In vista
    condivisa il nome del conto diventa «Principale · <persona>», e la targhetta
    non aveva né `max-w` né `truncate`. ⚠️ **Nell'app non esiste nessuna
    barriera globale contro lo scorrimento orizzontale** (verificato: nessun
    `overflow-x` nel layout), quindi un solo elemento troppo largo trascina la
    pagina intera. Stessa cura anche alla targhetta della categoria.
29. ✅ **Report → dettaglio: la riga sta su due livelli** (19 ago). Misurato:
    data 64px + targhetta conto 112px + importo 80px + spazi e rientri = **324px
    minimi** prima di dare un pixel al nome del negozio, dentro una card che su
    un iPhone da 375pt ne offre **303**. Da lì i 21px di scorrimento laterale; a
    360px il negozio si riduceva a una lettera e a 320px l'importo usciva.
    Ora sopra negozio e importo, sotto data e conto, **nessuna larghezza fissa**.
30. ✅ **Il netto dell'anno si vede subito** (19 ago), accanto al saldo nella
    card in cima, con la percentuale di risparmio sotto. Tolta la terza card
    dalla sezione dell'anno: era lo stesso numero due volte.

31. ✅ **Nessun involucro cifrato arriva più a schermo** (19 ago, con
    screenshot: nei Report, al posto del nome di una categoria condivisa, la
    stringa `⊠fvenc1:b3mMiOFBjOi…`). Due difetti sovrapposti:
    🔴 **`named()` in `shared-data.ts` restituiva il nome GREZZO quando
    l'etichetta mancava** — e il nome grezzo di un'entità altrui è un
    involucro. Ora la regola sta in `src/lib/groups/shared-names.ts`
    (`sharedDisplayName`, pura, 9 asserzioni in
    `scripts/test-shared-names.sh`): etichetta → nome vero; niente etichetta e
    nome in chiaro → passa; niente etichetta e nome cifrato → **mai
    l'involucro**, si mostra «Categoria condivisa» e simili.
    ⚠️ La guardia sta lì e non nelle schermate: i nomi condivisi passano tutti
    da quella funzione, mentre i posti che li disegnano sono decine e ne basta
    uno dimenticato (il 10 agosto era successo nel modulo dei movimenti).
    🔴 **E l'etichetta mancava per un motivo strutturale**: le pubblica solo il
    dispositivo del PROPRIETARIO (i nomi sono chiusi con la sua chiave
    personale) e l'unico innesco era `buildGroupKeyRing`, cioè **aprire la
    vista condivisa**. Chi non la apriva mai non pubblicava mai, e i co-membri
    restavano davanti a un involucro a tempo indeterminato. Ora
    `refreshMyGroupLabels` gira in sottofondo all'avvio per ogni gruppo:
    `publishMyLabels` confronta con ciò che c'è già e non scrive niente quando
    nulla è cambiato, quindi il costo normale sono tre letture.
    ⚠️ Effetto collaterale voluto: passando da `shareGroupKeyWithMembers`, anche
    la **consegna delle chiavi di gruppo** smette di dipendere dal fatto che
    qualcuno apra la scheda del gruppo.
    🔴 **Seguito, 19 ago: restava UNA categoria, sempre la stessa, ed era il
    terzo difetto.** `fv_my_shared_label_ids` elencava le categorie prendendole
    da `transactions.category_id`, cioè solo quelle **scritte su un movimento**.
    Ma le righe di primo livello dei Report sono le categorie **PADRE**
    (`categories.filter(c => !c.parentId)`), e un padre non sta mai su un
    movimento: i movimenti puntano alla figlia. Quindi il nome di un padre non
    si pubblicava mai, in nessun gruppo, da nessuno — e nessuna quantità di
    accessi lo avrebbe risolto. Misurato prima della correzione: 19 categorie
    condivise avevano un padre, **14 di quei padri erano senza etichetta**.
    Chiuso in `supabase_group_labels_parents.sql` (applicata live). Dopo:
    88 categorie elencate invece di 73, 0 fughe.
    ⚠️ **Non allarga la condivisione**: si pubblica il padre di una categoria
    che il gruppo **già vede**, e il padre è meno specifico della figlia. Un
    salto solo, non una ricorsione: lo schema ha due livelli.
    ⚠️ **Il nome lo pubblica comunque il dispositivo del proprietario.** La
    correzione SQL rende il padre pubblicabile; a pubblicarlo è l'app di chi
    possiede la categoria, alla prima apertura. Se dopo una correzione del
    genere un nome resta segnaposto, la domanda giusta non è «il server ha la
    riga?» ma «quell'account ha riaperto la app?».

**Rimandati, da riprendere quando si arriva**
16. ⬜ **Revisione della pagina Budget.**
17. ⬜ **Consigliare da qualche parte di generare la chiave di recupero.**

## Nel dubbio si chiede

Se c'è un bivio o due letture possibili della richiesta, **fermati e chiedi**
invece di scegliere in silenzio e tirare dritto. Serve a garantire che utente e
assistente abbiano in mente la stessa cosa *prima* che venga scritto codice: una
scelta ragionevole ma non condivisa produce lavoro fatto sulla base sbagliata.

Vale per le decisioni che cambiano **materialmente** il lavoro (quali campi
cifrare, se una funzione sopravvive, se una scelta è reversibile), non per le
convenzioni ordinarie — quelle si decidono e si dichiarano.

---

## Chiusura di ogni lavoro

Alla fine di **ogni** task, prima di dire che è finito, aggiorna i file che il
lavoro ha reso obsoleti. Non è un extra: un `.md` che descrive uno stato che non
esiste più è peggio di nessun `.md`.

1. **`CLAUDE.md`** — se cambia lo stato del progetto, una regola o una trappola
   verificata sul campo. **Sostituendo la riga vecchia, mai accumulando**: qui
   non si tiene la cronologia (sta in `git log`), si tiene *com'è adesso*.
   Se il file cresce a ogni task, lo stai usando male.
2. **`docs/*`** — listing/checklist App Store, i18n, setup email: stessa regola.
3. **Testi legali** (`privacy`, `cookie`, `termini` + testi di consenso) — se il
   lavoro tocca dati, permessi o servizi terzi, allineali **senza aspettare che
   te lo chieda**, e dillo.
4. **Messaggio di commit** — descrive l'effetto per l'utente, non il file
   toccato.
5. **Dire SEMPRE se serve una build** — richiesto esplicitamente dall'utente
   l'11 agosto, e va detto a ogni consegna anche quando la risposta è no.
   Nessuno tiene a mente quali file finiscono in quale pacchetto, e una
   modifica invisibile sul telefono perché nessuno ha rifatto la build è il
   modo più stupido di perdere un pomeriggio. Due righe secche:
   - **Xcode / iPhone**: serve se il lavoro tocca `src/` (JavaScript condiviso)
     o `ios/`. Solo `android/` ⇒ **no**. La sequenza è `npm run build:native` →
     `npx cap sync ios` → Run o Archive. ⚠️ `xcodebuild` da solo **non copia il
     bundle web**: senza il sync si prova il JavaScript vecchio.
   - **TestFlight (tester interni)**: vale la pena quando cambia qualcosa che i
     tester possono *vedere o sentire* — non per una correzione interna. Serve
     il **numero di build incrementato**. I tester **interni** non passano dalla
     Beta App Review, quindi si può fare anche con la scheda ferma; gli esterni
     sì. Passo passo in `docs/come-fare-una-build.md`.
     🔴 **Il numero di build va cambiato in DUE target**, App e BudgetWidget:
     `CURRENT_PROJECT_VERSION` è scritto per target, e il campo «Build» di
     Xcode aggiorna solo quello selezionato. Se divergono l'archivio si
     costruisce senza un avviso e **l'upload viene respinto in validazione**
     (`CFBundleVersion Mismatch`, ITMS-90473) — quando ormai si aspetta.
     Successo il 14 agosto: app a 27, widget rimasto a 26. Verifica:
     `grep CURRENT_PROJECT_VERSION ios/App/App.xcodeproj/project.pbxproj`,
     i quattro valori dei target devono essere uguali.
   - **Android**: `npm run apk` copre tutto e lascia `.apk` + `.apk.zip` sul
     Desktop.

---

## Comandi

```bash
npm run dev          # http://localhost:3000
npm run build        # build produzione — esegue ANCHE il lint (gate attivo)
npm run lint
node_modules/.bin/tsc --noEmit -p .
npm run build:native # bundle statico in out/ (esclude middleware, /api, (public), /auth)
npx cap sync ios     # copia out/ dentro ios/App/App/public  ← OBBLIGATORIO
npx cap sync android

# Compila il progetto iOS senza Xcode e senza firma — da fare SEMPRE dopo
# aver toccato un file .swift, prima di consegnare.
xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator \
  -configuration Debug CODE_SIGNING_ALLOWED=NO build
```

**Prima di ogni push**: `tsc --noEmit` + `npm run build`. Il lint è un gate di
build: se fallisce, Vercel non deploya.

> ⚠️ **`xcodebuild` NON copia il bundle web.** Senza `npx cap sync ios` prima
> della build, l'app installata esegue il JavaScript vecchio e le modifiche
> sembrano non avere effetto. Vale anche per Android.

Fixture (Node con strip-types, nessun framework):

```bash
node --experimental-strip-types scripts/test-ocr-parse.ts
node --experimental-strip-types scripts/test-scan-memory.ts  # una correzione insegna davvero
node --experimental-strip-types scripts/test-recurrence.ts
sh scripts/test-notification-plan.sh    # quando parte una notifica, e su cosa
sh scripts/test-widget-snapshot.sh      # cosa finisce (e cosa NON finisce) nel widget
sh scripts/test-bank-csv.sh             # riconoscere l'estratto conto di una banca
sh scripts/test-bank-categorize.sh      # dalla causale della banca al negozio
sh scripts/test-balance-history.sh      # storico del saldo, e che torni con la card
sh scripts/test-settings-search.sh      # la lente delle impostazioni, coi refusi
sh scripts/test-username.sh             # nomi utente: unici, corti, non volgari
sh scripts/test-account-theme.sh        # il colore del conto non rende illeggibile nulla
sh scripts/render-widgets.sh            # disegna i widget su PNG, per guardarli
node --experimental-strip-types scripts/test-onboarding-steps.ts
sh scripts/test-auth-errors.sh        # la frase giusta davanti al problema giusto
node --experimental-strip-types scripts/test-import-amount.ts  # importo giusto da una cella importata
node --experimental-strip-types scripts/test-storage-mode.ts
node --experimental-strip-types scripts/test-crypto.ts   # nucleo E2EE
node --experimental-strip-types scripts/test-search-price.ts
node --experimental-strip-types scripts/test-pwned-password.ts
sh scripts/test-crypto-session.sh       # ciclo di vita delle chiavi E2EE
sh scripts/test-crypto-rows.sh          # quali campi si cifrano
sh scripts/test-key-ring.sh             # quale chiave apre quale riga
sh scripts/test-password-change.sh      # ordine dei passi + ripristino
sh scripts/test-group-crypto.sh         # la catena delle chiavi condivise
sh scripts/test-group-errors.sh         # codice scaduto, codice sbagliato o niente rete
sh scripts/test-shared-names.sh         # nessun involucro cifrato arriva a schermo
sh scripts/test-move-account.sh         # spostare una riga fra conti la ricifra
sh scripts/test-migrate-e2ee.sh         # migrazione su 4482 righe
bash scripts/test-date-helpers.sh      # helper date in 3 fusi orari
bash scripts/test-recurring-rules.sh   # motore ricorrenze sui moduli compilati
```

`scripts/seed-demo-account.mjs` popola l'account demo per la review App Store
(`--en` per i dati in inglese, `--delete` per rimuoverlo).

---

## Mappa del codice

```
src/
├── app/
│   ├── (main)/              rotte protette: dashboard, accounts, budget,
│   │                        categories, import (+ /import/bank), investments,
│   │                        reports, scan,
│   │                        settings, sharing (+ /sharing/gruppo),
│   │                        transactions, vendors
│   ├── (public)/            sito pubblico bilingue senza auth né Store:
│   │                        /scarica, /privacy, /cookie, /termini, /delete-account
│   ├── api/auth/{signin,signup}/   auth POST server-side (form nativo → 303)
│   ├── api/account/delete/  elimina il PROPRIO account (service_role)
│   ├── api/market/*         proxy quotazioni/grafici (pubblico, rate-limited)
│   └── login/               login, /check-email, /confirmed, /reset
├── components/
│   ├── charts/ dashboard/ landing/ legal/ layout/ onboarding/ pwa/
│   └── sharing/ transactions/ ui/
├── lib/
│   ├── analytics/           calcoli derivati (budget, categorie, fornitori,
│   │                        confronti, periodi, storico saldo) + pending.ts
│   ├── groups/              condivisione: client, shares, shared-data,
│   │                        shared-edit, scope-context (useScopedStore)
│   ├── i18n/                lingua e valuta it/en + server-locale per (public)
│   ├── investments/         pnl, holdings, use-live-quotes
│   ├── market/              twelvedata, justetf, eodhd, openfigi, search,
│   │                        isin-resolver
│   ├── ocr/                 parse (puro/testabile), layout (righe dai box),
│   │                        suggest, preprocess, native-ocr, index
│   ├── onboarding/          flags + steps (modello puro del tour)
│   ├── profile/             username (puro), photo (ridimensiona), store
│   ├── settings/            search (puro: la lente delle impostazioni)
│   ├── storage/             index (sceglie il repository), local, supabase,
│   │                        sync, driver, receipt-images, supabase-mappers
│   ├── supabase/            client, server, route, admin, middleware
│   ├── widget/              snapshot (puro: cosa vede il widget iOS), push
│   ├── bank-csv.ts          riconosce l'estratto conto di una banca (puro)
│   ├── bank-categorize.ts   dalla causale al fornitore/categoria (puro)
│   ├── store.tsx            StoreProvider + useStore — unica fonte di verità
│   ├── recurring-rules.ts   motore ricorrenze (puro, senza stato)
│   └── types.ts             AppState, entità, Repository
└── middleware.ts            updateSession (refresh token + gate auth)
```

Le pagine grandi (reports, transactions, transaction-form, import) sono state
lette riga per riga a luglio 2026 e promosse: **non serve ristrutturarle**.

---

## Dominio

**Conti** — ogni movimento appartiene a un conto. `defaultAccountId()` ritorna il
primo conto dello stato, mai un uuid fisso.

**Categorie** — 2 livelli via `parent_id` (una sotto-categoria non può averne
altre). `kind: income | expense`. Eliminando un padre i figli diventano
top-level.

**Fornitori** — nome unico per utente. Esiste un fornitore di sistema
"Sconosciuto" (`isSystem = true`), non eliminabile. `transactions.vendor` è il
nome denormalizzato, riallineato in `updateVendor`.

**Movimenti** — `kind`, `accountId`, `categoryId`, `vendorId`, `amount > 0`,
`notes`, `checked`, `receiptImage`, `planned`, `seriesId`, `investmentTxId`.
🔴 **Il SALDO conta la DATA, non il flag «pianificato»** (14 agosto): entra nel
saldo tutto ciò che ha `date <= oggi`, e basta. Prima si escludevano i soli
pianificati futuri, e un movimento datato domani ma inserito senza spuntare
«pianificato» toglieva (o aggiungeva) soldi al saldo di oggi — e il saldo è il
numero che si guarda per sapere se si può spendere. `t.date <= today`
**sostituisce** `isRealized`, non gli si aggiunge: lo comprende. Vale per
`getAccountBalance`, `getBalanceHistory` e la mediana della previsione, che
devono restare lo stesso insieme. ⚠️ `isRealized` resta com'è per report,
budget e categorie: lì un movimento futuro appartiene al suo mese e non va
nascosto.
🔴 **Il saldo si calcola in UN posto solo: `getAccountBalance`.** Il 17 agosto
la regola qui sopra è stata segnalata di nuovo come non applicata, e non era
una regressione: la **dashboard aveva una copia sua** del calcolo (più altre due
— il dettaglio per conto e la colonna «Saldo a oggi» dell'export), quindi la
correzione del 14 non l'aveva mai toccata. Ora tutte e quattro chiamano la
stessa funzione. Prima di scrivere `initialBalance + entrate − uscite` da
qualche parte: **esiste già**, e una seconda copia è un difetto che sopravvive
alla propria correzione.
⚠️ Il numero grande della dashboard **non dipende più dall'anno scelto**: è
quanto hai adesso, come nella pagina Conti e nel widget. Il netto dell'anno
c'era già nella card «Saldo netto {anno}» accanto — il bandone lo duplicava
sommandoci i saldi iniziali, e per chi usa la app da più di un anno quel numero
non era mai stato il suo saldo.
🔴 **Conseguenza da sapere prima di allarmarsi: allineando la dashboard il
numero SALTA, anche di molto**, e il salto è tutto lì — sono i movimenti degli
anni precedenti, che la vecchia formula buttava via. `getAccountBalance` non ha
**mai** avuto un filtro sull'anno (`git log -L` su `summaries.ts` lo conferma),
quindi Conti e dashboard mostravano due totali diversi da settimane: quello
giusto era Conti. Se un domani il saldo «cambia da solo», la prima cosa da
guardare è se qualcuno ha reintrodotto un filtro di periodo, non la cifratura.
⚠️ **Sotto al saldo ci sono i due addendi** («saldi iniziali X · movimenti fino
a oggi Y»). Servono a rendere verificabile un «il saldo è sbagliato»: un totale
da solo non si può controllare, mentre con gli addendi si vede subito se a non
tornare sono i saldi iniziali dei conti o i movimenti. Asserzioni 23-25 in
`scripts/test-balance-history.sh` tengono ferme le due identità che la
schermata mostra: totale = iniziali + movimenti, e la somma delle righe per
conto = il totale.
⚠️ **Sotto al saldo NON si scrive quanti movimenti futuri sono stati esclusi**
— c'era, l'utente l'ha fatto togliere il 19 agosto. Non riproporlo: chi guarda
il saldo vuole un numero, non una nota a piè di pagina. I movimenti con data
futura restano visibili dove stanno, cioè nella pagina Movimenti e nel loro
mese.
⚠️ **Il netto dell'anno sta nella stessa card del saldo**, non più fra le card
in fondo: sul telefono era sotto tre schermate di scorrimento. Nella sezione
dell'anno restano entrate e uscite — se ricompare una terza card «Saldo netto»
lì, è un doppione.
⚠️ **Due RIQUADRI, non due numeri sulla stessa riga** (scelto dall'utente fra
cinque proposte disegnate, 19 agosto): affiancati si schiacciavano e nessuno
dei due era il protagonista. Ogni riquadro ha la sua etichetta; da `md:` si
mettono in fila. Il titolo della card è lo **scope** e basta («Complessivo», o
il nome del conto): ripetere lassù «Saldo attuale» lo direbbe due volte, e su
schermo largo farebbe da titolo anche al netto dell'anno.
⚠️ **I selettori di mese e anno stanno SOTTO ai riquadri.** Erano affiancati ai
numeri e li stringevano da destra: era metà del motivo per cui la card sembrava
schiacciata, e non si vedeva guardando i due importi.
⚠️ **La riga di verifica («saldi iniziali · movimenti») compare da `md:` in
su.** Su telefono andava a capo e valeva un pezzo dell'altezza della card, per
un dato che si va a cercare solo quando un numero non torna.

**Budget** — periodi `monthly | quarterly | yearly`, `monthKey` = `2026-04` /
`2026-Q2` / `2026`. `accountId: null` = budget complessivo. Un budget annuale
senza mensili/trimestrali viene diviso pro-quota (`getDerivedBudget`).

**Ricorrenti** — sono una **regola** (`recurring_rules`), non righe pre-scritte.
Il movimento nasce quando la sua data arriva: `materializeDue` gira dopo ogni
`repo.load()` e crea solo le occorrenze scadute, ricavando il da farsi dalle
righe già esistenti (nessun `next_date` da tenere sincronizzato). L'indice unico
`(series_id, date)` impedisce i doppioni fra dispositivi.

**Memoria scansioni** (`scan_memory`) — una riga per IMPRONTA dell'esercente
(`piva:…` / `name:…`), e un solo esercente ne lascia parecchie: la P.IVA, il
nome letto dall'OCR, il nome del fornitore scelto. 🔴 **In lettura vince la più
RECENTE, mai la prima**, e a parità di fornitore vince comunque l'ultima scelta
fatta per quel fornitore. L'ordine di affidabilità (P.IVA prima del nome) serve
a capire CHI è l'esercente, non QUANDO è stata fatta la scelta. Fermarsi al
primo colpo — com'era fino al 12 agosto — significa che una correzione fatta su
uno scontrino dove la P.IVA non si è letta resta imparata solo sul nome, mentre
la riga della P.IVA conserva l'errore e continua a vincere per sempre: da fuori
sembra che l'app «impari solo dal primo scontrino di ogni tipo». 14 asserzioni
in `scripts/test-scan-memory.ts`, due delle quali riproducono il difetto.

**Investimenti** — portafogli, asset, operazioni buy/sell con **movimento di
cassa collegato** (`transactions.investment_tx_id`): escluso da spese/budget/
categorie via `isInvestmentCash`, incluso nel saldo. P&L a costo medio.

---

## Multi-utente (RLS strict)

Tutte le tabelle hanno `user_id uuid NOT NULL` con FK a `auth.users(id) ON DELETE
CASCADE` e 4 policy separate (`select`/`insert`/`update`/`delete`) con
`user_id = auth.uid()`.

Al primo login di un utente con 0 conti, `SupabaseRepository.load()` chiama
`bootstrapNewUser`: 1 conto "Principale", 1 fornitore "Sconosciuto", 12 categorie
seed — tutti con uuid freschi. Se un utente ha dati ma nessun fornitore di
sistema, `load()` glielo ricrea.

**Regole non negoziabili:**

1. Ogni insert/upsert nello `SupabaseRepository` include `user_id: await this.userId()`.
2. **Mai** usare gli uuid legacy `PRIMARY_ACCOUNT_ID` (`…001`) e
   `UNKNOWN_VENDOR_ID` (`…099`) come lookup o fallback: appartengono al primo
   utente e per gli altri causano FK violation o riferimenti incrociati. Usa
   `getSystemVendorId(vendors)` e la ricerca per `isSystem`.
3. **Le policy RLS si combinano in OR**: una sola policy `using (true)`
   sopravvissuta scavalca tutte le strict. Aggiungendo policy nuove bisogna
   droppare quelle aperte.
4. Le RLS si cambiano solo via SQL versionato, mai da TypeScript.
5. Tabella nuova ⇒ `user_id NOT NULL` + FK cascade + 4 policy strict + indice su
   `user_id` + trigger `fv_lww_guard` + publication `supabase_realtime`.

---

## Storage e sincronizzazione

`getRepository()` sceglie: **Sync** se `isNative()`, altrimenti **Supabase** se le
env ci sono, altrimenti **Local** (localStorage).

- `SyncRepository` — scrive su `LocalRepository` + coda persistente; flush
  ordinato verso Supabase (errore di rete → retry con backoff; errore permanente
  → scarto e `lastError`). `load()` = idrata → push → pull → replace. Offline
  ritorna il locale.
- 🔴 **All'avvio si dipinge PRIMA il locale, poi si allinea** — `loadFast()` sul
  `SyncRepository`, usato solo dal primo caricamento dello store. `load()`
  aspetta il cloud prima di restituire dati che ha già in mano: su un telefono
  erano **secondi a schermo vuoto a ogni accesso**, e un'app che non mostra
  niente sembra rotta. `loadFast()` torna `null` quando non c'è niente di
  locale (primo accesso su un dispositivo nuovo): lì si aspetta, perché un'app
  vuota che poi si popola è peggio di un'attesa.
  ⚠️ **Senza `materializeDue` sulla via veloce**: quella SCRIVE (crea le
  occorrenze dei ricorrenti scadute) e non deve partire due volte. La fa il
  caricamento completo un istante dopo.
- **`load()` è paginato** (`.range()` a 1000 righe, ordine `date desc, created_at
  desc, id asc`, cap 10 000): PostgREST tronca a 1000 e i movimenti vecchi
  sparirebbero in silenzio. Qualunque nuova `.select()` su transactions deve
  paginare.
- **Bulk atomici** — `bulkInsertTransactions` (chunk 200), `bulkDelete` /
  `bulkUpdate` (chunk 500). Mai `for (…) await store.addTransaction(…)`: è N
  volte più lento e il refresh-on-focus a metà corrompe lo stato. Lo store mette
  un lock sul refresh e ricarica alla fine.
- **Multi-dispositivo** — LWW per riga: `updatedAt` timbrato a ogni edit nello
  store, guardia DB `fv_lww_guard` che rifiuta le scritture più vecchie, più
  Supabase Realtime (refresh debounced). Le scritture della cache prezzi
  (`applyQuotes`, `setManualPrice`) **non** bumpano `updatedAt`, altrimenti il
  full-row sovrascriverebbe edit concorrenti.
- ⚠️ Il client Realtime va autenticato con `realtime.setAuth(jwt)`: da anonimo le
  RLS strict non consegnano nessun evento.
- **Immagini scontrino** — mai nel JSON di stato né in colonna: file nel bucket
  privato `receipts` (`<uid>/<txId>`), in locale su filesystem nativo o IndexedDB.
  Nello stato resta il marker `@receipt`.

Pagina movimenti a 10k righe: render lazy a 100 per volta (IntersectionObserver),
`React.memo` su `TransactionRow`, debounce 180 ms sulla ricerca.

---

## Auth

Form HTML nativo → POST a una Route Handler → **redirect 303**. Non XHR: Safari e
Apple Keychain offrono di salvare la password solo dopo una submit vera con
navigazione.

- `/api/auth/signin` e `/api/auth/signup` autenticano lato server e scrivono i
  cookie sul redirect (`src/lib/supabase/route.ts`). Errori mappati da uno
  `switch`, mai riflessi grezzi.
- ⚠️ Gli input email/password **non** vanno messi `disabled` durante la submit:
  un input disabilitato è escluso dal body della POST e le credenziali si
  perdono. Disabilita solo il bottone.
- Registrazioni pubbliche **attive**. Per chiuderle: Supabase → Authentication →
  Providers → Email → `Enable signups` OFF.
- Rotte pubbliche nel middleware, **match esatto** (mai prefisso): `/login`,
  `/login/check-email`, `/login/confirmed`, `/login/reset`, `/auth/signout`,
  `/api/auth/signin`, `/api/auth/signup`, `/api/market/*`, il gruppo `(public)` e
  `/.well-known/apple-app-site-association`.
- `?next=` è validato da `safeNext()` (`src/lib/safe-redirect.ts`): blocca
  `//host`, `/\host`, URL assolute e i trick dot-segment (`/..//host`).
- Nel nativo l'auth è client-side (sessione in Capacitor Preferences) e
  `AuthGate` sostituisce il middleware.
- ⚠️ **Senza rete non si ACCEDE, e va detto invece di lasciarlo intuire.** La
  password la verifica il server e sul dispositivo non ne esiste copia: un
  errore è l'esito corretto, ma «Si è verificato un errore» faceva credere di
  aver sbagliato password (successo l'11 agosto col telefono in aereo). Ora
  `login.err.offline` lo dice, e i tre percorsi — accesso, registrazione,
  password dimenticata — **non partono nemmeno**. ⚠️ Il «password dimenticata»
  era il peggiore: l'anti-enumeration inghiotte gli errori e mostrava «ti
  abbiamo scritto» quando non era partito niente.
  ⚠️ **`offline` è l'ULTIMA spiegazione, mai la prima**: se il server ha
  risposto vince ciò che ha detto, sennò una password sbagliata digitata mentre
  la rete sfarfalla diventa «sei senza connessione» e l'utente riprova la
  stessa password all'infinito. Mappa pura in `src/lib/auth-errors.ts`, 24
  asserzioni in `scripts/test-auth-errors.sh`.
  ⚠️ **La rete assente si riconosce dal NOME dell'errore, non dal testo.**
  supabase-js marca `AuthRetryableFetchError` con `status 0` ogni richiesta che
  non è mai partita, e vale identico ovunque; il testo invece lo scrive il
  WebView («Load failed» su iOS, «Failed to fetch» su Android) e può non essere
  nemmeno in inglese. La prima versione guardava solo il testo, e su iOS non
  scattava. `navigator.onLine` resta un di più: nel WKWebView non è affidabile.
  ℹ️ Chi ha già fatto l'accesso su quel dispositivo **non vede il login**: il
  marcatore sta nelle Preferences, che sono locali (`hasLoginMarker`).
- 🔴 **`AuthGate` non aspetta la rete per far entrare.** Chi ha già il marker
  d'accesso entra dopo la sola lettura del Keychain; `getSession()` si verifica
  DOPO. ⚠️ Senza rete quella chiamata **non fallisce subito**: supabase-js
  riprova con attese che raddoppiano, ed erano **30 secondi a schermo vuoto col
  telefono in aereo** (misurato l'11 agosto). Per lo stesso motivo `userId()`
  usa `getSession()` e non `getUser()`, che è un giro di rete in più: l'uid
  serve solo a timbrare `user_id`, e a rifiutare una scrittura sbagliata è
  comunque il server con le RLS.
  ⚠️ **La chiave dal Keychain sì che va attesa**: senza, il primo `load()`
  trova righe cifrate e mostra «chiavi bloccate» a chi non ha nessun problema.
  E con lei `resumePendingMigration()`, che però **guarda prima il flag** ed è
  istantanea quando non c'è niente da cifrare — prima invece ogni accesso
  rileggeva tutte le tabelle per scoprire che non c'era niente da fare.
- ⚠️ **Un cookie di sessione rotto va cancellato, non ripresentato.** Il
  middleware gira anche sui *prefetch* di `<Link>`: con 12 voci di menu una sola
  visita tentava ~12 refresh, tutti falliti, all'infinito. Misurato in
  produzione: 12,5 richieste/s a `/token?grant_type=refresh_token`, rate limit
  auth del progetto saturato e **login bloccato a TUTTI gli utenti su ogni
  dispositivo** ("troppi tentativi" senza aver sbagliato nulla). Il limite auth
  di Supabase è **per progetto**, non per utente né per IP: un solo client
  impazzito mette fuori uso l'intera app. Se ricompare, i log stanno in
  Supabase → Logs → Auth, e si guarda `remote_addr` + `grant_type`.

---

## App nativa — trappole verificate sul campo

- **Sequenza di build**: `npm run build:native` → `npx cap sync ios|android` →
  build da Xcode / Gradle. Saltare il sync = si testa il JS vecchio.
- 🔴 **Una modifica a un file Swift si COMPILA prima di consegnarla.** Il 14
  agosto ho consegnato un plugin che non compilava e l'utente si è trovato la
  build rossa. Non serve Xcode aperto né un dispositivo:
  `xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator
  -configuration Debug CODE_SIGNING_ALLOWED=NO build` — con `-scheme` (non
  `-target`, che non risolve i pacchetti SPM e fallisce su `IONFilesystemLib`).
  Compila anche l'estensione widget.
- 🔴 **Su iOS non esiste un'API pubblica per leggere i propri entitlement.**
  `SecTaskCreateFromSelf` e `SecTaskCopyValueForEntitlement` esistono nella
  documentazione ma sono **solo macOS**: su iOS non compilano nemmeno («cannot
  find in scope»). L'unica fonte leggibile dall'app è
  `embedded.mobileprovision` nel bundle — contenitore firmato con dentro un
  plist in chiaro, quindi basta cercarci la stringa senza decodificare niente.
  ⚠️ Va letto come `isoLatin1`: è per lo più binario e con `utf8` la decodifica
  fallisce restituendo nil, cioè un falso negativo. Non c'è sul simulatore né
  nelle build da App Store: lì si risponde «non so», mai «manca».
- ⚠️ **`CFError` non è bridged a `NSError`** in Swift: `error as NSError` non
  compila. Codice e dominio si leggono con `CFErrorGetCode` / `CFErrorGetDomain`.
- **I plugin locali non si auto-registrano.** `CAPBridgedPlugin` vale solo per i
  plugin-pacchetto npm. I nostri vanno registrati a mano: iOS in
  `MainViewController.capacitorDidLoad()` con `bridge?.registerPluginInstance(…)`
  (⚠️ `registerPluginType` è un no-op), Android in `MainActivity.onCreate` prima
  di `super`.
- **La query string di `window.location.assign` si perde nel WebView.** Le scelte
  che devono sopravvivere a un reload viaggiano in `localStorage` one-shot (es.
  `familyvault.login.mode`), con la query solo come fallback web.
- **Android: JDK 21, non 17** — i plugin Capacitor 8 lo pretendono. Se compaiono
  centinaia di "Duplicate class", è `kotlin-stdlib-jdk7/-jdk8` tirato dalle
  dipendenze di test: l'esclusione va in `allprojects` del `build.gradle` di
  **root** (nel solo `:app` non basta). Se un cambio di `sdk.dir` non ha effetto,
  è il daemon Gradle che cachea il bootclasspath: `./gradlew --stop`.
- 🔴 **Android: MAI forzare una versione di `kotlin-stdlib`.** Costata tre
  giorni (10 agosto): un `force '…:1.8.22'` nel `build.gradle` di root faceva
  **chiudere la app subito dopo l'accesso**, su hardware reale. I plugin
  Capacitor sono compilati con **Kotlin 2.2**, e il codice che il compilatore
  genera per ogni `suspend` chiama `kotlin.coroutines.jvm.internal.SpillingKt`,
  classe che **esiste solo da 2.2**: l'APK si costruisce senza un avviso e
  muore sul telefono con `NoClassDefFoundError` alla prima coroutine che parte
  davvero (la prima è `FilesystemPlugin`). I duplicati li tolgono le due
  `exclude`; **la versione la sceglie Gradle**, che prende la più alta e resta
  giusta da sé quando un plugin si aggiorna. Verifica:
  `./gradlew :app:dependencies --configuration debugRuntimeClasspath | grep
  kotlin-stdlib` deve convergere sulla più alta, e la classe dev'essere
  **definita** nel dex (`dexdump -f | grep "Class descriptor.*SpillingKt"` — la
  sola stringa non basta, un riferimento la contiene comunque).
- **Diagnosi di un'app che si chiude e basta** — due strumenti, entrambi
  nativi: `CrashCatcher.java` (gestore delle eccezioni non catturate,
  installato per primo in `onCreate`, scrive con **`commit()`** perché il
  differito non arriva mai) dice **quale** eccezione; `CrashReport.java`
  (`getHistoricalProcessExitReasons`, Android 11+) dice **perché** il processo
  è uscito. Il rapporto è un **dialog nativo** con «Copia»: se a morire è il
  WebView, una schermata HTML non comparirebbe mai.
  ⚠️ **Vanno letti PIÙ verbali, non solo l'ultimo**: la app occupa due processi
  e quando uno cade l'altro lo segue con «isolated not needed», che è solo
  Android che ripulisce un processo rimasto senza clienti. Il più recente è
  quasi sempre l'effetto — due diagnosi sbagliate sono nate da lì.
  ⚠️ **Una traccia lato JS non serve**: stava in `localStorage`, che il WebView
  scrive su disco in differita, quindi spariva proprio nel caso da coprire; e
  mostrava all'utente una schermata tecnica. Rimossa l'11 agosto — se
  riservisse, si rifà nativa.
- **`onRenderProcessGone` va gestito** (`RendererGuard.java`): chi non dichiara
  di averlo gestito si vede **terminare il processo dal sistema**, e Capacitor
  lascia il default, che significa "non gestito". Non era la causa del crash
  del 10 agosto, ma la regola vale per qualunque app Capacitor.
- **Android: non dichiarare `permission.CAMERA`**, di proposito. La scansione usa
  `<input type=file capture>` e `BridgeWebChromeClient` apre la fotocamera solo
  se il permesso **non** è dichiarato; dichiarandolo lo pretende a runtime e
  senza consenso la cattura fallisce.
- **OCR**: iOS usa Apple Vision, Android ML Kit (bundled, offline), il web
  Tesseract. Il plugin JS si chiama `VisionOcr` su entrambe le piattaforme.
  La **risoluzione conta**: non ridimensionare la foto prima dell'OCR (a 1600px
  lo stesso scontrino legge un importo sbagliato). Se il motore raggruppa già le
  righe passa `lineGrouped`, altrimenti `reconstructText` ricostruisce le righe
  dai bounding box — senza, su layout a colonne il totale è sbagliato.
- **Associated Domains** (password nel gestore di sistema) richiede un team a
  pagamento; l'entitlement è ora attivo anche su Debug.
- iOS gira anche su Mac Apple Silicon come "iPhone/iPad app on Mac"
  (`SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = YES`). Un'app iOS dev-signed **non**
  si lancia col doppio clic: il Run passa solo da Xcode.
- Il simulatore si cattura in modo affidabile con `xcrun simctl io … screenshot`.

---

## Regole di scrittura del codice

0. **Un percorso che accetta solo POST non si raggiunge con un link.** In GET
   Next risponde 405, e una risposta senza corpo né tipo Safari **la scarica**
   come un file: l'utente vede comparire «signout» nei Download e resta dentro
   l'account. Serve un `<form method="post">`. Vale per `/auth/signout`, che ha
   anche un GET di cortesia che rimanda al login senza sloggare — il logout
   resta POST perché in GET basterebbe un `<img src>` per buttare fuori chi
   visita una pagina.
1. **Colori** — mai `color ?? "currentColor"`: in dark mode eredita il bianco e i
   pallini spariscono. Usa `pickColor(id, color ?? undefined)`.
2. **Sito pubblico** — è art-directed con colori espliciti: ogni classe va
   accompagnata dal suo `dark:`.
3. **Mai un `<form>` dentro un `<form>`**: HTML invalido, il submit interno
   collassa il dialog senza fare nulla. I popover quick-create usano `<div>` +
   onClick/Enter.
4. **Radix Select controllato** che riceve un value il cui `SelectItem` non
   esiste ancora emette `onValueChange("")`: serve la guardia `if (!val) return`,
   altrimenti la categoria appena creata si deseleziona da sola.
5. **Tailwind non genera i valori arbitrari con una virgola dentro** (es.
   `mt-[max(env(safe-area-inset-top),24px)]`): usa uno stile inline.
6. **Date** — `new Date("yyyy-mm-dd")` è mezzanotte UTC e con i getter locali
   sposta il giorno a ovest di UTC. Usa `parseIsoDate`.
7. **TypeScript strict, zero `any`.** Nessun `@ts-ignore` senza motivazione.
8. **Errori** — `errorMessage(e)` da `utils.ts`, non `String(e)`.
9. **Niente uuid legacy** come fallback (vedi multi-utente).
10. **File SQL di migrazione**: si aggiungono, non si riscrivono. Sono la storia
    dello schema per chi deploya da zero.
11. **Un importo formattato è UNA parola sola**: né i separatori delle migliaia
    né lo spazio prima del simbolo spezzano la riga. In una colonna stretta non
    va a capo — **esce dalla colonna e si stampa sopra al vicino**. Accanto a un
    numero corto usa `flex` con `shrink-0` sul corto e `min-w-0` sull'importo,
    mai `grid-cols-2` (che dà metà card a un conteggio di 4 cifre), e
    `break-words` come ultima rete. Il caso che lo fa emergere è **l'iPad a
    1024pt**, dove scatta `lg:grid-cols-3` e la card scende a ~200px: sul Mac
    non si vede mai.
12. **Ogni targhetta con dentro un nome vuole `min-w-0 max-w-full` + `truncate`
    sul nome.** ⚠️ **Nel layout non c'è nessun `overflow-x` che faccia da
    rete**: un solo elemento più largo del suo contenitore fa **scorrere di lato
    la pagina intera**, e su un'app nativa quello scorrimento non deve esistere.
    Non è un caso di laboratorio — i nomi si allungano da soli: in vista
    condivisa il conto diventa «Principale · <persona>», e una categoria
    figlia si stampa «Padre › Figlia».
13. **Un nome che viene da un altro utente non si stampa mai grezzo.** Passa da
    `sharedDisplayName`: se il dizionario di gruppo non ha ancora l'etichetta,
    quel nome è un involucro `fvenc1:…`. Non è un caso raro né un errore — le
    etichette le pubblica il dispositivo del proprietario, che può non aprire
    l'app da giorni.
14. **In una lista stretta, niente colonne a larghezza fissa** (`w-16`, `w-20`).
    Sommate fanno un minimo che il contenitore non conosce, e sotto quella
    soglia il testo flessibile sparisce prima e il resto esce dopo. Due livelli
    — sopra i dati che si leggono, sotto quelli di contorno — non hanno un
    minimo.

---

## Migrazioni SQL

Tutte in radice, additive e idempotenti, **tutte già applicate live**.

| File | Cosa fa |
|---|---|
| `supabase_schema_v2.sql` | tabelle base + migrazione v2→v3 (multi-conto, vendor, budget per periodo) |
| `supabase_subcategories.sql` | `parent_id` sulle categorie |
| `supabase_multi_tenant.sql` | **`user_id` + RLS strict per-utente** — la base di tutto |
| `supabase_planned.sql` | movimenti pianificati |
| `supabase_icons.sql` | icone delle categorie |
| `supabase_investments.sql` | portafogli, asset, operazioni + `transactions.investment_tx_id` |
| `supabase_sync.sql` | `updated_at` + trigger `fv_lww_guard` (LWW) + publication realtime |
| `supabase_groups.sql` | condivisione: gruppi, membri, condivisioni, esclusioni categorie + funzioni `fv_*` SECURITY DEFINER |
| `supabase_scan_memory.sql` | memoria esercente → fornitore/categoria/conto |
| `supabase_receipts_storage.sql` | bucket privato `receipts` + 4 policy per-utente |
| `supabase_hardening.sql` | vincoli `amount >= 0`, limiti di lunghezza, MIME del bucket |
| `supabase_recurring_rules.sql` | `recurring_rules` + indice unico `(series_id, date)` |
| `supabase_e2ee_keys.sql` | `user_keys`: la chiave personale incartata dalla password. **Fuori da realtime di proposito** |
| `supabase_e2ee_group_keys.sql` | `group_keys` (chiave di gruppo incartata per ogni membro) + `group_labels` (dizionario condiviso) |
| `supabase_e2ee_group_account_keys.sql` | `group_account_keys`: la chiave di ogni conto condiviso, incartata con quella di gruppo |
| `supabase_rpc_execute_hardening.sql` | revoca `EXECUTE` a `anon`/`PUBLIC` su `fv_group_add_transaction` (regredita cambiando firma) + drop di `fv_group_update_transaction`. Con la query di verifica dei privilegi |
| `supabase_group_members_scope_fix.sql` | `fv_group_members` restituiva i membri di **tutti** i gruppi (mancava `gm.group_id = p_group_id`) + versiona `fv_my_shared_label_ids`, che esisteva solo live. Con le tre query di verifica |
| `supabase_profiles.sql` | `profiles` (nome utente in chiaro + foto cifrata con la chiave personale) + `group_profiles` (foto cifrata per il gruppo) + `fv_find_profile` / `fv_group_profiles`. Vincolo volgarità e unicità **nel database**, non solo nel client |
| `supabase_group_invite_expiry.sql` | i codici di invito scadono dopo 7 giorni: default sulla COLONNA (un codice eterno non deve poter nascere), scadenza esplicita nella rigenerazione (l'update non eredita il default) e `fv_join_group` che distingue «scaduto» da «non valido» |
| `supabase_group_identity.sql` | il gruppo ha una faccia e un nome che si cambia: `groups.photo` (cifrata con la chiave di GRUPPO, così la aprono tutti i membri e chi entra domani la vede da sé) + `fv_rename_group` (solo il creatore) e `fv_set_group_photo` (qualunque membro) |
| `supabase_group_labels_parents.sql` | le categorie **padre** entrano nel dizionario condiviso: `fv_my_shared_label_ids` le prendeva da `transactions.category_id`, e un padre non sta mai su un movimento — quindi il suo nome non si pubblicava mai e nei Report compariva un involucro al posto della riga di primo livello |

⚠️ Applicare le `create function` **senza** test che sollevano eccezioni nella
stessa transazione, o il rollback si porta via anche la funzione.

Reset completo dei dati in modalità Supabase:

```sql
truncate table public.transactions, public.budgets,
              public.categories, public.vendors restart identity cascade;
delete from public.accounts;
```

---

## Variabili d'ambiente

`.env.local` (le stesse su Vercel; le server-only come Secret):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=   # solo server — elimina account (/api/account/delete)
TWELVE_DATA_API_KEY=         # solo server — ricerca/prezzi USA, forex, crypto
EODHD_API_KEY=               # solo server — fondi comuni + resolver ticker→ISIN
```

Senza le prime due l'app gira in modalità localStorage (solo sviluppo locale).
Senza la service role, `/api/account/delete` risponde 501.

**Mai** il prefisso `NEXT_PUBLIC_` sulle chiavi server: finirebbero nel bundle.

---

## Sicurezza

Audit completo il 26 luglio 2026, con prove d'attacco eseguite davvero (JWT
simulati e rollback): il modello di autorizzazione è **corretto**. RLS attiva su
tutte le tabelle, zero policy per `anon`, le funzioni `SECURITY DEFINER`
hanno `search_path=public` e delegano il controllo ad `fv_can_edit_account`.
Nessuna chiave server nei bundle client.

🔴 **12 agosto 2026 — `fv_group_members` restituiva i membri di TUTTI i gruppi**
(id, ruolo ed **email**). Segnalato dall'utente come «una tester è entrata nel
gruppo senza codice, ha la coroncina, non riesco a espellerla»: non era entrata
affatto: aveva un gruppo suo, ed era la LISTA a essere sbagliata. Mancava
`gm.group_id = p_group_id`; il `where` presente controllava solo *chi chiede*,
mai *quali righe tornano* — un predicato costante rispetto alla tabella. Da lì
tutti i sintomi in fila: la coroncina era il suo ruolo di owner del PROPRIO
gruppo, e `fv_remove_member`/`fv_leave_group` "non funzionavano" perché facevano
la cosa giusta (cancellano dove `group_id = p_group_id`, e lì non c'era nessuno).
Nessun dato finanziario è uscito: provato che un non-membro, **anche avendo in
mano l'id del gruppo**, ottiene 0 movimenti / conti / categorie / fornitori /
portafogli — e l'id non era comunque ricavabile, perché la lista bacata non
restituiva `group_id`. Chiuso in `supabase_group_members_scope_fix.sql`.
⚠️ **La lezione: le RLS erano GIUSTE.** La policy di `group_members` è valutata
riga per riga e una `select` diretta non avrebbe fatto trapelare niente. A
perdere è stata la funzione che le RLS le **scavalca per mestiere**. Regola per
ogni `SECURITY DEFINER`: se prende un `p_<qualcosa>_id`, quel parametro deve
comparire nel `where` **anche per restringere le righe**, non solo per
autorizzare il chiamante. La caccia che l'ha trovato (contare quante volte una
funzione nomina il proprio `p_group_id`: una sola volta = sospetta) sta in coda
a quel file, da rifare a ogni `fv_*` nuova o modificata.
⚠️ Trovata nello stesso giro una **deriva di schema**: `fv_my_shared_label_ids`
esisteva solo in produzione, in nessun file versionato. Verifica:
`select proname from pg_proc … where proname like 'fv\_%'` confrontato col repo.

**Ri-audit dell'11 agosto 2026** (attacco attivo sul progetto vero: utente
autenticato qualunque simulato via `request.jwt.claims`, tutto in rollback,
solo conteggi mai contenuti). Un solo buco, **trovato e chiuso**:
- 🔴 **`fv_group_add_transaction` era eseguibile da `anon`/`PUBLIC`** — l'unica
  delle 26 `fv_*`. Regressione del 10 agosto: cambiarne la firma (`p_amount`
  `numeric`→`text`, per cifrare l'importo) l'ha **ricreata**, e in Postgres una
  funzione nuova nasce con `EXECUTE` a `PUBLIC`. Provato dal vivo: la chiamata
  anonima arrivava a interrogare il DB (400 «account not found») invece di
  essere respinta (401). Non scrivibile davvero — `fv_can_edit_account` esige
  `auth.uid() is not null` — ma porta aperta su una `SECURITY DEFINER` che
  scavalca le RLS. Chiuso in `supabase_rpc_execute_hardening.sql`, ri-testato:
  ora 401. **Regola: dopo ogni `create function` con firma cambiata,
  ricontrollare i privilegi** (`get_advisors` o la query in coda a quel file).
  Nello stesso file, drop di `fv_group_update_transaction` (firma vecchia
  `numeric`, mai chiamata, avrebbe scritto importi in chiaro).

Tutto il resto **regge**, verificato all'attacco: 4507 movimenti veri e 12
utenti, e un estraneo autenticato ne legge **0** (ogni tabella), ne modifica
**0**, ne cancella **0**; non può sabotare le chiavi E2EE altrui (`user_keys`,
`group_keys` → 0); da non-membro non legge movimenti né chiavi del gruppo; il
codice d'invito è un UUID (122 bit, non forzabile); il bucket `receipts` lega
la cartella all'uid su tutte e 4 le operazioni (INSERT compreso); `safeNext`
regge i trick di open-redirect; `/api/account/delete` prende l'uid dal token
validato, mai da un parametro. **Nota di config** (non un buco): la protezione
password-compromesse nativa di Supabase è OFF, ma l'app fa il proprio controllo
HIBP ai tre punti di password — coperto a livello app, accenderla è di più.

Difese attive da conoscere:

- **Rate limiting** su `/api/market/*` (60 req/min per IP, `src/lib/rate-limit.ts`).
  ⚠️ Il conteggio è **per-istanza**: misurato in produzione, frena l'abuso
  sostenuto di un singolo client, **non** un attacco distribuito.
- **Password compromesse**: controllo HaveIBeenPwned in k-anonymity
  (`src/lib/pwned-password.ts`), collegato a tutti e tre i punti dove si imposta
  una password (signup web, signup nativo, reset). **Fail-open deliberato**: se
  il servizio è giù la registrazione prosegue.
- **Cookie di sessione**: `secure` in produzione, `sameSite=lax`. `httpOnly`
  resta `false` per necessità architetturale (il client rilegge la sessione da
  `document.cookie`); il rischio è compensato impedendo l'XSS a monte.
- Security header e CSP in `next.config.mjs`.

Da rifare periodicamente: `npm audit` (all'ultimo tentativo il registry
rispondeva malformato; Next è su 14.2.35, che include la patch CVE-2025-29927),
controllo delle policy attive su Supabase, advisor Auth, log Vercel.

File chiave: `middleware.ts`, `api/auth/*`, `api/account/delete`,
`lib/supabase/{admin,route}.ts`, `lib/safe-redirect.ts`, `lib/rate-limit.ts`,
`supabase_multi_tenant.sql`, `next.config.mjs`.

---

## Debt noto

- ⚠️ `decryptRows` faceva `Promise.all` su tutte le righe: 2227 movimenti × 3
  campi = ~6.700 decifrature in volo insieme, per dieci tabelle in parallelo.
  Ora si lavora a lotti da 200 (`CRYPTO_BATCH`). Non è un'ottimizzazione:
  WebCrypto non va più veloce con seimila richieste in coda invece di duecento.
  Guardie sull'ordine in `scripts/test-crypto-rows.sh` — se i lotti si
  ricomponessero storti, i movimenti si scambierebbero gli importi in silenzio.
  ⚠️ **Non era la causa del crash Android** (lo era `kotlin-stdlib` forzato,
  vedi trappole native): ci ho creduto per un giro perché il sintomo combaciava,
  e correggere su una deduzione invece che su una prova è costato una build
  inutile all'utente.
- **Su device reale restano da provare** fotocamera dal vivo, sblocco biometrico
  e share sheet dell'export: verificati solo su emulatore.
  L'APK di debug si costruisce e si installa senza account Play né chiave di
  firma — `npm run apk` fa i tre passi e lascia sul Desktop l'`.apk` e un
  `.apk.zip` (WhatsApp rifiuta gli `.apk`). Procedura in
  `docs/android-sul-tuo-telefono.md`.
- **Nel simulatore iOS non si può iniettare una sessione dall'esterno.** La
  sessione nativa vive nelle Capacitor Preferences, ma scriverla nel plist del
  container non ha effetto (provato: cancellare le chiavi non riporta nemmeno il
  carosello di benvenuto — la app non le rilegge). Conseguenza: le schermate
  dietro al login (fotocamera, Face ID, share sheet, OCR ML Kit) si verificano
  **solo** dopo un accesso digitato a mano nel simulatore.
- Tesseract (solo web) è lento e al primo caricamento scarica i modelli: serve
  rete. Su iOS e Android l'OCR è nativo e offline.
- L'aria-label "Menu di navigazione" del `mobile-drawer` **non va tradotta** senza
  aggiornare in coppia il filtro in `tour-provider.tsx` che la usa per
  distinguere il drawer dai dialog.
- `deleteAccount` nello store elimina un **conto**, non l'utente: da non
  confondere con `POST /api/account/delete`.
- I file `~$*.sql` in radice sono lock di Excel/Numbers, non toccarli.

---

## Tooling

- **Supabase MCP** — project ref `beuixaqvebnnpeeplymx` (nome "Budget",
  eu-central-1). Ogni DDL applicato con `apply_migration` va **replicato** nel
  file SQL versionato, sennò chi deploya da zero ottiene uno schema diverso.
- **Vercel** — progetto `budget`, team `hahacactus-projects`. La CLI funziona
  **solo in foreground**. Se un push non auto-deploya:
  `vercel link --yes --project budget --scope hahacactus-projects` poi
  `vercel --prod --yes`.

## Documenti

| File | Contenuto |
|---|---|
| `docs/app-store-listing.md` | testi, screenshot e risposte dei moduli App Store |
| `docs/app-store-checklist.md` | requisiti e stato tecnico iOS/Play |
| `docs/play-store-setup.md` | Google Play: account, firma, moduli, test chiuso |
| `docs/android-sul-tuo-telefono.md` | installare l'APK di debug su un proprio telefono, senza account Play |
| `docs/come-fare-una-build.md` | build iOS e TestFlight passo passo: Run vs Archive, numero di build, aggiornare i tester |
| `docs/registro-trattamenti.md` | registro art. 30 GDPR + registro delle violazioni |
| `docs/i18n.md` | traduzione: architettura, aggiungere una lingua |
| `docs/supabase-email-setup.md` | template email e configurazione Dashboard |

> La cronologia dettagliata delle modifiche vive in `git log`, non qui: questo
> file descrive **com'è il progetto adesso**, non come ci è arrivato.
