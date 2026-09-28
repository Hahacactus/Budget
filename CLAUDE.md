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
  `/Volumes/SamsungT9/Progetti/Budget_Famiglia` (disco esterno APFS: senza, niente
  su cui lavorare; sulla Scrivania solo collegamenti; DerivedData e simulatori sul
  disco interno, quasi pieno) · hosting **Vercel** (auto-deploy su push a `main`,
  `budget-sooty-theta.vercel.app`) · DB/Auth **Supabase**.
- Niente a che vedere con **FaceUnlockAI** (`/Users/lollo/FaceUnlockAI`).

> ⚠️ Non rinominare la cartella `Budget_Famiglia`: scollega il worktree git e i
> tool "perdono" i file finché non torna al nome originale.

---

## Stato (24 settembre 2026)

- **iOS: da ricandidare con UNA sola versione, che supporti anche iPhone Duo**
  (16 settembre). Il Board ha chiuso la 5.6.4 il 18 agosto chiedendo una build
  nuova (lettera da conservare); la submission ritirata («Rifiutata dallo
  sviluppatore») si scioglie creandone una nuova. 🔴 **Mai ricandidare il binario
  del 28 luglio**: la sua tempesta di refresh dei token saturava il rate limit
  auth di progetto e bloccava l'accesso a tutti, revisore compreso (vedi Auth).
