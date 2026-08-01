# Pubblicazione sugli store

## iOS — App Store

**Build inviata il 28 luglio 2026, RIFIUTATA il 31 luglio — Guideline 5.6
(Developer Code of Conduct), scheda in stato "Review Suspended".**

La lettera non cita una schermata né un difetto specifico e dichiara la app non
ricandidabile: le nuove build **non vengono guardate** e vengono respinte da un
messaggio automatico. Insistere è espressamente indicato come motivo di
rimozione dal Developer Program. Unica strada aperta: **appello all'App Review
Board** (inviato il 1 agosto 2026), risposta via email all'indirizzo dell'Apple
Account. Si rimanda **solo** dopo che Apple riabilita la scheda.

Alla riapertura, prima di ricandidare: `npm run build:native` → `npx cap sync
ios` → archivio nuovo con **build number incrementato**. La build ferma su App
Store Connect è precedente ai fix di fine luglio (schermata di accesso, tempesta
di refresh dei token, grafici, conto doppio, linguette).

Testi della scheda, screenshot, credenziali dell'account demo e risposte a tutti
i moduli (privacy, classificazione per età, conformità) stanno in
**`app-store-listing.md`**. Quando serve una nuova versione, si riparte da lì.

Stato tecnico verificato sul campo (non dedotto):

| Cosa | Esito |
|---|---|
| `xcodebuild archive` Release per device | riuscito |
| Export `.ipa` per App Store | riuscito, 3,8 MB |
| Firma | `Apple Distribution (D47HTX9XTP)` |
| `get-task-allow` | `false` (build di distribuzione) |
| `PrivacyInfo.xcprivacy` nel bundle | presente |
| `ITSAppUsesNonExemptEncryption` | `false` (esenzione crittografia) |
| Entitlement Associated Domains | presente e firmato |

Note apprese:

- **Sign in with Apple non serve**: l'app usa solo email e password, nessun login
  social di terze parti. Diventerebbe obbligatorio aggiungendone uno.
- **Guideline 4.2** (guscio WebView) è la contestazione più probabile per un'app
  Capacitor: la risposta pronta nelle note di review elenca ciò che è nativo per
  davvero — bundle offline, OCR Apple Vision on-device, Face ID, share sheet,
  fotocamera, coda di sincronizzazione locale.
- **La 5.6 non dice cosa correggere.** È una contestazione sul comportamento
  dello sviluppatore, non sul codice, e la lettera è volutamente generica. Non
  si "risolve" con una modifica: si risponde con un appello che spiega la
  situazione. Il candidato più concreto emerso dall'analisi è che il revisore
  **non sia riuscito ad accedere**: il rate limit auth di Supabase è per
  progetto, e una sessione scaduta in loop lo saturava bloccando il login a
  chiunque (corretto in `src/lib/supabase/middleware.ts`, vedi `CLAUDE.md` → Auth).
- **Un solo record app per nome.** Creare una seconda scheda "per riprovare"
  moltiplica i nomi riservati e peggiora la posizione in un caso 5.6.
- **Eliminazione account** in-app è obbligatoria e Apple la controlla: c'è in
  Impostazioni → Zona pericolosa, più la pagina pubblica `/delete-account`.
- Il nome sullo store è unico a livello mondiale e viene riservato anche da app
  mai pubblicate. Non esiste modo di verificarlo prima: l'unico oracolo è il form
  di creazione.

---

## Android — Google Play

**Non ancora avviata.** L'app Android esiste, compila e ha la parità OCR
verificata su emulatore, ma non è mai stata provata su un dispositivo reale.

⚠️ Il packaging **non** è più quello previsto in origine: non è una TWA
impacchettata con Bubblewrap ma una **vera app Capacitor** sullo stesso bundle di
iOS. Di conseguenza **`assetlinks.json` non serve** — riguarda solo le TWA.

Da fare:

- [ ] **Provarla su un telefono vero**: fotocamera dal vivo, sblocco biometrico,
      share sheet dell'export Excel. È il passo che manca per davvero.
- [ ] Account **Google Play Developer** — 25 $ una tantum.
- [ ] **Keystore di firma** dedicato, conservato fuori dal repo e con backup:
      perderlo significa non poter più aggiornare l'app.
- [ ] Generare l'**`.aab`** (`./gradlew bundleRelease`). L'APK di debug pesa
      51 MB per via delle librerie OCR native su 4 ABI; l'AAB si divide per
      architettura e l'utente ne scarica ~15-20 MB.
- [ ] **Target API level**: Google alza la soglia ogni anno, scadenza 31 agosto.
      Verificare prima di sottomettere.
- [ ] **Data safety form** — le stesse quattro categorie dichiarate su App Store
      (email, dati finanziari, ID utente, foto), tutte legate all'utente, nessun
      tracciamento. Va dichiarata anche l'eliminazione account, in-app e via URL.
- [ ] **Content rating**: questionario IARC.
- [ ] **Asset scheda**: icona 512, feature graphic 1024×500, almeno 2 screenshot
      telefono, descrizione breve ed estesa, URL privacy. Gli screenshot si
      possono riusare da `~/Desktop/BudgetBase-Screenshots` ridimensionandoli.
- [ ] Rilascio a fasi: test interno → chiuso → produzione.

---

## Fonti

- Apple: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) ·
  [Offering account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/)
- Google: [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) ·
  [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111)
