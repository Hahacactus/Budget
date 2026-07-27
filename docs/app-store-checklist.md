# Pubblicare iVault su App Store & Google Play — checklist

> 📄 **I testi pronti da incollare** (descrizione IT/EN, keywords, note per la
> review con account demo, privacy labels, screenshot) sono in
> **`docs/app-store-listing.md`**.

> iVault è una **PWA** (Next.js). Per finire negli store va **impacchettata** in
> un contenitore nativo. Questo file elenca i requisiti 2026 e — soprattutto —
> **le cose che fanno rifiutare l'app** ("piccole cose" che rimandano indietro),
> con i gap specifici di iVault. Fonti in fondo.

---

## ⭐ App iOS NATIVA (Capacitor) — GIÀ COSTRUITA (branch `feature/native-offline`)

> Aggiornamento 2026-07-04: l'app iOS non è più un WebView nudo. È una **vera app
> Capacitor offline-first** (front-end impacchettato nel telefono, dati on-device,
> sync col cloud). Questo **elimina in gran parte il rischio 4.2** (non è "un sito
> impacchettato") e aggiunge funzioni native concrete. Dettagli in CLAUDE.md
> (stato in cima + §11/§12/§15).

**Già fatto (nel repo):**
- [x] **Capacitor iOS** in `ios/` (Cap 8, SPM), bundle id `app.iVault`, team
      `D47HTX9XTP`, AppIcon dal logo, `NSFaceIDUsageDescription` in `Info.plist`.
- [x] **Build**: `npm run build:native` → `out/` → `npx cap sync ios` → build Xcode.
- [x] **Offline reale**: bundle locale + `SyncRepository` (local-first + coda +
      pull/merge). SQL `supabase_sync.sql` (v6) applicata.
- [x] **Funzioni native**: **Face ID app-lock**, **export Excel via Share sheet**.
- [x] **Eliminazione account** in-app (anche nel nativo, via bearer token).

**Da fare TU (richiede l'Apple Developer Program 99 $/anno):**
- [ ] Iscrizione **Apple Developer** + in Xcode: *Signing & Capabilities* →
      seleziona il Team (già `D47HTX9XTP`) → *Automatically manage signing*.
- [x] **Provato su iPhone reale** (iPhone 12) + **Mac mini M2** via Xcode
      (2026-07-22) — non solo simulatore.
- [x] **Privacy Manifest** `PrivacyInfo.xcprivacy` **FATTO** (2026-07-22):
      `ios/App/App/PrivacyInfo.xcprivacy`, agganciato al target App (pbxproj) e
      **verificato nel bundle** con build simulatore. Dichiara: `NSPrivacyTracking
      = false`, nessun tracking domain, dati raccolti (email/finanziari/foto
      scontrino, tutti *App Functionality*, mai tracking), required-reason API
      **UserDefaults `CA92.1`** (plugin Preferences) + **FileTimestamp `C617.1`**
      (plugin Filesystem). ⚠️ Se all'upload il validatore segnala altre API,
      aggiungere la voce col codice indicato (probabili: DiskSpace `E174.1`,
      SystemBootTime `35F9.1`).
- [ ] **Screenshot** per i device richiesti + **launch screen** (già presente).
- [ ] **Archive** (Product → Archive) → **TestFlight** → App Store Connect:
      App Privacy labels (email, dati finanziari on-device, nessun tracker),
      descrizione IT/EN, categoria Finanza.
- [ ] Nota per la review: elencare le funzioni native (offline on-device, Face ID,
      condivisione file) per prevenire il 4.2.

> **Comandi rapidi** (dev):
> ```
> npm run build:native && npx cap sync ios && open ios/App/App.xcodeproj
> ```
> Poi in Xcode: scegli un simulatore o il tuo iPhone e premi ▶︎.

---

## ⭐ App ANDROID (Capacitor) — GIÀ COSTRUITA (2026-07-26)

> Il progetto vive in **`android/`** (committato), generato da `npx cap add
> android` sullo stesso bundle `out/`. **Niente TWA/Bubblewrap**: è la stessa
> app nativa di iOS, con offline reale e plugin nativi — la §3 qui sotto resta
> solo come riferimento storico sull'alternativa PWA.

**Già fatto (nel repo):**
- [x] Piattaforma Android + `applicationId` **`app.budgetbase`** (compare nell'URL della
      scheda Play, quindi deve dire il nome del prodotto), nome visibile "BudgetBase".
- [x] **OCR nativo ML Kit** con parità di lettura verificata su emulatore (vedi sotto).
- [x] **Tutti e 5 i plugin funzionano su Android**, incluso il biometrico
      (`@capgo/capacitor-native-biometric`) → il blocco app c'è anche qui.
- [x] **Icone** adattive (foreground dal logo + sfondo **nero**) e legacy/round
      alle 5 densità, **splash** rigenerati (11 file) dal logo BudgetBase.
- [x] **`colors.xml` creato**: Capacitor genera `styles.xml` che referenzia
      `@color/colorPrimary` **senza creare il file** → senza, la build fallisce.
- [x] **Hardening manifest**: `allowBackup=false` + `dataExtractionRules` che
      escludono tutto (il backup Google avrebbe portato fuori dal dispositivo il
      token di sessione nelle SharedPreferences e i movimenti locali) e
      `usesCleartextTraffic=false`.
- [x] **Nessun permesso fotocamera dichiarato, di proposito**: la scansione usa
      `<input type="file" capture>`; Capacitor (`BridgeWebChromeClient`) apre la
      fotocamera direttamente SE il permesso non è dichiarato, mentre se lo
      dichiari lo pretende a runtime e senza consenso la cattura fallisce.
      Dichiararlo peggiorerebbe l'esperienza e la scheda Play.
- [x] Script: `npm run sync:android` (build + sync), `sync:ios`, `sync:native`.

**Degrado dei 3 plugin iOS-only (verificato nel codice):**
| Plugin | Su Android |
|---|---|
| `VisionOcr` (Apple Vision) | **sostituito da ML Kit** (`MlKitOcrPlugin.java`, stesso nome JS) → parità verificata, vedi sotto |
| `FileExporter` (pannello Salva) | fallback allo **share sheet** (che su Android include "Salva su Drive/File" — è l'idioma corretto) |
| `SharedWebCredentials` | no-op silenzioso |

### Scansione scontrini su Android: come si è arrivati alla parità

**Misurato**, non supposto (2026-07-26, sullo scontrino McDonald's reale
`Scontrini/scontrino Mc donalds.HEIC`, 4032×3024):

| Motore | Esito sul totale | Data |
|---|---|---|
| **Apple Vision** (iOS) | **9,30 ✓** | corretta |
| **Tesseract** (web/Android) | **niente** — l'importo accanto a "IN Totale EURO" è perduto | 2010 ✗ |

Tesseract su una foto reale produce righe come `"ji « i 1 RO SAD"`: non è una
questione di bounding box, è che la **qualità di riconoscimento** è molto
inferiore. Su un'immagine pulita e frontale invece funziona (testato: 9,30 da
entrambi i percorsi).

**Fatto intanto** (utile a web e Android, verificato): le parole di Tesseract
ora vengono normalizzate nello stesso spazio dei box di Apple Vision
(`tesseractWords` in `src/lib/ocr/index.ts`), così l'estrazione del totale
"dalla riga fisica" vale anche fuori da iOS. Quando l'OCR legge male torna
`null` e si ricade sul parsing testuale → nessuna regressione.

**Plugin ML Kit SCRITTO** (2026-07-26) →
`android/app/src/main/java/app/budgetbase/MlKitOcrPlugin.java`:
- ML Kit Text Recognition v2, variante **bundled** (`com.google.mlkit:text-recognition:16.0.1`):
  modello nell'APK, ~4 MB in più, **funziona offline dal primo avvio** (la
  variante Play Services scarica il modello al primo uso e vuole rete: inadatta).
- Si registra col **nome JS `VisionOcr`**, identico al plugin iOS, con lo stesso
  contratto `recognize({image}) -> {text, lines:[{t,x,y,w,h}]}` → **zero
  modifiche al JavaScript**: `native-ocr.ts` non distingue le piattaforme.
- Coordinate normalizzate come su iOS (x=centro, y=bordo superiore dall'alto).
  ML Kit dà Rect in pixel con origine in alto a sinistra, quindi basta dividere
  (Vision ha l'origine in basso e lato Swift serve `1 - maxY`).
- Box a livello di **elemento (parola)**: la granularità fine è voluta, è quella
  che permette a `extractTotalFromWords` di agganciare l'importo alla riga della
  parola "TOTALE" nei layout a colonne.
- **Orientamento EXIF gestito**: `BitmapFactory` lo ignora e una foto verticale
  arriverebbe coricata; si legge con `android.media.ExifInterface(InputStream)`
  (esiste da API 24 = il nostro minSdk, nessuna dipendenza in più) e si passa la
  rotazione a `InputImage.fromBitmap`. Con 90°/270° i lati si scambiano e la
  normalizzazione usa le dimensioni corrette.
- Registrato in `MainActivity.onCreate` **prima** di `super.onCreate` (i plugin
  locali non sono auto-scoperti — stesso vincolo di `capacitorDidLoad()` su iOS).

### ✅ PARITÀ VERIFICATA SU EMULATORE (26/07/2026)

Compilato ed eseguito per davvero: **API 36 arm64**, APK 51 MB (le librerie OCR
native pesano, ma l'AAB su Play viene splittato per architettura → l'utente
scarica ~15-20 MB). Test strumentato `MlKitOcrInstrumentedTest` sullo scontrino
McDonald's **a risoluzione piena**, con i box dati in pasto al VERO estrattore
TypeScript:

| Campo | Android (ML Kit) | Atteso (= iOS) |
|---|---|---|
| Importo | **9,30** | 9,30 ✅ |
| Data | **2026-07-19** | 2026-07-19 ✅ |
| P.IVA | **03444370120** | 03444370120 ✅ |
| Esercente | **"McDonald's Lipomo"** | riconosciuto ✅ |

**Due cose scoperte proprio grazie a questo test:**

1. **Non ricostruire le righe quando il motore le dà già** — `native-ocr.ts`
   rifaceva il raggruppamento dai box (necessario per Apple Vision, che
   restituisce frammenti). Su ML Kit, che segmenta bene da sé, peggiorava: il
   fornitore passava da "McDonald's Lipomo" a un accozzaglia di frammenti di
   colonne diverse. Risolto col flag `lineGrouped` restituito dal plugin.
2. **La risoluzione conta**: la stessa immagine ridotta a 1600px fa leggere
   **30,60** invece di 9,30. Per questo la fixture del test resta a 4032×3024
   (JPEG q88) e l'app **non** ridimensiona prima dell'OCR.

**Conflitto Kotlin risolto**: le dipendenze di test tiravano
`kotlin-stdlib-jdk7/-jdk8:1.6.21` insieme a `kotlin-stdlib:1.8.22` → centinaia
di "Duplicate class". Esclusione in `allprojects` del `build.gradle` di root
(nel solo `:app` non basta: i duplicati entrano dai moduli dei plugin).

**Come rieseguire la verifica** (serve un emulatore avviato):
```
cd android && ./gradlew assembleDebug assembleDebugAndroidTest
adb install -r -t app/build/outputs/apk/debug/app-debug.apk
adb install -r -t app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell am instrument -w -e class app.budgetbase.MlKitOcrInstrumentedTest \
  app.budgetbase.test/androidx.test.runner.AndroidJUnitRunner
```
Il test contiene i **gate di qualità** (importo, data, P.IVA, esercente): se una
versione futura di ML Kit peggiora, fallisce da solo. Con
`adb exec-out run-as app.budgetbase cat files/ocr-words.json` si estrae il dump
dei box per analisi più fini.

**Ambiente** (dal 27/07, con Android Studio installato): SDK unico in
`~/Library/Android/sdk`, JDK quello incluso nell'IDE
(`/Applications/Android Studio.app/Contents/jbr/Contents/Home`, JBR **21**).
⚠️ Serve **JDK 21**: i plugin Capacitor 8 lo pretendono, con la 17 la build si
ferma su `capacitor-filesystem`. Da riga di comando:
`JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew …`.

⚠️ **Se cambi `sdk.dir` in `android/local.properties`, ferma prima i daemon**
(`./gradlew --stop`): un daemon avviato col percorso vecchio tiene in cache il
bootclasspath e la compilazione fallisce con `package android.content does not
exist` — errore fuorviante, l'SDK è a posto.

**Da provare ancora sul dispositivo reale** (l'emulatore non ha fotocamera
vera): scansione dal vivo, sblocco biometrico, salvataggio Excel via share sheet.
Nella schermata di scansione il badge del motore deve dire **Vision** (il plugin
si chiama così anche su Android); se dice *Tesseract*, non si è registrato.

**Da fare TU (Google Play):**
- [ ] Account **Google Play Developer** — **25 $ una tantum** (non è gratuito;
      ma è un pagamento unico, contro i 99 $/**anno** di Apple).
- [x] **Android Studio installato** (2026.1.2, 27/07) e build **verificata
      verde** col suo JDK. Il primo avvio dell'IDE aveva scaricato un SECONDO
      SDK: i due sono stati **consolidati** in `~/Library/Android/sdk` (unico
      completo di platform 36, emulatore e system image arm64) e
      `android/local.properties` punta lì. Il resto della cassetta brew
      (`android-commandlinetools`, ~1,7 GB) è ora inutilizzato:
      `brew uninstall --cask android-commandlinetools` per recuperarlo.
- [ ] Aprire `android/` in Android Studio → Run per la prima verifica su
      **telefono vero** (l'emulatore `bbtest` è già configurato e funzionante).
- [ ] **Keystore di firma** (Play App Signing) — da custodire: se si perde, non
      si può più aggiornare l'app. NON committarlo (`.gitignore` già lo esclude).
- [ ] Build → **Generate Signed Bundle** (`.aab`).
- [ ] **Data safety form** (dichiara: email, dati finanziari, foto scontrini; no
      tracciamento, no pubblicità) + URL cancellazione account
      (`/delete-account`, già online) + **Content rating** (IARC).
- [ ] Asset scheda: icona 512, **feature graphic 1024×500**, ≥2 screenshot.
- [x] **`applicationId`** già impostato a **`app.budgetbase`** (compare
      nell'URL della scheda Play, quindi dice il nome del prodotto).
      ⚠️ Dopo la prima pubblicazione è **immutabile per sempre**.

---

---

## 0. La verità in due righe

| Store | Fattibilità PWA | Nota |
|---|---|---|
| **Google Play** | ✅ Fattibile ora | Via **TWA** (Bubblewrap/PWABuilder). Requisiti tecnici, ma nessun blocco di principio. |
| **Apple App Store** | ⚠️ Difficile | **Guideline 4.2**: Apple **rifiuta le "web view" nude**. Un semplice wrapper della PWA viene respinto. Serve **funzionalità nativa vera** in più, o si accettano cicli di rifiuto. |

**Raccomandazione**: parti da **Google Play** (vittoria rapida). Per Apple, pianifica
di aggiungere valore nativo reale (notifiche push native, condivisione nativa,
widget, integrazione fotocamera nativa per l'OCR) e usa **Capacitor** invece di un
WebView nudo — vedi §4.

---

## 1. 🚩 Gap BLOCCANTI di iVault (da sistemare PRIMA di sottomettere)

### 1.1 Eliminazione account in-app — ✅ IMPLEMENTATA (2026-07-02) · resta da attivare la chiave

> **STATO**: fatta — `POST /api/account/delete` + Impostazioni → "Zona pericolosa"
> (conferma type-to-confirm) + pagina pubblica bilingue `/delete-account` (URL
> cancellazione per Google). **Per attivarla: imposta `SUPABASE_SERVICE_ROLE_KEY`
> come env SERVER** (.env.local + Vercel); senza, la route risponde 501. Vedi
> CLAUDE.md §13. Il resto di questa sezione resta come riferimento tecnico.

- **Apple 5.1.1(v)** e **Google Play** impongono: se l'app permette la **creazione
  account** (iVault ha signup pubblico), deve permettere di **eliminare l'account +
  i dati** dall'interno dell'app. Disattivare non basta. È **la causa di rifiuto
  più comune** per app con login.
- Oggi iVault ha solo `deleteAccount` = elimina un **conto** (budget), NON l'utente.
- **Cosa fare** (codice):
  - [ ] Pulsante **"Elimina account"** in `/settings` (con doppia conferma + digita
        una parola per confermare).
  - [ ] Server-side: **Supabase Edge Function** o Route Handler Next che usa la
        **service_role key** (mai lato client) per `auth.admin.deleteUser(uid)`.
        I dati utente si cancellano **a cascata**: tutte le tabelle hanno
        `user_id … references auth.users(id) ON DELETE CASCADE` (vedi
        `supabase_multi_tenant.sql`) → basta cancellare l'utente auth.
  - [ ] Dopo la cancellazione: logout + redirect a `/scarica` con conferma.
- **Google in più**: serve anche un **URL web pubblico** dove richiedere la
  cancellazione (per il form Data safety). → pagina `/elimina-account` /
  `/delete-account` con istruzioni (o form).

### 1.2 Privacy policy in inglese raggiungibile via URL
- [ ] Entrambi gli store richiedono un **URL pubblico** alla privacy policy. Deve
      esistere in **inglese** (baseline). → risolto dalla traduzione del sito
      pubblico (Parte "traduci il sito"). URL tipo `https://<dominio>/privacy`.

### 1.3 Manifest per lo store — ✅ FATTO (2026-07-02, commit `08d32b0`)
File `public/manifest.webmanifest`:
- [x] **Icona `maskable`** 192 + 512 generate con safe-zone ~80%
      (`icon-maskable-*.png`) e aggiunte con `"purpose": "maskable"`.
- [x] Campo **`id`** (`/login`) aggiunto.
- [ ] (Consigliato) **`screenshots`** (mobile + wide): migliorano la scheda di
      installazione e la generazione con PWABuilder.
- ✅ Presenti e ok: `name`, `short_name`, `start_url`, `scope`, `display:standalone`,
  `theme_color`, `background_color`, icone 192/512, `apple-touch-icon` 180.

### 1.4 Digital Asset Links (solo Google Play / TWA)
- [ ] Host di `/.well-known/assetlinks.json` sul dominio, con l'impronta
      **SHA-256** del certificato di firma dell'app. Senza, la TWA mostra la
      barra URL del browser (e non è "trusted"). Bubblewrap lo genera.

---

## 2. Prerequisiti condivisi (entrambi gli store)

- [ ] **HTTPS** su tutto (già: Vercel). 
- [ ] **Dominio proprio** consigliato (es. `ivault.app`) invece di
      `budget-sooty-theta.vercel.app`: più credibile in review e stabile per gli
      asset links. (Verifica: `next.config.mjs` CSP/headers, `start_url`, manifest.)
- [ ] **Icone complete**: 192, 512, 512 **maskable**, apple-touch 180. (Adattivo
      light/dark del sito ok, ma le icone store devono essere PNG opachi.)
- [ ] **Lighthouse PWA ≥ 80** (Bubblewrap lo verifica in build).
- [ ] **Privacy policy** (URL pubblico, EN) + **cosa raccogli** dichiarato:
      email (auth), dati finanziari inseriti dall'utente, eventuali immagini
      scontrino salvate. **Niente** ad-SDK, analytics di terze parti, tracker
      (vantaggio: dichiarazioni privacy semplici e pulite).
- [ ] **Fotocamera**: la scansione scontrini usa `getUserMedia`. Serve la
      stringa d'uso fotocamera nel wrapper (Apple `NSCameraUsageDescription`;
      Android via permesso runtime). L'OCR è **on-device** (Tesseract) → dichiara
      "immagini elaborate sul dispositivo".
- [ ] **Account deletion** (vedi §1.1) — sia in-app sia (Google) URL web.

---

## 3. Track Google Play (consigliato per primo)

- [ ] Account **Google Play Developer** — **25 $ una tantum**.
- [ ] Impacchetta con **Bubblewrap** (`@bubblewrap/cli`) o **PWABuilder**
      (GUI, usa Bubblewrap sotto). Output: **`.aab`** (Android App Bundle) firmato.
- [ ] **assetlinks.json** (§1.4) con la SHA-256 della chiave di upload/firma.
- [ ] **Target API level**: Google aggiorna la soglia ogni anno con scadenza
      **31 agosto**. Bubblewrap usa già una target recente; verifica prima di
      sottomettere.
- [ ] **Data safety form** (obbligatorio) + **domande "Data deletion"**:
      dichiara che c'è cancellazione account in-app + l'URL web di richiesta.
- [ ] **Content rating** (questionario IARC).
- [ ] **Asset scheda**: icona 512, **feature graphic 1024×500**, ≥2 screenshot
      telefono, descrizione breve/estesa, privacy URL.
- [ ] Test **interno** → chiuso → produzione.

## 4. Track Apple App Store (più impegnativo)

- [ ] Account **Apple Developer** — **99 $/anno**.
- [ ] **Non** usare un WebView nudo (rifiuto 4.2). Usa **Capacitor** (wrappa la web
      app e permette di aggiungere plugin nativi) o servizi tipo Median/GoNative,
      e **aggiungi funzionalità native vere**, es.:
  - Notifiche push **native** (APNs) per promemoria movimenti pianificati.
  - **Share extension** / condivisione nativa, **Widget** (saldo/mese), 
    **Shortcuts**, integrazione **fotocamera** nativa per l'OCR.
  - Uso offline reale (già PWA) presentato come feature nativa.
- [ ] **Info.plist**: `NSCameraUsageDescription` (scansione scontrini) e ogni altra
      stringa d'uso.
- [ ] **Privacy Manifest** `PrivacyInfo.xcprivacy` (obbligatorio) + **App Privacy
      "nutrition labels"** in App Store Connect (che dati, uso, tracking = no).
- [ ] **Eliminazione account** in-app (§1.1) — Apple la controlla esplicitamente.
- [ ] **Sign in with Apple**: **NON necessario** per iVault (solo email/password,
      nessun login social di terze parti). Se un giorno aggiungi Google/Facebook
      login, allora diventa obbligatorio anche "Sign in with Apple".
- [ ] Icone (tutte le taglie), **launch screen**, screenshot per ogni device richiesto.
- [ ] Metti in conto **1–3 cicli** di rifiuto/risposta: prepara nella nota per la
      review una spiegazione del valore nativo aggiunto.

---

## 5. Piano d'azione consigliato (ordine)

1. **Nel repo, ora** (utili a entrambi e indipendenti dal packaging):
   - [ ] Eliminazione account in-app + Edge Function service-role (§1.1).
   - [ ] Pagina pubblica `/delete-account` (EN/IT) per l'URL Google.
   - [ ] Manifest: icona maskable + `id` (§1.3).
   - [ ] Privacy policy EN raggiungibile (dalla traduzione del sito).
2. **Google Play**: dominio → Bubblewrap → assetlinks → Data safety → sottometti.
3. **Apple**: Capacitor + 1–2 feature native → privacy manifest → sottometti.

---

## Fonti (ricerca web, 2026)
- Apple: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) ·
  [Offering account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/) ·
  [4.2 webview wrapper rejection (MobiLoud)](https://www.mobiloud.com/blog/app-store-review-guidelines-webview-wrapper) ·
  [PWA→store 2026 (MobiLoud)](https://www.mobiloud.com/blog/publishing-pwa-app-store)
- Google: [Data safety section](https://support.google.com/googleplay/android-developer/answer/10787469) ·
  [Account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111) ·
  [PWA in Play (codelab)](https://developers.google.com/codelabs/pwa-in-play) ·
  [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap)
