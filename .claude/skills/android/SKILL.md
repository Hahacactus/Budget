---
name: android
description: Lavorare sull'app Android di BudgetBase (Capacitor 8, Gradle, JDK 21) — costruire l'APK, trappole di Gradle e Kotlin, plugin locali, fotocamera, crash all'avvio, testo di sistema, notifiche. Usala prima di toccare `android/` o per diagnosticare un problema che si vede solo su Android.
---

# Android

## Costruire e provare

- `npm run apk` copre tutto (bundle, sync, Gradle) e lascia `.apk` + `.apk.zip`
  sul Desktop, senza account Play né chiave. Passi per l'utente:
  `docs/android-sul-tuo-telefono.md`.
- Telefono vero dell'utente: Galaxy A56. Emulatore: `bbtest`.
- La **chiave di release** la crea l'utente: password e `.jks` non passano mai
  da Claude. Pubblicazione: `docs/play-store-setup.md`.

## Trappole verificate

- **JDK 21, non 17** (i plugin Capacitor 8 lo pretendono). Centinaia di
  «Duplicate class» = `kotlin-stdlib-jdk7/-jdk8` dalle dipendenze di test:
  l'esclusione va in `allprojects` del `build.gradle` di **root**. Un cambio di
  `sdk.dir` senza effetto = daemon Gradle con cache: `./gradlew --stop`.
- 🔴 **MAI forzare una versione di `kotlin-stdlib`**: un `force '…:1.8.22'` faceva
  chiudere l'app subito dopo l'accesso (`NoClassDefFoundError` su `SpillingKt`,
  che esiste solo da Kotlin 2.2). La versione la sceglie Gradle. Verifica:
  `./gradlew :app:dependencies --configuration debugRuntimeClasspath | grep kotlin-stdlib`,
  e la classe **definita** nel dex (`dexdump -f | grep "Class descriptor.*SpillingKt"`).
- **R8 acceso in release** (Play lo chiede): le classi di `app.budgetbase` e i
  metodi `@JavascriptInterface` sono tenuti in `proguard-rules.pro`; i plugin
  npm li protegge la regola di Capacitor. Dopo un plugin nuovo: build di
  release sull'emulatore, mai solo debug (il debug non offusca).
- **Plugin locali**: si registrano in `MainActivity.onCreate` **prima** di `super`.
- **Ogni indirizzo interno riceve la sua pagina**: `StaticExportClient.java` gira
  `/x/` su `/x/index.html` (html5mode darebbe la radice). Niente service worker:
  su `https://localhost` si registrava e serviva pagine vecchie.
- **`onRenderProcessGone` va gestito** (`RendererGuard.java`), sennò il sistema
  termina il processo.
- **Non dichiarare `permission.CAMERA`**: la scansione usa `<input capture>`, e
  dichiarandolo `BridgeWebChromeClient` pretende il permesso a runtime.
- **Testo di sistema**: `TextScalePlugin` mette `textZoom(100)` e
  `setUseWideViewPort(true)` ed espone `BBTextScale` nel suo `load()`.
  🔴 Senza `width` nel meta viewport Android impagina a 980 px: `text-scale.ts`
  la calcola da `outerWidth` e la ricalcola ruotando.
- **Notifiche**: `allowWhileIdle: true` su ogni programmazione, sennò escono
  tutte insieme alla riapertura.
- **App che si chiude e basta**: `CrashCatcher.java` e `CrashReport.java`
  (`getHistoricalProcessExitReasons`) sono stati tolti prima della
  pubblicazione; si riprendono con
  `git show af9373f:android/app/src/main/java/app/budgetbase/CrashReport.java`
  (e `CrashCatcher.java`). Mai una traccia lato JS: `localStorage` si perde.
- OCR: ML Kit incluso (offline); il plugin JS si chiama `VisionOcr` anche qui.
  🔴 Parte solo col consenso: `MlKitInitProvider` è tolto dal manifest
  (`tools:node="remove"`) e `MlKit.initialize` sta nel plugin, che il JS chiama
  solo dopo il sì (`mlkitChoice()`); senza, Tesseract.
- Da provare su telefono vero: fotocamera dal vivo, biometrico, share sheet,
  tastiera nelle finestre, margini di `SystemBars`.
