---
name: ios
description: Lavorare sull'app iOS di BudgetBase (Capacitor, Swift, Xcode 27) — compilare i file Swift, installare sull'iPhone dell'utente, simulatore e rotazione, plugin locali, ciclo di vita a scene, entitlement, fotocamera, OCR, testo di sistema, iPhone Duo. Usala prima di toccare `ios/` o un plugin nativo, o per diagnosticare un problema che si vede solo sull'iPhone.
---

# iOS

## Compilare e installare

- 🔴 **Ogni modifica a un `.swift` si compila prima di consegnarla**, senza
  Xcode aperto né dispositivo (compila anche il widget):
  ```bash
  xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator \
    -configuration Debug CODE_SIGNING_ALLOWED=NO build
  ```
  Con `-scheme`, non `-target` (non risolve i pacchetti SPM: fallisce su
  `IONFilesystemLib`).
- Il bundle web entra solo con `npm run build:native` → `npx cap sync ios`.
- Sull'iPhone dell'utente senza Xcode (collegato e abbinato):
  `xcrun devicectl list devices` → `xcodebuild … -configuration Debug
  -destination 'id=<UDID>' -allowProvisioningUpdates build` →
  `xcrun devicectl device install app --device <UDID> <DerivedData>/Build/Products/Debug-iphoneos/App.app`
  → `xcrun devicectl device process launch --device <UDID> app.iVault`.
- Xcode beta in `SamsungT9/Applicazioni/Xcode-beta.app`, si usa con
  `DEVELOPER_DIR=…/Contents/Developer`. L'archivio per lo store vuole **Xcode
  27.1 definitivo** (una beta non va sull'App Store; col 27.0 il Duo gira in
  compatibilità).
- Dopo un aggiornamento di Capacitor: **Product → Clean Build Folder** (la cache
  dei moduli tiene il vecchio: «cannot find 'SceneDelegateProxy' in scope»).
- ⚠️ **Mai `npx cap migrate`**: tocca Gradle e Kotlin e riscrive `Info.plist`.
  Xcode 27 riscrive comunque `Info.plist` togliendo i commenti XML.
- `ios/App/App.xcodeproj/xcshareddata/` non tracciato: lasciarlo fuori dai commit.

## Simulatore

- Xcode 27 non ha Simulator.app. **Ruotare**: `xcrun lldb -p <pid>`, poi
  `expr -l objc -- (void)[[[[[UIApplication sharedApplication] connectedScenes] allObjects] firstObject] requestGeometryUpdateWithPreferences:(id)[[NSClassFromString(@"UIWindowSceneGeometryPreferencesIOS") alloc] initWithInterfaceOrientations:(NSUInteger)24] errorHandler:nil]`,
  `detach`. Screenshot in orizzontale, tocchi in coordinate verticali.
- Non si inietta una sessione dall'esterno (il plist non basta): si accede a mano.
- Simulatore del Duo: pesantissimo, da riga di comando non si semi-piega.
  🔴 `screenConfig --display=N power` spegne gli schermi (tornano con
  `shutdown` + `boot`); uccidere `launchd_sim` lascia ~115 orfani:
  `pkill -9 -f 'iOS 27.1.simruntime/Contents/Resources/RuntimeRoot'`.
- Un processo WebView chiuso da iOS si riproduce con `kill -9` del WebContent
  del simulatore (figlio del suo `launchd_sim`).

## Trappole verificate

- 🔴 **Nel widget la lingua del telefono è `Locale.preferredLanguages`, mai
  `Locale.current`**: l'estensione è dichiarata solo in inglese e iOS le dà
  `en_IT` anche su un iPhone in italiano (galleria dei widget in inglese, 6
  ottobre). Helper `DeviceLanguage` in `WidgetSnapshotModel.swift`; con la
  fotografia si usa `snapshot.locale`, la lingua dell'app.