- **Prima di ricandidare** — fatte dall'utente il 24 settembre le prove su
  iPhone vero, iPhone 12 e Duo (simulatore di Xcode 27.1). Restano:
  1. archivio con **Xcode 27.1 definitivo** (esce a ottobre: una beta non va
     sull'App Store, e col 27.0 il Duo resta in compatibilità), dopo `npm run
     build:native` → `npx cap sync ios`, **build number sopra 36 in ENTRAMBI i
     target**, poi TestFlight. Il beta sta in `SamsungT9/Applicazioni/
     Xcode-beta.app` e si usa con `DEVELOPER_DIR=…/Contents/Developer`;
  2. **stato DSA «non operatore»** (app gratis, senza pubblicità né acquisti)
     dall'Account Holder in App Store Connect (`docs/app-store-listing.md` §5):
     senza, Apple toglie l'app dai 27 store dell'UE;
  3. revisione dei testi legali, poi la candidatura: le ultime cose.
  Testi, screenshot (pronti), credenziali demo e moduli in
  `docs/app-store-listing.md`; sullo store `BudgetBase · Personal Budget` / `· Budget personale`.
- **Distribuzione in tutto il mondo** tranne Cina continentale (ICP), Regno
  Unito (rappresentante art. 27), Russia, Bielorussia, Turchia, Arabia Saudita,
  Vietnam, Indonesia (registrazioni o dati in loco) e, fino alle nuove lingue,
  Canada (Québec: testi in francese). Si esclude in App Store Connect.
- **Età**: rating **4+**; Termini 14 anni, **18 negli USA e in India** (DPDP).
  🔴 **Il 18+ dello store non esonera dal Texas** (SB2420: *ogni* app verifica
  con i dati dello store) e altrove fa verificare gli adulti. **`AgeRangePlugin`**
  + `native/age-gate.tsx`: solo store USA e solo se iOS risponde
  `declaredAgeRangeRequired` (26.4+; da 26.2 `isEligibleForAgeFeatures`), chiede
  la fascia ad Apple e copre l'app sotto i 18; errore di Apple = non blocca.
  Niente minori, quindi niente consensi dei genitori. 🔴 **Cambio importante di
  Termini/Privacy** (dati, rating, funzioni, soldi): `SIGNIFICANT_UPDATE` in
  `legal-meta.ts` → avviso di sistema una volta, dove la legge lo chiede.
  Android: Play Age Signals, o USA esclusi su Play. **iOS minimo
  17** (widget 16), scelto il 21 settembre: su iOS 15-16 mai provata. ⬜ **Valute:
  solo EUR, USD e GBP** (`lib/i18n/config.ts`), da allargare (lo yen non ha
  decimali). **`ITSAppUsesNonExemptEncryption = false` è giusto** finché la
  cifratura passa tutta da WebCrypto, che è di iOS; ⚠️ una libreria crittografica
  nostra (es. Argon2id in WASM) vuole la dichiarazione ANSSI per lo store francese.
- **Android**: gira su un Galaxy A56 vero (e sull'emulatore `bbtest`); restano
  fotocamera dal vivo, biometrico, share sheet, tastiera nelle finestre e margini
  di `SystemBars`. Mai pubblicata. **Verifica degli
  sviluppatori** (Google, dal 2027): prima l'account **gratuito a distribuzione
  limitata** (20 dispositivi), poi quello a pagamento; registrare `app.budgetbase`
  vuole la **chiave di release** (Fase 2), che crea l'utente: password e `.jks`
  non passano mai da noi. `adb` resta esente.
- **Computer** (28 settembre): la stessa app in **Tauri** (`src-tauri/`).
  Windows dal **Microsoft Store** (firma gratis), Mac Intel con un `.dmg` dal
  sito firmato col Developer ID, che si aggiorna da sé (`latest.json` firmato in
  `public/download/mac/`, dal prossimo avvio; `docs/mac-setup.md`). Li compila
  GitHub a mano (`windows.yml`, `mac.yml`) con la foto dell'avvio; accesso e
  chiavi mai provati su un computer vero. Piattaforma Capacitor `desktop`
  (`lib/desktop.ts`): `isNative()` vero, plugin in versione web, `isDesktop()`
  spegne ciò che un computer non ha. Chiavi E2EE in Credential Manager /
  Portachiavi, a pezzi (Windows: 2560 byte per voce). **USA inclusi**: le leggi
  sull'età degli store valgono solo per i dispositivi mobili.
- **Chiavi Supabase**: l'app usa la *publishable*; lato utente una *secret key* al
  posto della service role (Vercel, `.env.local`), poi via le legacy. **Conferma
  email SPENTA** (SMTP Supabase: 2 email/ora per progetto): torna col dominio.
- **In sospeso, lato utente**: dominio (`budgetbase.it`) e casella; **A** (solo email) o
  **B** (anche il sito: entitlements, AASA, redirect, build). DNS su Cloudflare.
  🔴 **DNSSEC sui `.it` non con OVH né Gandi** (verificato il 28 settembre): serve
  un registrar accreditato DNSSEC al NIC con chiavi esterne, es. Register.it. ⚠️
  **Prima la zona su Cloudflare, poi i nameserver**, sennò `pendingUpdate`.
- ⚠️ **Investimenti NASCOSTI**, non cancellati: `INVESTMENTS_ENABLED` in
  `lib/features.ts` (menu, dashboard, pagine, proxy `/api/market/*`; gemello in
  `seed-demo-account.mjs`). Twelve Data/EODHD gratuiti e justETF non permettono
  di ridistribuire, e i prezzi a mano no. Per riaccenderli: fonte con licenza,
  poi Privacy e Termini. Gratis: i dati ritardati di 15' delle borse UE (art. 13
  MiFIR), che Deutsche Börse (`mfs.deutsche-boerse.com`) concede a chi non fa
  pagare niente; cambi dalla BCE.

---

## iPhone Duo (deciso il 16 settembre, avviato il 24 settembre 2026)

Pieghevole (dal 23 ottobre): esterno 466×678 pt, interno 669×951. Con l'SDK
27.1 status bar e navigazione vanno in una **barra verticale** (safe area ~84 pt)
a destra, sull'esterno e sull'interno in orizzontale; l'interno in verticale
torna alle barre orizzontali. Sull'esterno la cerniera è a sinistra.

- **Con l'SDK 27.0 l'app gira in una finestra di compatibilità** e il lavoro qui
  sotto non si vede: il Duo è supportato solo da un archivio fatto con **Xcode
  27.1 definitivo**. Il simulatore «iPhone Duo» vuole il runtime 27.1.
- **I comandi stanno dal lato della barra del sistema** (`navSideFor` in
  `lib/nav-side.ts`): ☰ e menu a destra da chiuso, barra laterale a destra da
  aperto in orizzontale. Dove la barra non c'è — iPhone normali, iPad, Mac,
  Android, web, Duo aperto in verticale — tutto resta a sinistra.
- Catena: `VerticalBarPlugin.swift` legge `traitCollection.verticalBarEdge` **per
  nome** (compila anche con l'SDK 27.0), riletto a ogni cambio di safe area,
  dimensioni, size class e `systemTraitsAffectingVerticalBarEdge` → `NavSideSync`
  → `data-nav="right"` su `<html>` → variante `nav-r:`. Il lato si ricorda
  (`familyvault.navside`) e uno script inline lo rimette prima del primo disegno.
- 🔴 **All'avvio il Duo parte con le barre orizzontali** (safe area in alto 82) e
  passa alla verticale 0,1–0,7 s dopo (misurato, 6 avvii). Per questo i `*Sync`
  **ascoltano prima e domandano dopo**, e una risposta più vecchia dell'ultimo
  avviso non vale: un cambio caduto fra le due andava perso.
- **Le finestre (`ui/dialog.tsx`) si centrano FRA le safe area laterali** (la ✕
  finiva dietro la fotocamera); chi passa una larghezza sua toglie gli stessi inset.
- Il ☰ sta in fondo a destra col **tema accanto, non «esci»** (parte senza
  conferma); niente swipe dal bordo per aprire il menu.
- 🔴 **Un pannello nascosto oltre il bordo DESTRO allarga la pagina**, che
  scorre di lato (a sinistra no): il menu a destra sta in un contenitore fisso
  con `overflow-hidden`.
- 🔴 **Safe area asimmetriche: mai presumere sinistra = destra** (anche ogni
  iPhone in orizzontale ha la Dynamic Island di lato).
- Linee guida Apple: non la sola app da telefono allargata, niente breakpoint per
  uno schermo preciso, da semi-piegato i controlli lontani dalla piega.
- **Da semi-piegato le finestre si aprono nella metà destra** (24 settembre):
  `FoldPlugin.swift` legge cerniera (`.partiallyOpen`) e piega
  (`reservedRegions(kind: .division)`, sennò il centro dello schermo) →
  `FoldSync` mette `data-fold="split"` e `--fold-end` → `[data-fold-aware]` in
  globals.css. Solo con l'SDK 27.1, via `#if canImport(UIKit.UIHingeInteraction)`
  (i due Xcode hanno lo stesso Swift: `#if compiler` non li distingue).
- ⚠️ **Simulatore del Duo**: pesantissimo e da riga di comando non si semi-piega:
  la disposizione si prova nel browser. 🔴 `screenConfig --display=N power`
  spegne gli schermi (tornano con `shutdown` + `boot`); uccidere `launchd_sim`
  lascia ~115 orfani: `pkill -9 -f 'iOS 27.1.simruntime/Contents/Resources/RuntimeRoot'`.

## Orizzontale e scorrimento (fatto il 17 settembre 2026)

- Un telefono in orizzontale supera `md:` (iPhone 12: 844×390 pt) e prende la
  **barra laterale con i nomi**, scelta dall'utente, in ~390 pt d'altezza.
- 🔴 **Menu e pagina scorrono SEPARATI** («devono proprio essere separati»): la
  barra è `sticky`, alta `h-dvh`, con scroll suo e `overscroll-contain`. La
  pagina resta sulla finestra di proposito: tocco sulla status bar, ripristino
  dello scroll e osservatori della lista movimenti funzionano solo così.
- In orizzontale la Dynamic Island sta di lato: `main`, header, barra, drawer,
  dialog, toaster, torna-su e fumetto del tutorial sommano gli inset laterali. I dialog hanno
  `max-h` meno gli inset e scorrono dentro.
- ⚠️ **Un elemento `sticky` dentro la pagina, sul telefono, va SOTTO l'header**
  (sticky, `z-30`, alto status bar + ~65 px):
  `top-[calc(env(safe-area-inset-top)+4.5rem)] md:top-[calc(env(safe-area-inset-top)+0.5rem)]`,
  con sfondo quasi opaco. La barra della selezione multipla stava a `top-2`,
  cioè dietro l'header, e trasparente mescolava i bottoni alle righe.
- **Ruotare il simulatore** (Xcode 27 non ha Simulator.app): `xcrun lldb -p <pid>`,
  `expr -l objc -- (void)[[[[[UIApplication sharedApplication] connectedScenes] allObjects] firstObject] requestGeometryUpdateWithPreferences:(id)[[NSClassFromString(@"UIWindowSceneGeometryPreferencesIOS") alloc] initWithInterfaceOrientations:(NSUInteger)24] errorHandler:nil]`,
  `detach`. Screenshot orizzontale, tocchi in coordinate verticali.

## Dimensione del testo del telefono (27 settembre 2026)

- L'app segue **Dynamic Type** (iOS) e la **scala dei caratteri** (Android)
  ingrandendo la PAGINA, non il solo testo: `lib/text-scale.ts` mette la scala
  (0,88–1,35) nel meta viewport, la pagina si impagina larga schermo/scala px CSS
  e le regole responsive si ridispongono. Il valore lo dà il nativo PRIMA degli
  script: iOS `MainViewController.publishTextScale` (user script, e a caldo),
  Android `TextScalePlugin` (`textZoom` 100, `setUseWideViewPort`, `BBTextScale`).
- 🔴 **Non `WKWebView.pageZoom`**: su iOS ingrandisce senza ridisporre (provato).
  🔴 **Android senza `width` nel meta impagina a 980 px** (larghezza da
  `outerWidth`, ricalcolata ruotando). 🔴 **Next aggiunge un SECONDO meta
  viewport dopo l'avvio** e vince l'ultimo: lo script li scrive tutti e li
  riguarda con un `MutationObserver`.
- Col tetto un iPhone da 375 pt diventa largo 278 px, un Android piccolo 246:
  **ogni schermata deve reggere 246 px**. Si prova nel browser a larghezza
  ridotta (come `store-screenshots.mjs`) cercando elementi E contenitori che
  scorrono più larghi dello schermo. Trovati così: bottoni che non andavano a
  capo (`ui/button.tsx` ora ha `min-h` e testo che va a capo), colonne `1fr`
  allargate da una stringa lunga (`minmax(0,1fr)`), il selettore nell'header.
- ⚠️ `FoldPlugin` passa la piega in px CSS dividendo per `scrollView.zoomScale`:
  col testo grande sul Duo semi-piegato non è ancora provato.

## Bottoni delle righe (settembre 2026)

- **Movimenti: modifica ed elimina sempre visibili** (col dito il passaggio del
  mouse non esiste): a riposo **70%**, al tocco pieni, **36 px** —
  `rowActionsClass` / `rowActionIconClass` in `ui/button.tsx`. ⚠️ La riga deve
  avere `group`, sennò restano al 70% anche al tocco.
- **Categorie e Fornitori: un solo «⋯»** (`ui/row-menu.tsx`), nome su **due
  righe**, conteggio in grigio sotto (mai un badge). Un padre ha il bottone
  scritto «Mostra N sotto-categorie» / «Nascondi»: la sola freccetta non diceva
  che, chiuse, si potevano riaprire.
- 🔴 **Al tocco il «⋯» si apre al RILASCIO**: Radix apre all'appoggio, e un dito
  partito da lì per scorrere la lista apriva il menu. `modal={false}`: un menu
  modale lascia bloccati i tocchi quando una sua voce apre un dialog.

---

## Dati degli utenti e cifratura end-to-end

L'utente **non vuole poter vedere i dati degli utenti**. Tutto ciò che segue
discende da lì.

- ✅ **Immagini degli scontrini mai caricate**: `pushReceiptImage` è un no-op e
  le foto restano sul dispositivo. Il bucket `receipts` è in sola lettura, per le
  immagini di prima del cambio.
- ✅ **Modalità «solo su questo dispositivo»**: `src/lib/storage/mode.ts` è il
  punto di verità unico, letto da `getRepository()` e `AuthGate`. Senza account
  non esce niente — nessun client Supabase, nessuna email. Si sceglie dal login,
  solo nativo. ⚠️ **La scelta chiede conferma ed è reversibile** (Impostazioni →
  «Accedi con il tuo account»): il bottone sta sotto il form di accesso, e chi lo
  toccava per sbaglio si ritrovava l'app vuota senza via di ritorno. Nessuna
  migrazione locale↔cloud: si esporta in Excel e si reimporta.
- **La web app è chiusa** (vedi Auth); resta il sito pubblico (`/privacy`,
  `/termini`, `/cookie`, `/scarica`, `/delete-account`, richiesti da Apple). Nel
  nativo il codice è firmato e non si sostituisce di nascosto, ed è questo che
  rende forte la E2EE. Sul web lo sblocco non esiste: la password non arriva mai
  al client.

### ✅ Cifratura end-to-end (completata ad agosto 2026)

**Decisioni prese, da non rimettere in discussione senza motivo:**

1. **Si cifrano testi E importi.** Il server sa solo *che* esiste un movimento e
   *quando*. `amount` è testo, niente `check` né tetti numerici, e ogni calcolo
   dipende dalla decifratura.
2. **La condivisione resta**, quindi le chiavi sono **per conto**. La revoca non
   è retroattiva: chi ha già decifrato conserva (scritto nei Termini, §5).

| Chiave | Copre | Dove sta |
|---|---|---|
| coppia RSA-OAEP 3072 per utente | riceve le chiavi altrui | pubblica in chiaro, privata incartata dalla password |
| chiave personale | categorie, budget, memoria scansioni, profilo | `user_keys.wrapped_dek` (KEK da PBKDF2-SHA256 600k) |
| chiave per conto | i contenuti dei movimenti di quel conto | `accounts.wrapped_key`, più `group_account_keys` incartata con la chiave di gruppo |
| chiave di gruppo | etichette condivise, foto del gruppo e dei profili | `group_keys`, una riga per membro |

Codice: nucleo `lib/crypto.ts` (AES-256-GCM; involucri `fvenc1:` / `fvkey1:`
preceduti dal carattere di controllo U+0001, che rende impossibile scambiare un
testo digitato per un cifrato; la versione nel prefisso permetterà di passare ad
Argon2id senza toccare i dati) · ciclo di vita `lib/crypto-session.ts` · campi
per tabella `storage/crypto-rows.ts` · chiave per riga `storage/key-ring.ts` ·
migrazione `storage/migrate-e2ee.ts` · accesso `storage/unlock.ts` ·
condivisione `groups/group-crypto.ts`.

**Regole:**

- 🔴 **In lettura un valore in chiaro è un ERRORE** (`decryptText` lo rifiuta):
  altrimenti un server ostile potrebbe sostituire un involucro con un importo a
  sua scelta. La tolleranza vive solo in `decryptTextAllowingPlain` /
  `decryptRow(…, true)`, e vale in **tre** percorsi su dati nostri che stanno per
  essere cifrati: verifica della migrazione, `moveRowsToAccount`,
  `publishMyLabels`. In lettura mai.
- **Gli importi non hanno ripiego**: una decifratura fallita interrompe il
  caricamento, invece di produrre uno zero che falserebbe saldi e report.
- 🔴 **Ogni scrittura su un campo cifrato passa da `encryptOut`** — e le RPC
  `fv_group_*` sono scritture anche loro: il server sa CHI può scrivere, non deve
  poter leggere COSA. Una `update` su più righe passa da
  `updateTxWithEncrypted`, che raggruppa per conto.
- 🔴 **Spostare una riga fra conti significa ricifrarla**, sia i movimenti sia i
  budget: si passa da `moveRowsToAccount`. Cambiare solo `account_id` lascia la
  riga chiusa con una chiave che nessuno cercherà più.
- **Ogni conto ha la sua chiave dalla nascita**: condividere è incartare una
  chiave che esiste già, mai ricifrare migliaia di movimenti.
- **Lo schema deve accettare il cifrato PRIMA che la migrazione parta**: un campo
  destinato a essere cifrato è `text`, con un tetto ≈ 1,34·n + 25.
- **Ogni `.select()` che copre una tabella intera va paginata**
  (`selectAllPaginated`): PostgREST tronca a 1000 righe e restituisce un
  successo.
- **La migrazione gira sul CLIENT ed è PER-ACCOUNT**: le chiavi non lasciano il
  dispositivo, quindi i dati di un account restano in chiaro finché *quell'*
  account non accede dall'app nativa. È idempotente, va a lotti da 200 e verifica
  ogni lotto riaprendolo; gira prima del `load()`, all'accesso e al riavvio.
  Prima di indagare un «non si cifra», guardare `user_keys` e
  `auth.users.last_sign_in_at`. Un account con le chiavi ma non ancora migrato si
  ferma: si guarda `lastMigrationError`.
- **Un campo cifrato con la chiave sbagliata sembra già migrato.** La migrazione
  lo riconosce provando la chiave che gli spetta; in lettura
  `decryptRowTryKeys` ripiega sulla personale.
- Decifratura a lotti da 200 (`CRYPTO_BATCH`), mai `Promise.all` su migliaia di
  righe; le guardie sull'ordine dei lotti stanno in `test-crypto-rows.sh`.
- **Nel Keychain / Keystore vanno la chiave personale E la coppia RSA**, su due
  `server` distinti; **mai** nelle Capacitor Preferences, che su iOS finiscono
  nei backup. Ricevere la chiave di un gruppo è già accettare una condivisione, e
  capita mesi dopo l'ultimo accesso digitato.
- **Chiavi bloccate**: `KeysLockedError` → `KeysLockedGate`, con le due vie
  d'uscita (esci e rientra · codice di recupero). Uno stato misto durante la
  migrazione invece è legittimo.
- **Condivisione.** `fv_group_*` restituisce solo le righe altrui. Le RLS di
  `user_keys` e `group_keys` non lasciano vedere gli altri membri, quindi chiavi
  pubbliche e detentori passano da `fv_group_public_keys` e
  `fv_group_key_holders`: allargare quelle policy non si può, perché RLS filtra
  righe e non colonne. La chiave di gruppo ha anche l'involucro `wrapped_for_self`,
  perché la coppia RSA non sempre torna dal Keychain. `group_labels.owner_user_id`
  non ha default. I depositi che servono agli altri (`depositMyAccountKeys`,
  `publishMyLabels`) sono best effort e **mai attesi**; le etichette si
  ripubblicano all'avvio per ogni gruppo (`refreshMyGroupLabels`).
- **Password dimenticata: tre reti**, e chi non ne ha nessuna perde i dati.
  1. `rewrapWithOldPassword`, dal cambio password: chiede la vecchia anche a
     sessione attiva. Sono due scritture su sistemi diversi, con ripristino se la
     seconda fallisce (`storage/password-change.ts`).
  2. `rewrapForNewPassword`, in `/login/reset`, **prima** di `updateUser`. Scatta
     solo se l'app ha le chiavi: link della mail aperto nell'app e chiave tentata
     dal Keychain.
  3. `unlockWithRecoveryCode`: codice da 120 bit, facoltativo, nelle
     impostazioni. Usarlo ri-incarta subito tutto sotto la password attuale.
  Altrimenti un reset via email su un account cifrato rende i dati illeggibili:
  lo dicono i Termini e l'avviso nella pagina di reset.
- **Link della mail dentro l'app**: `applinks` nell'AASA (`/login/reset*`,
  `/login/confirmed*`), entitlement con `?mode=developer`, `deep-link-handler.tsx`
  che instrada, token anche in `localStorage` monouso (`familyvault.deeplink`), e
  **`App.getLaunchUrl()` all'avvio** — ad app chiusa `appUrlOpen` non arriva, e un
  link che vale una volta sola si brucia. Diagnosi dai log auth: nessun `/verify`
  = il click non è mai partito; `/verify` con errore = token scaduto o già speso.
- PBKDF2 a 600k = 69 ms su M-series; Argon2id resta possibile (dipendenza WASM).
- 🔴 **Audit da rifare quando si aggiungono colonne**: confrontare
  `information_schema.columns` con la mappa di `crypto-rows.ts` — una colonna che
  manca dalla mappa è in chiaro e nessun test se ne accorge — poi contare per
  colonna le righe col prefisso dell'involucro, **senza mai leggerne i valori**.
  Le stringhe vuote risultano «in chiaro» ed è giusto: `encryptRow` le salta.
- GDPR: la cifratura non toglie il ruolo di Titolare, ma attiva l'esonero
  dell'art. 34 par. 3 lett. a in caso di violazione.

---

## Funzioni — le regole che valgono

### Notifiche
`lib/notifications/plan.ts` decide (puro), `notify.ts` esegue. **Tre sole**, e
non se ne aggiungono altre senza chiedere: riepilogo del mese il **1° alle
09:00**; ricorrente in scadenza il **giorno prima alle 09:00**, con nome e importo
esatti; budget all'**80% e al 100%** la sera alle 20:00, **una volta per mese e
per soglia**.
- Il testo è **congelato quando si programma**: ad app chiusa niente ricalcola, e
  con la E2EE nemmeno il server potrebbe.
- 🔴 **Il permesso si chiede solo accendendo l'interruttore**, mai al primo avvio.
  In fondo al tutorial «Non ora» **non** apre la finestra di sistema: su iOS un
  rifiuto non si ribalta più, e forzare violerebbe la 4.5.4 e la 5.6.3.
- 🔴 **`allowWhileIdle: true` su ogni programmazione**, prova compresa: senza,
  Android non sveglia il telefono e le notifiche escono tutte insieme alla
  riapertura dell'app. Guardia in coda a `test-notification-plan.sh`.
- Id stabili, che sostituiscono (iOS ne tiene 64 in attesa); si riprogramma
  anche **al ritorno in primo piano**: chi le riaccende dal telefono non
  riavvia l'app. La card legge permesso e attese dal sistema; soglia avvisata in
  `familyvault.notifications.budgetSeen`. Da provare: tocco ad app chiusa.

### Widget iOS e Siri
- 🔴 **Il widget non sa decifrare**: legge una **fotografia** (`lib/widget/
  snapshot.ts`) che l'app lascia nell'App Group: la situazione all'ultima
  apertura, con l'ora. In chiaro e leggibile a telefono bloccato, quindi il
  minimo (niente id, note o documenti); si cancella all'uscita dall'account.
- App Group `group.app.iVault` in **due** `.entitlements`. Se manca dal profilo di
  firma non c'è nessun errore: il widget resta vuoto per sempre.
- Viste disegnate su PNG da `sh scripts/render-widgets.sh`. Fino a iOS 16 niente margini dal sistema.
- `reloadAllTimelines()` solo quando cambia il CONTENUTO. Pagine con frecce e
  «1/2» da iOS 17 (WidgetKit non scorre); `RecentPage`/`RecentPageIntent` stanno
  in `BudgetWidgetViews.swift` perché lo script di render li compili.
- 🔴 **Siri riconosce solo le frasi elencate, alla lettera**, e il nome dell'app è
  obbligatorio in ognuna (`INAlternativeAppNames`: anche «Budget Base» e
  «Budget»). ⚠️ Xcode 27 riscrive `Info.plist` togliendo i commenti XML.
- 🔴 **Le stringhe di un App Intent devono essere LETTERALI** (sennò la
  scorciatoia sparisce); `.xcstrings` unico: `App/Localizable.xcstrings`. Siri
  non scrive: deposita importo e fornitore, e l'app li ritira.
- `budgetbase://` lo invoca chiunque: tre destinazioni, tutte di sola lettura.

### Import di estratti conto
⚠️ **Nascosto dal 27 settembre** (`BANK_IMPORT_ENABLED`, `lib/features.ts`):
tornerà rifatto meglio. `lib/bank-csv.ts` + `/import/bank`, pagina **separata**.
- Il file si riconosce, non si chiede di rinominare colonne: separatore dalla
  costanza dei campi, intestazione cercata nelle prime 40 righe, importo con segno
  o in due colonne dare/avere.
- 🔴 **`dd/mm` contro `mm/dd` si decide su TUTTA la colonna**; senza prove vince
  l'europeo, dichiarandolo nella UI.
- Nessuna riga sparisce in silenzio: gli scarti tornano con motivo e numero.
- I preset servono solo a dire «Riconosciuto: Intesa» e **non sono mai stati
  verificati su un export vero**: al primo file reale si controlla la firma.
- Auto-categorizzazione in `lib/bank-categorize.ts`: riusa `suggestFromReceipt`
  dopo `cleanBankDescription`. 🔴 **Quando non si capisce si lascia vuoto**, e si
  assegnano solo fornitori che esistono già.

### Storico e previsione del saldo
`lib/analytics/balance-history.ts`, sparkline nelle card dei conti e linguetta
«Saldo» nei Report.
- 🔴 **L'ultimo punto vale quanto il saldo scritto sulla card**: stesso filtro di
  `getAccountBalance`, e la serie finisce sempre al mese corrente.
- La finestra si taglia alla FINE, mai all'inizio. Assi con `domain` esplicito;
  gradienti con l'id da `useId()`.
- 🔴 **La previsione estrapola il FLUSSO MENSILE, con la MEDIANA**, non la linea
  del saldo: non dipende dal saldo iniziale, e una spesa eccezionale non si spalma
  sui mesi futuri. Servono movimenti in almeno 6 dei 12 mesi completi precedenti
  (mese in corso escluso); si proiettano 6 mesi, tratteggiati, mai sulla
  sparkline, e il punto di giunzione sta in entrambe le serie.

### Apple Intelligence nella scansione
Modello **sul telefono** (`SystemLanguageModel`, iOS 26+, iPhone 15 Pro in su):
gratis, senza tetto giornaliero, offline. Istruzioni e schema in
`ios/App/App/ReceiptReader.swift`, metodi `ai*` di `VisionOcrPlugin`, ponte in
`native-ocr.ts`, regole in `suggest.ts`. FoundationModels è collegato *weak*:
l'app resta da iOS 17.
- 🔴 **Solo nome del negozio e tipo di esercente, mai importo né data**: sul
  corpus il modello sbagliava 4 totali su 24, il parser nessuno.
- 🔴 **Aggiunge, non scavalca**: insegna del dizionario e regole vengono prima,
  e il nome vale solo se è stampato in testa (`groundedAiName`). Qualunque
  intoppo — spenta, iPhone non idoneo, modello in download, errore, 10 s — è la
  lettura di sempre. Interruttore in Impostazioni › Scansione scontrini (iPhone).
- ⚠️ Il modello è piccolo e sensibile alle parole: un esempio con un negozio
  vero finiva nelle risposte, e con `merchant: String?` rispondeva sempre null.
  Prima di toccare le istruzioni: `sh scripts/eval-receipt-ai.sh`.
- ⬜ **Private Cloud Compute** (i server di Apple): l'utente lo vuole se
  iscriversi è semplice e gratis. Servono Paid Apps agreement, Small Business
  Program ed entitlement chiesto ad Apple; poi l'informativa va aggiornata,
  perché il testo lascerebbe il telefono.

### Impostazioni
`components/settings/sections.tsx`: il **registro** è l'unica fonte di verità di
elenco, pagine e ricerca — un'impostazione nuova è una riga lì. Una pagina vera
per sezione sotto `/settings/…`, legali comprese, e **niente due colonne su nessuno
schermo**. La ricerca (`lib/settings/search.ts`) cerca le singole voci, ignora
gli accenti, accetta sinonimi IT+EN e perdona i refusi da 5 lettere in su.

### Profilo
`lib/profile/*` e `supabase_profiles.sql`.
- Nome utente libero di **2–20 caratteri**, unico, **in chiaro** (l'unicità lo
  pretende), cercabile solo per nome esatto e mai elencabile. Si propone entrando
  in un gruppo, saltabile.
- 🔴 **Le regole stanno in due posti gemelli**, `username.ts` e il SQL: se ne
  tocchi uno tocca l'altro. Volgarità confrontate come **parola intera**, mai come
  sottostringa (ci sono cognomi veri); gli insulti che sono anche toponimi si
  bloccano solo da soli. La chiave di unicità toglie accenti e punteggiatura ma
  **tiene lo spazio**, e la calcola un trigger.
- Foto cifrata in **due copie** (personale e per gruppo), 256 px, al massimo 48 KB;
  senza foto l'omino grigio come su WhatsApp (`profile/avatar.tsx`).
- Il nome sostituisce l'email in **un solo punto per lato**: `labelOf` e
  `ownerByUid`.
- Profilo e foto dei gruppi anche **su disco** (`familyvault.profile`,
  `familyvault.group.photos`), svuotati al logout. Una foto non ancora apribile
  (`photoLocked`) non sovrascrive quella già mostrata.

### Più gruppi condivisi
- 🔴 **Un gruppo ATTIVO alla volta.** Un gruppo è un confine di riservatezza:
  sommarli lo affiderebbe al solo codice che filtra.
- Il selettore sta a sinistra di «I miei» e compare da 2 gruppi. Il gruppo attivo
  si ricorda (`familyvault.group.active`), lo scope persona no; cambiando gruppo
  si torna a «I miei» e la cache condivisa si svuota.
- Nome del gruppo: solo il creatore (`fv_rename_group`, tetto gemello in
  `lib/groups/group-name.ts`). **In chiaro per scelta** (27 settembre: visibile
  subito a chi entra), dichiarato nella Privacy §8. Foto: qualunque membro,
  cifrata con la chiave di gruppo. Ordine di creazione, mai riordinato; un
  gruppo nuovo diventa l'attivo.
- `/sharing` è l'elenco, `/sharing/gruppo` la scheda del gruppo attivo, **senza id
  nell'indirizzo**: l'export statico non conosce gli id, e così «quale guardo» e
  «quale è attivo» sono la stessa cosa.
- Entrando nessuno vede niente finché non si condivide un conto, e un avviso lo
  dice. `join-share-prompt.tsx` propone i conti **in sola lettura**, con «Per ora
  niente» alla pari.
- `GroupKeyPendingError`: la chiave la incarta un altro membro quando apre l'app,
  quindi il bottone si spegne col motivo invece di dire «riprova».
- Codici di invito: scadono dopo 7 giorni (default sulla colonna, esplicito nella
  rigenerazione); «scaduto» e «non valido» sono errori diversi; `lower(trim())`.
  Rigenera **solo il creatore**, e a codice scaduto con un bottone scritto, non
  la sola icona ↻; gli altri membri leggono a chi chiederlo, per nome.
- I gruppi **non funzionano offline**: `codeForGroupError` traduce gli errori
  grezzi del WebView.
- 🔴 **Col permesso di modifica, sul conto altrui si fa tutto come sul proprio**
  («uguale al mio», 22 settembre): fornitori e «+», verificato, pianificato e
  ricorrente, modifica, spunta, «Seleziona», Scansiona. Un solo permesso per
  conto; si nasconde per categoria o per fornitore, e sparisce il movimento.
- 🔴 **Le scritture sul conto altrui passano da `scope-context`**:
  `useNewTransaction` (nuovo, pianificato, ricorrente) e `useScopedStore`
  (modifica, spunta, in blocco) chiamano le RPC `fv_group_*`.
  `store.addTransaction` con un conto altrui scriveva fra i MIEI dati.
- Categoria o fornitore creati lì nascono col **nome vuoto** nei suoi dati e il
  nome nel dizionario; il suo telefono li **adotta** (`adoptPendingNames`, con
  `.eq("name","")`: un nome scelto nel frattempo vince).
- I ricorrenti altrui li genera **chiunque abbia la modifica**
  (`materializeSharedDue`): `(series_id, date)` è unico. In sola lettura no.
- 🔴 **Nel codice di gruppo l'uid non si tiene in memoria** (`currentUserId()`):
  cambiando account l'app non si riavvia, e un uid vecchio firmava le etichette
  col nome del precedente (403: 14 categorie di Team Greco senza nome).
- 🔴 **Ciò che scrive nel MIO repo riceve lo store NON filtrato** (`useStore`),
  mai quello dello scope (guardando un altro membro contiene i SUOI dati). Nella
  vista Insieme i suoi id sono rimappati sui miei: si modifica la riga ORIGINALE.

### Coda di lavoro aperta
- ⬜ Revisione della pagina Budget.
- ⬜ Consigliare da qualche parte di generare il codice di recupero.
- ⬜ Grande revisione dell'import: correggere le assegnazioni prima di importare,
  **per esercente** e non per riga.
- ⬜ Obiettivi di risparmio e patrimonio netto nel tempo — **si parte chiedendo,
  non proponendo**.
- ⬜ Qualche testo parla ancora di «un gruppo» al singolare.
- ⛔ **Accesso con Apple e Google: fermato il 20 agosto, non riproporlo.** Tutta la
  E2EE parte dalla password, e una chiave derivata da qualcosa che il provider
  conosce non sarebbe più end-to-end. Se mai si riprende: dopo l'approvazione su
  App Store, e aggiungendo Google diventa obbligatorio Sign in with Apple (4.8).

---

## Interfaccia — trappole già pagate

- **Benvenuto** (`onboarding/welcome-screen.tsx`, 27 settembre): una frase
  grande su COS'È l'app, due frasi (cosa fai; gratis e cifrato), il bottone.
  Scartati il carosello con aloni e gradienti («fatto con l'AI») e un grafico
  telefono/server cifrato («troppo pieno, non si capisce niente»): un'immagine
  da capire fa sembrare l'app complicata. 🔴 **Il bottone principale resta
  visibile senza scorrere** a ogni misura, testo di sistema grande compreso.

- 🔴 **Un'affordance che si può scambiare per decorazione non è
  un'affordance.** Le linguette dei Report scorrevano già, ma una sfumatura ai
  bordi non si vedeva: ora ci sono **frecce vere**, solo dal lato in cui c'è altro.
  Lo scorrimento è calcolato a mano: `scrollIntoView` su iOS sposta anche gli
  antenati e fa saltare la pagina. Vale per i chip dei filtri: grigi, con una ✕
  da 12 px, sembravano etichette — ora sono bottoni colorati, e «Azzera» pure.
- 🔴 **Mai `window.confirm` / `window.prompt`**: nel WebView li disegna
  Capacitor, con «Ok» e «Cancel» scritti a mano in inglese su iOS e Android.
  Si usa `askConfirm` / `askText` (`ui/confirm.tsx`, host nel root layout).
- 🔴 **Hover e clic sullo stesso stato non convivono su un touchscreen**: iOS
  sintetizza il `mouseenter` prima del `click` nello stesso gesto, e la torta si
  selezionava e deselezionava da sola. Due stati separati. Il tocco su una fetta
  la seleziona e basta, non apre il dettaglio.
- 🔴 **I flag dell'onboarding sono per utente, e la chiave usa l'uid.** `AuthGate`
  fa entrare prima di verificare la sessione, quindi nei primi istanti l'uid
  «vivo» è null: si usa l'ultimo uid noto (`fv.lastuid`), azzerato al logout. In
  modalità solo locale un uid non esiste e la chiave è fissa, `local`. Senza,
  pallini e suggerimenti ricomparivano da capo a ogni avvio.
- **Colore del conto** (`deriveAccountTheme`): due versioni, tema chiaro e
  scuro. Il contrasto si misura con la luminanza WCAG — la `l` di HSL non dice
  quanto è luminoso un colore — e si corregge spostando la luminosità, **mai la
  tinta**. La scheda-suggerimento è opaca (`bg-accent` + `text-accent-foreground`).
  79 asserzioni in `test-account-theme.sh`.
- 🔴 **Creazione al volo («+») e lente = una FINESTRA figlia** di quella del
  movimento, mai un popover dentro di lui: il `transform` del `DialogContent` fa
  da contenitore ai `position: fixed` interni e il suo `overflow` li taglia, e il
  dialog blocca lo scorrimento di ciò che non è suo (l'elenco della lente non
  scorreva col dito). Al tocco la lente sta in ALTO, sopra la tastiera;
  `autoFocus` solo con `!isCoarsePointer()`; voci da 44 px; colore e icona
  chiusi al tocco; i due bottoni affiancati, dove arriva il pollice.
- 🔴 **La tastiera, sul WebView iOS, non cambia `innerHeight` né `100dvh`**: lo
  dice solo `visualViewport`. `KeyboardSync` ne copia posizione e altezza in
  `--vv-top` / `--vv-h`, le finestre (`ui/dialog.tsx`) si centrano e si
  accorciano lì, e il campo attivo si porta in vista dentro la finestra
  (`revealInScrollers`, a mano). Mai `@capacitor/keyboard` col resize nativo:
  provato, nascondeva il campo attivo e toglieva la barra col ✓.
- 🔴 **Toccare un toast non chiude mai un dialog**: il toaster sta fuori
  dall'albero del dialog, e per Radix quel tocco era «fuori» — chiudeva il
  movimento appena creata una categoria. `onInteractOutside` in `ui/dialog.tsx`
  lascia passare `[data-toaster]` e i popper di Radix; il velo scuro chiude come
  sempre.
- **Tutorial** (`coach-mark.tsx`): riconosce il menu aperto e dice di chiuderlo.
  🔴 Il bersaglio si misura TAGLIATO dai contenitori che scorrono (`visibleRect`),
  sennò l'anello finisce su ciò che gli sta davanti; `reveal` lo porta in vista
  all'arrivo; `quiet` (il «Salva» in fondo al movimento) mostra solo anello e
  freccia, senza il fumetto centrato che copriva categoria e fornitore.
- Le icone dicono cosa la cosa È: niente stelline decorative. La stella resta solo
  fra le icone che l'utente può scegliere per una categoria (`lib/icons.ts`).
- «Vedi i movimenti» (nel «⋯» di Fornitori e Categorie) porta a
  `/transactions?vendor=<id>` / `?category=<id>`, già filtrato: nessun elenco a
  parte. Il filtro **sostituisce** gli altri (`transactionsDefault`): un anno o
  una ricerca rimasti dall'ultima visita nasconderebbero proprio quei movimenti.
- Nel selettore persona la foto (18 px) compare **solo se esiste**: nessun
  segnaposto e nessuna iniziale.
- Gli overlay fissi sommano `env(safe-area-inset-top)` (il WebView è
  `viewport-fit: cover`); lo stesso vale per i lati, vedi Orizzontale.
- 🔴 **`useSearchParams` vuole un confine `Suspense`** nelle pagine dell'export
  statico: senza, `npm run build:native` fallisce.

---

## Nel dubbio si chiede

Davanti a un bivio o a due letture possibili della richiesta, **fermati e
chiedi** invece di scegliere in silenzio: una scelta ragionevole ma non condivisa
produce lavoro sulla base sbagliata. Vale per le decisioni che cambiano
**materialmente** il lavoro (quali campi cifrare, se una funzione sopravvive, se
una scelta è reversibile); le convenzioni ordinarie si decidono e si dichiarano.

---

## Chiusura di ogni lavoro

Alla fine di **ogni** task, prima di dire che è finito, aggiorna i file che il
lavoro ha reso obsoleti. Non è un extra: un `.md` che descrive uno stato che non
esiste più è peggio di nessun `.md`.

1. **`CLAUDE.md`** — stato, regole e trappole verificate. **Sostituendo la riga
   vecchia, mai accumulando**: la cronologia sta in `git log`. 🔴 **Pulito,
   sempre** (chiesto il 17 settembre): di un difetto chiuso resta la regola che
   insegna, in poche righe; un lavoro finito diventa una riga o sparisce.
   **Tetto: 1.200 righe** (`wc -l`): arrivati lì si snellisce prima di aggiungere.
2. **`docs/*`** — listing/checklist App Store, i18n, setup email: stessa regola.
3. **Testi legali** (`privacy`, `cookie`, `termini` + testi di consenso) — se il
   lavoro tocca dati, permessi o servizi terzi, allineali **senza aspettare che
   te lo chieda**, e dillo.
4. **Messaggio di commit** — descrive l'effetto per l'utente, non il file
   toccato.
5. **Dire SEMPRE se serve una build**, a ogni consegna, anche quando è no
   (chiesto l'11 agosto). Due righe secche:
   - **Xcode / iPhone**: se il lavoro tocca `src/` o `ios/` (solo `android/` ⇒
     no): `npm run build:native` → `npx cap sync ios` → Run o Archive. ⚠️
     `xcodebuild` da solo non copia il bundle web: si prova il JavaScript vecchio.
   - **TestFlight (tester interni)**: quando cambia qualcosa che si vede o si
     sente; gli interni non passano dalla Beta App Review. Passi in
     `docs/come-fare-una-build.md`. 🔴 **Numero di build cambiato in DUE
     target**, App e BudgetWidget (il campo «Build» di Xcode aggiorna solo il
     selezionato): se divergono l'upload è respinto (ITMS-90473). Verifica:
     `grep CURRENT_PROJECT_VERSION ios/App/App.xcodeproj/project.pbxproj`.
   - **Android**: `npm run apk` copre tutto e lascia `.apk` + `.apk.zip` sul
     Desktop, senza account Play né chiave (`docs/android-sul-tuo-telefono.md`).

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

Sull'iPhone dell'utente senza aprire Xcode (collegato e abbinato; l'account
Apple deve già stare in Xcode):
`xcrun devicectl list devices` per l'UDID →
`xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug
-destination 'id=<UDID>' -allowProvisioningUpdates build` →
`xcrun devicectl device install app --device <UDID> <DerivedData>/Build/Products/Debug-iphoneos/App.app`
→ `xcrun devicectl device process launch --device <UDID> app.iVault`.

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
sh scripts/test-label-publish.sh        # i miei nomi arrivano al gruppo, e l'adozione
sh scripts/test-move-account.sh         # spostare una riga fra conti la ricifra
sh scripts/test-migrate-e2ee.sh         # migrazione su 4482 righe
bash scripts/test-date-helpers.sh      # helper date in 3 fusi orari
bash scripts/test-recurring-rules.sh   # motore ricorrenze sui moduli compilati
sh scripts/test-recurring-materialize.sh # due generazioni insieme, una spesa sola
sh scripts/eval-receipt-ai.sh           # Apple Intelligence sul corpus (Mac con AI)
node scripts/store-screenshots.mjs      # screenshot App Store (dopo build:native)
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
│   ├── api/auth/{signin,signup}/   del web chiuso: irraggiungibili
│   ├── api/account/delete/  elimina il PROPRIO account (service_role)
│   ├── api/market/*         proxy quotazioni/grafici (pubblico, rate-limited)
│   └── login/               login, /check-email, /confirmed, /reset
├── components/
│   ├── charts/ dashboard/ landing/ legal/ layout/ onboarding/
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
│   ├── features.ts          interruttori: investimenti e import dalla banca (spenti)
│   ├── desktop.ts           app per computer: piattaforma, comandi Tauri, link esterni
│   ├── secure-store.ts      archivio protetto: Portachiavi, Keystore, Credential Manager
│   ├── bank-csv.ts          riconosce l'estratto conto di una banca (puro)
│   ├── bank-categorize.ts   dalla causale al fornitore/categoria (puro)
│   ├── store.tsx            StoreProvider + useStore — unica fonte di verità
│   ├── recurring-rules.ts   motore ricorrenze (puro, senza stato)
│   ├── recurring-materialize.ts  scrive le occorrenze scadute
│   └── types.ts             AppState, entità, Repository
└── middleware.ts            chiude il web: elenco di rotte aperte, il resto → /scarica
```

Le pagine grandi (reports, transactions, form, import): **non serve ristrutturarle**.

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
- 🔴 **Il SALDO conta la DATA, non il flag «pianificato»**: entra tutto ciò che ha
  `date <= oggi`. `isRealized` resta per report, budget e categorie, dove un
  movimento futuro appartiene al suo mese.
- 🔴 **Il saldo si calcola in UN posto solo: `getAccountBalance`** (dashboard,
  Conti, dettaglio, export): una seconda copia sopravvive alla propria
  correzione (è successo). Il numero della dashboard **non dipende dall'anno
  scelto**: se il saldo «cambia da solo», si cerca un filtro di periodo.
- **Card del saldo in dashboard** (scelta dall'utente): titolo = scope; saldo di
  oggi e netto dell'anno con la percentuale di risparmio, in fila da `md:`;
  selettori di mese e anno **sotto**; la riga «saldi iniziali · movimenti fino a
  oggi» solo da `md:` (asserzioni 23-25 in `test-balance-history.sh`). **Mai**
  una nota sui futuri esclusi, **mai** una terza card «Saldo netto».

**Budget** — periodi `monthly | quarterly | yearly`, `monthKey` = `2026-04` /
`2026-Q2` / `2026`. `accountId: null` = budget complessivo. Un budget annuale
senza mensili/trimestrali viene diviso pro-quota (`getDerivedBudget`).

**Ricorrenti** — sono una **regola** (`recurring_rules`), non righe pre-scritte.
Il movimento nasce quando la sua data arriva: `materializeDue`
(`lib/recurring-materialize.ts`) gira all'avvio, a ogni `refresh()` e quando si
crea o modifica una regola, e crea solo le occorrenze scadute, ricavando il da
farsi dalle righe già esistenti (nessun `next_date` da tenere sincronizzato).
🔴 **Un'occorrenza `(series_id, date)` esiste una volta sola, anche in locale.**
Due generazioni partite dallo stesso stato la calcolano entrambe (in dev a ogni
avvio, per lo StrictMode). Nel cloud le ferma l'indice unico, in locale
`LocalRepository.bulkInsertTransactions`, che scarta le copie. Se il repository
ne scarta, `materializeDue` ricarica: a schermo mai un id che non è su disco.

**Memoria scansioni** (`scan_memory`) — una riga per IMPRONTA dell'esercente
(`piva:…` / `name:…`), e un esercente ne lascia parecchie. 🔴 **In lettura vince
la più RECENTE, mai la prima**: l'ordine di affidabilità (P.IVA prima del nome)
serve a capire CHI è l'esercente, non QUANDO è stata fatta la scelta. Fermarsi al
primo colpo faceva «imparare solo dal primo scontrino». 14 asserzioni in
`scripts/test-scan-memory.ts`.

**Investimenti** (nascosti, vedi Stato) — portafogli, asset, operazioni
buy/sell con **movimento di cassa collegato** (`transactions.investment_tx_id`):
escluso da spese/budget/categorie via `isInvestmentCash`, incluso nel saldo.
P&L a costo medio.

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
- 🔴 **All'avvio si dipinge PRIMA il locale, poi si allinea**: `loadFast()` del
  `SyncRepository`, solo al primo caricamento dello store (`load()` aspetta il
  cloud: erano secondi a schermo vuoto a ogni accesso). Torna `null` se in
  locale non c'è niente (dispositivo nuovo): lì si aspetta. ⚠️ **Senza
  `materializeDue` sulla via veloce**: scrive le occorrenze scadute e non deve
  partire due volte; la fa il caricamento completo un istante dopo.
- **`load()` è paginato** (`.range()` a 1000, ordine `date desc, created_at desc,
  id asc`, cap 10 000): PostgREST tronca a 1000 in silenzio, quindi ogni nuova
  `.select()` su transactions pagina.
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
- **Immagini scontrino** — mai nel JSON di stato né in colonna: restano sul
  dispositivo (filesystem nativo o IndexedDB) e nello stato c'è il marker
  `@receipt`; il bucket `receipts` è solo per le vecchie (vedi E2EE).

Pagina movimenti a 10k righe: render lazy a 100 per volta (IntersectionObserver),
`React.memo` su `TransactionRow`, debounce 180 ms sulla ricerca.

---

## Auth

**Il web è chiuso** (27 settembre): `middleware.ts` lascia passare, a match
esatto, il sito pubblico, `/login/reset` e `/login/confirmed` (dove atterrano i
link delle email se il telefono non apre l'app), `/api/account/delete` e
`/api/market/*`; tutto il resto va a `/scarica`. 🔴 **Una route che l'app chiama
sta nell'elenco**: l'app non ha cookie, e `/api/account/delete` fuori elenco
finiva al login già al preflight CORS — dall'app l'account non si eliminava.
Sul web, finita la reimpostazione o la conferma, la sessione si chiude
(`signOut` locale): il cookie restava per mesi. `/api/auth/*`, `/auth/signout` e
il ramo web di `login/page.tsx` sono irraggiungibili. Il vecchio `sw.js` è
sostituito da uno che toglie cache e se stesso.

- Registrazioni pubbliche **attive**. Per chiuderle: Supabase → Authentication →
  Providers → Email → `Enable signups` OFF.
- Nel nativo l'auth è client-side (sessione in Capacitor Preferences) e
  `AuthGate` sostituisce il middleware. Chi ha già fatto l'accesso su quel
  dispositivo non vede il login (`hasLoginMarker`).
- 🔴 **Il rinnovo del token va riacceso al ritorno in primo piano**
  (`startAutoRefresh()` / `stopAutoRefresh()` sull'`appStateChange`): iOS congela
  il `setInterval` di supabase-js ad app sospesa. Il **blocco con Face ID resta
  com'è**: non accenderlo e non proporlo.
- 🔴 **Senza rete non si ACCEDE, e va detto** (`login.err.offline`): accesso,
  registrazione e password dimenticata non partono nemmeno. ⚠️ **`offline` è
  l'ULTIMA spiegazione**: se il server ha risposto vince ciò che ha detto. La
  rete assente si riconosce dal **nome** dell'errore (`AuthRetryableFetchError`,
  `status 0`), mai dal testo del WebView. Mappa pura in `src/lib/auth-errors.ts`.
- ⚠️ **Il limite delle email non è il limite dei tentativi**: password sbagliata
  = **400**, `over_email_send_rate_limit` = **429**. Codici e messaggi separati
  (`emailratelimit`).
- 🔴 **`AuthGate` non aspetta la rete per far entrare**: chi ha il marcatore entra
  dopo la sola lettura del Keychain e `getSession()` si verifica dopo (senza rete
  erano 30 s a schermo vuoto). `userId()` usa `getSession()`, mai `getUser()`, che
  è un giro di rete sul tetto condiviso. ⚠️ **La chiave dal Keychain va attesa**,
  sennò il primo `load()` mostra «chiavi bloccate»; `resumePendingMigration()`
  guarda prima il flag ed è istantanea quando non resta niente da cifrare.
- 🔴 **Il rate limit auth è per progetto**, non per utente né per IP: un client
  che ritenta il rinnovo all'infinito blocca il login a tutti. Diagnosi:
  Supabase → Logs → Auth, `remote_addr` + `grant_type`.

---

## App nativa — trappole verificate sul campo

- 🔴 **Ogni indirizzo interno riceve la SUA pagina dell'export**
  (`StaticExportRouter.swift`). Il router di Capacitor dà la `index.html` della
  radice a ogni percorso senza estensione: quando iOS chiude il processo del
  WebView in background Capacitor ricarica l'indirizzo corrente, e Next idratava
  la dashboard sotto `/categories/`. Su Android lo stesso fa `html5mode` del
  server locale: `StaticExportClient.java` gira `/x/` su `/x/index.html`.
  🔴 **Nell'app niente service worker**: su Android
  (`https://localhost`) si registrava, e la sua cache serviva pagine sbagliate
  anche dopo un aggiornamento. Lo script in `layout.tsx` lo toglie.
  Si riproduce con `kill -9` del WebContent del simulatore (figlio del suo
  `launchd_sim`).
- 🔴 **Dall'SDK di iOS 27 il ciclo di vita a scene è obbligatorio**: senza, l'app
  compilata con Xcode 27 si chiude all'avvio (SIGTRAP, «UIScene life cycle is
  required»), anche al revisore. Adottato con **Capacitor 8.5.2**:
  `SceneDelegate.swift` crea la finestra con `MainViewController()` — non dallo
  storyboard: è lui che registra i plugin locali — più
  `UIApplicationSceneManifest` in `Info.plist` e `configurationForConnecting` in
  `AppDelegate`. Provati sul simulatore: link ad app aperta e chiusa,
  `appStateChange`, una sola web app caricata.
  ⚠️ **I link arrivano nello SceneDelegate**: `application(_:open:)` e
  `application(_:continue:)` non vengono più chiamati, e sono stati tolti.
  ⚠️ **Niente `npx cap migrate`**: tocca anche Gradle e Kotlin su Android e
  riscrive tutto `Info.plist`.
  ⚠️ **Dopo un aggiornamento di Capacitor: Product → Clean Build Folder.** La
  cache dei moduli di Xcode tiene il Capacitor vecchio e la build fallisce con
  «cannot find 'SceneDelegateProxy' in scope».
- 🔴 **Una modifica a un file Swift si COMPILA prima di consegnarla**, e non
  serve Xcode aperto né un dispositivo:
  `xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator
  -configuration Debug CODE_SIGNING_ALLOWED=NO build` — con `-scheme` (non
  `-target`, che non risolve i pacchetti SPM e fallisce su `IONFilesystemLib`).
  Compila anche l'estensione widget.
- 🔴 **Su iOS non esiste un'API pubblica per leggere i propri entitlement**
  (`SecTaskCopyValueForEntitlement` è solo macOS e non compila). Si cerca la
  stringa in `embedded.mobileprovision` nel bundle, letto come `isoLatin1` (con
  `utf8` torna nil: falso negativo). Non c'è sul simulatore né nelle build da App
  Store: lì si risponde «non so», mai «manca».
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
- 🔴 **Android: MAI forzare una versione di `kotlin-stdlib`.** Un `force
  '…:1.8.22'` nel `build.gradle` di root faceva **chiudere la app subito dopo
  l'accesso**: i plugin Capacitor sono compilati con **Kotlin 2.2**, e ogni
  `suspend` chiama `kotlin.coroutines.jvm.internal.SpillingKt`, che esiste solo
  da 2.2 — l'APK si costruisce senza avvisi e muore con `NoClassDefFoundError`
  alla prima coroutine. I duplicati li tolgono le due `exclude`; **la versione
  la sceglie Gradle**. Verifica: `./gradlew :app:dependencies --configuration
  debugRuntimeClasspath | grep kotlin-stdlib` converge sulla più alta, e la
  classe è **definita** nel dex (`dexdump -f | grep "Class descriptor.*SpillingKt"`:
  la sola stringa non basta, la contiene anche un riferimento).
- **Diagnosi di un'app che si chiude e basta**: `CrashCatcher.java` (quale
  eccezione, scritta con `commit()`) e `CrashReport.java` (perché è uscito il
  processo, `getHistoricalProcessExitReasons`, solo uscite `abnormal`) sono
  stati tolti prima della pubblicazione: si riprendono con `git show
  af9373f:android/app/src/main/java/app/budgetbase/CrashReport.java`. ⚠️ Mai
  una traccia lato JS: `localStorage` si scrive in differita e si perde.
- **`onRenderProcessGone` va gestito** (`RendererGuard.java`): chi non dichiara
  di averlo gestito si vede **terminare il processo dal sistema**, e Capacitor
  lascia il default, cioè "non gestito".
- **Android: non dichiarare `permission.CAMERA`**, di proposito. La scansione usa
  `<input type=file capture>` e `BridgeWebChromeClient` apre la fotocamera solo
  se il permesso **non** è dichiarato; dichiarandolo lo pretende a runtime e
  senza consenso la cattura fallisce.
- **iOS: con la fotocamera negata `<input capture>` si apre tutta nera**, senza
  messaggio. Scansiona legge prima il permesso (`VisionOcr.cameraAccess`,
  all'apertura e al tocco) e avvisa, con «Apri Impostazioni». Mai un `await` fra
  il tocco e `input.click()`: WebKit potrebbe non vederci più un gesto
  dell'utente, e il selettore non si aprirebbe a nessuno.
- **OCR**: iOS usa Apple Vision, Android ML Kit (bundled, offline), il web
  Tesseract. Il plugin JS si chiama `VisionOcr` su entrambe le piattaforme.
  La **risoluzione conta**: non ridimensionare la foto prima dell'OCR (a 1600px
  lo stesso scontrino legge un importo sbagliato). Se il motore raggruppa già le
  righe passa `lineGrouped`, altrimenti `reconstructText` ricostruisce le righe
  dai bounding box — senza, su layout a colonne il totale è sbagliato.
- iOS gira anche su Mac Apple Silicon come "iPhone/iPad app on Mac"
  (`SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = YES`). Un'app iOS dev-signed **non**
  si lancia col doppio clic: il Run passa solo da Xcode.
- ⚠️ **Prove senza simulatore** (quello di Claude non si aggancia, e il Duo
  satura il Mac): `out/` servito come lo vede l'app iOS — finto bridge, modalità
  locale, safe area al posto di `env()` — come in `scripts/store-screenshots.mjs`,
  aperto nel browser integrato (`dev-local` non parte dal disco esterno: getcwd
  negato). La tastiera si simula ridefinendo `height`/`offsetTop` di
  `visualViewport` e mandando un `resize`.
- 🔴 **Un entitlement vive in TRE posti**: il `.entitlements`, il profilo di
  provisioning e l'app firmata. Basta che manchi nell'ultimo perché tutto
  fallisca in silenzio coi file in ordine. `diagnose` in
  `SharedWebCredentialsPlugin.swift` cerca `webcredentials:<dominio>` dentro
  `embedded.mobileprovision` e dice cosa manca (la scheda che lo mostrava nelle
  impostazioni non c'è più); gli errori di `SecAddSharedWebCredential` portano
  il codice.

---

## Regole di scrittura del codice

0. **Un percorso che accetta solo POST non si raggiunge con un link**: in GET
   Next risponde 405 e Safari **scarica** la risposta vuota come un file
   («signout» nei Download, e si resta dentro). Serve un `<form method="post">`.
1. **Colori** — mai `color ?? "currentColor"`: in dark mode eredita il bianco e i
   pallini spariscono. Usa `pickColor(id, color ?? undefined)`.
2. **Sito pubblico** — è art-directed con colori espliciti: ogni classe va
   accompagnata dal suo `dark:`.
3. **Mai un `<form>` dentro un `<form>`**: HTML invalido, il submit interno
   collassa il dialog senza fare nulla — e da un dialog figlio (portale) il
   submit risale comunque, per React, al form di fuori. La creazione al volo
   usa `<div>` + onClick/Enter, o un form che ferma la propagazione.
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
11. **Un importo formattato è UNA parola sola** (separatori e spazio prima del
    simbolo non spezzano): in una colonna stretta **esce e si stampa sopra al
    vicino**. Accanto a un numero corto: `flex`, `shrink-0` sul corto e `min-w-0`
    sull'importo, mai `grid-cols-2` (metà card a un conteggio di 4 cifre),
    `break-words` come ultima rete. Emerge sull'**iPad a 1024pt**
    (`lg:grid-cols-3`, card da ~200px), mai sul Mac.
12. **Ogni targhetta con dentro un nome vuole `min-w-0 max-w-full` + `truncate`
    sul nome.** ⚠️ **Nel layout non c'è nessun `overflow-x` che faccia da
    rete**: un elemento più largo del suo contenitore fa **scorrere di lato la
    pagina intera**, che su un'app nativa non deve succedere. E i nomi si
    allungano da soli: «Principale · <persona>» in vista condivisa, «Padre ›
    Figlia» per una sotto-categoria.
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
| `supabase_group_labels_editable.sql` | nel dizionario anche le categorie che un co-membro può SCEGLIERE su un conto modificabile, non solo quelle già usate (erano 9 su 23: il modulo mostrava involucri), e niente categorie nascoste dalla condivisione, fornitori compresi. Con le due query di verifica |
| `supabase_group_edit_parity.sql` | parità col permesso di modifica: esclusioni per fornitore, fornitori selezionabili, aggiunta/modifica completa, creazione di categorie e fornitori nei dati altrui (nome vuoto + dizionario), ricorrenti altrui e le loro occorrenze |

⚠️ Applicare le `create function` **senza** test che sollevano eccezioni nella
stessa transazione, o il rollback si porta via anche la funzione.

---

## Variabili d'ambiente

`.env.local` (le stesse su Vercel; le server-only come Secret):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=   # la publishable `sb_publishable_…` (dal 24 settembre)
SUPABASE_SERVICE_ROLE_KEY=   # solo server — la secret `sb_secret_…`; elimina account
TWELVE_DATA_API_KEY=         # solo server — inutilizzata finché gli investimenti sono spenti
EODHD_API_KEY=               # solo server — idem
```

Senza le prime due l'app gira in modalità localStorage (solo sviluppo locale).
Senza la service role, `/api/account/delete` risponde 501.

**Mai** il prefisso `NEXT_PUBLIC_` sulle chiavi server: finirebbero nel bundle.

---

## Sicurezza

Modello di autorizzazione **verificato all'attacco** (JWT simulati via
`request.jwt.claims`, in rollback, solo conteggi): un estraneo autenticato
legge, modifica e cancella **0** righe altrui e non tocca le chiavi E2EE. RLS
ovunque, zero policy per `anon`, `SECURITY DEFINER` con `search_path=public` che
delegano ad `fv_can_edit_account`, nessuna chiave server nei bundle, codice
d'invito UUID, `/api/account/delete` con l'uid dal token, mai da un parametro.

**Regole nate da buchi veri, tutti chiusi:**

- 🔴 **Una `SECURITY DEFINER` scavalca le RLS per mestiere**: se prende un
  `p_<qualcosa>_id`, quel parametro deve stare nel `where` **anche per restringere
  le righe**, non solo per autorizzare chi chiama. `fv_group_members` restituiva
  i membri di tutti i gruppi perché controllava solo *chi chiede* (chiuso in
  `supabase_group_members_scope_fix.sql`, che in coda ha la caccia da rifare a
  ogni `fv_*` nuova o modificata: una funzione che nomina il proprio `p_group_id`
  una volta sola è sospetta).
- 🔴 **Dopo ogni `create function` con firma cambiata si ricontrollano i
  privilegi**: in Postgres una funzione ricreata nasce con `EXECUTE` a `PUBLIC`.
  `fv_group_add_transaction` era finita eseguibile da `anon` così
  (`supabase_rpc_execute_hardening.sql`, con la query di verifica).
- **Deriva di schema**: ogni funzione in produzione deve stare in un file
  versionato. Verifica: `select proname from pg_proc … where proname like 'fv\_%'`
  confrontato col repo.

Difese attive da conoscere:

- **Rate limiting** su `/api/market/*` (60 req/min per IP, `src/lib/rate-limit.ts`).
  ⚠️ Il conteggio è **per-istanza**: frena l'abuso sostenuto di un singolo client,
  **non** un attacco distribuito.
- **Password compromesse**: controllo HaveIBeenPwned in k-anonymity
  (`src/lib/pwned-password.ts`) nei tre punti dove si imposta una password.
  **Fail-open deliberato**. La protezione nativa di Supabase resta spenta: è
  coperta dall'app.
- Security header e CSP in `next.config.mjs`.

Da rifare periodicamente: `npm audit` (all'ultimo tentativo il registry
rispondeva malformato), le policy attive su Supabase, gli advisor (aperto:
`unaccent_safe` senza `search_path` — rischio basso, non è `SECURITY DEFINER`), i
log Vercel.

File chiave: `middleware.ts`, `api/account/delete`,
`lib/supabase/{admin,route}.ts`, `lib/rate-limit.ts`,
`supabase_multi_tenant.sql`, `next.config.mjs`.

---

## Debt noto

- **Nel simulatore iOS non si inietta una sessione dall'esterno** (il plist del
  container non basta): dietro al login si guarda dopo un accesso digitato.
- L'aria-label "Menu di navigazione" del `mobile-drawer` **non va tradotta** senza
  aggiornare in coppia il filtro in `tour-provider.tsx`, che la usa per
  distinguere il drawer dai dialog.
- `deleteAccount` nello store elimina un **conto**, non l'utente: da non
  confondere con `POST /api/account/delete`. I `~$*.sql` in radice sono lock di Excel.
- 🔴 **Si corregge su una prova, non su una deduzione**: un sintomo che combacia
  non è una causa, e un giro sbagliato costa una build all'utente.

---

## Tooling

- **Supabase MCP** — project ref `beuixaqvebnnpeeplymx` (nome "Budget",
  eu-central-1). Ogni DDL applicato con `apply_migration` va **replicato** nel
  file SQL versionato, sennò chi deploya da zero ottiene uno schema diverso.
- **Vercel** — progetto `budget`, team `hahacactus-projects`, funzioni a
  **Francoforte** (`vercel.json`, accanto a Supabase). La CLI funziona **solo in
  foreground**. Se un push non auto-deploya:
  `vercel link --yes --project budget --scope hahacactus-projects` poi
  `vercel --prod --yes`.

## Documenti

| File | Contenuto |
|---|---|
| `docs/app-store-listing.md` | testi, screenshot e risposte dei moduli App Store |
| `docs/app-store-checklist.md` | requisiti e stato tecnico iOS/Play |
| `docs/play-store-setup.md` | Google Play: account, firma, moduli, test chiuso |
| `docs/android-sul-tuo-telefono.md` | installare l'APK di debug su un proprio telefono, senza account Play |
| `docs/windows-store-setup.md` | app per Windows: account, identità, compilazione su GitHub, scheda Store |
| `docs/mac-setup.md` | app per Mac Intel dal sito: certificato, notarizzazione, segreti su GitHub |
| `docs/come-fare-una-build.md` | build iOS e TestFlight passo passo: Run vs Archive, numero di build, aggiornare i tester |
| `docs/registro-trattamenti.md` | registro art. 30 GDPR + registro delle violazioni |
| `docs/i18n.md` | traduzione: architettura, aggiungere una lingua |
| `docs/supabase-email-setup.md` | template email e configurazione Dashboard |