- 🔴 **Ciclo di vita a scene obbligatorio dall'SDK 27** (senza: SIGTRAP
  all'avvio). `SceneDelegate.swift` crea la finestra con `MainViewController()`
  (è lui che registra i plugin locali). I link arrivano nello SceneDelegate:
  `application(_:open:)` non viene più chiamato.
- **Plugin locali**: si registrano a mano in `MainViewController.capacitorDidLoad()`
  con `bridge?.registerPluginInstance(…)` (`registerPluginType` è un no-op).
- 🔴 **Ogni indirizzo interno riceve la SUA pagina** (`StaticExportRouter.swift`):
  il router di Capacitor darebbe la radice e Next idraterebbe la dashboard sotto
  `/categories/` dopo un ricaricamento del WebView. Niente service worker nell'app.
- 🔴 **Un entitlement vive in tre posti**: `.entitlements`, profilo di
  provisioning, app firmata. Non c'è API pubblica per leggerli su iOS: si cerca la
  stringa in `embedded.mobileprovision` letto come `isoLatin1`; sul simulatore e
  nelle build da store il file non c'è → rispondere «non so», mai «manca».
- `CFError` non è bridged a `NSError`: `CFErrorGetCode` / `CFErrorGetDomain`.
- **Fotocamera negata**: `<input capture>` si apre tutta nera. Scansiona legge
  prima il permesso (`VisionOcr.cameraAccess`) e mostra «Apri Impostazioni». Mai
  un `await` fra il tocco e `input.click()` (WebKit perde il gesto).
- **OCR**: Apple Vision; non ridimensionare la foto (a 1600 px legge importi
  sbagliati); `lineGrouped` se il motore raggruppa già le righe.
- **La query string di `location.assign` si perde nel WebView**: le scelte che
  sopravvivono a un reload vanno in `localStorage` monouso.
- 🔴 **Tastiera**: `takeOverKeyboard` toglie a WebKit gli avvisi Will/Did
  della tastiera (non DidShow/DidHide) e, con una sottoclasse al volo della
  `WKContentView`, `_zoomToRevealFocusedElement`. Quest'ultimo, appena un
  campo prendeva il fuoco, spostava la vista anche oltre la pagina e le
  finestre fisse restavano indietro di un istante: il «lampo». Trovato con
  lldb, breakpoint regex su `RevealFocusedElement|zoomToFocusRect`. Al
  processo WebContent non ci si aggancia. Il resto lo fa la skill
  `interfaccia`. Mai `@capacitor/keyboard` col resize nativo.
- **Mac**: l'app iOS gira sui Mac Apple Silicon («Designed for iPad»); una build
  dev-signed non si lancia col doppio clic.
- **Associated Domains** (password nel Portachiavi, link delle email) vogliono il
  team a pagamento; `diagnose` in `SharedWebCredentialsPlugin.swift`.

## Testo di sistema (Dynamic Type)

`MainViewController.publishTextScale()` calcola la scala
(`UIFontMetrics(.body)`, 0,88–1,35) e la consegna con uno user script PRIMA
degli script della pagina, e a caldo su `UIContentSizeCategory.didChangeNotification`.
`src/lib/text-scale.ts` la mette nel meta viewport. 🔴 **Non `WKWebView.pageZoom`**:
ingrandisce senza ridisporre.

## iPhone Duo

Pieghevole; supportato solo da un archivio con SDK 27.1. Catena:
`VerticalBarPlugin.swift` (legge `verticalBarEdge` per nome) → `NavSideSync` →
`data-nav="right"` → variante Tailwind `nav-r:`; `FoldPlugin.swift` (cerniera e
piega, solo con `#if canImport(UIKit.UIHingeInteraction)`) → `FoldSync` →
`data-fold="split"` + `--fold-end`. All'avvio parte con le barre orizzontali e
passa alla verticale 0,1–0,7 s dopo: i `*Sync` ascoltano prima e domandano dopo.
Le finestre si centrano fra le safe area laterali, mai presumere sinistra =
destra. ⚠️ `FoldPlugin` divide la piega per `scrollView.zoomScale`: col testo
grande sul Duo semi-piegato non è provato.
