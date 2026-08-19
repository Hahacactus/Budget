# Pubblicazione sugli store

## iOS — App Store

**Appello ACCOLTO il 18 agosto 2026: la scheda non è più sospesa.**

Cronologia: build inviata il 28 luglio → rifiutata il 31 luglio con Guideline
5.6 (Developer Code of Conduct) e stato "Review Suspended" → appello all'App
Review Board il 1 agosto → **18 agosto, il Board dichiara risolta la
contestazione 5.6.4 e chiede di ricandidare una build nuova**. Una seconda
email di App Review conferma che le risposte ai chiarimenti sono sufficienti.

**5.6.4 è «App Quality»**: il testo parla di segnalazioni dei clienti eccessive
— recensioni negative, rimborsi. Su una app mai pubblicata, con zero utenti,
quell'innesco non può essersi verificato: o il segnale è legato all'**account
sviluppatore** (altre app, storico), o è il giudizio del revisore su una app in
cui non riusciva a entrare. Vale la pena guardare cos'altro c'è sull'Apple
Developer account. La lettera del Board va conservata: è la prova che il punto
è chiuso.

**La submission è stata ritirata dallo sviluppatore** («Rifiutata dallo
sviluppatore»), perché la revisione era ripartita da sola sulla build vecchia.
⚠️ **Non serve aspettare Apple per ripartire**: quello stato lo produce lo
sviluppatore e si scioglie creando una submission nuova dalla pagina della
versione. L'unica attesa è la coda di revisione normale.

🔴 **Non ricandidare il binario del 28 luglio.** Contiene la tempesta di
refresh dei token: satura il rate limit auth (che è **per progetto**) e blocca
l'accesso a tutti, revisore compreso — l'ipotesi più concreta dietro il rifiuto.
Serve `npm run build:native` → `npx cap sync ios` → archivio nuovo con **build
number incrementato nei DUE target** (App e BudgetWidget: se divergono l'upload
viene respinto con ITMS-90473).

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

👉 **La procedura completa sta in [`play-store-setup.md`](play-store-setup.md)**:
account, chiave di firma, build dell'AAB, moduli della Console e il test chiuso
da 12 tester × 14 giorni che decide i tempi. Qui restano solo i due numeri che
lì non servono.

- **Peso**: l'APK di debug pesa 51 MB per via delle librerie OCR native su 4
  ABI; l'AAB si divide per architettura e l'utente ne scarica ~15-20 MB.
- **Target API level**: Google alza la soglia ogni anno con scadenza **31
  agosto**. Ora siamo su `targetSdk 36`, in regola — ricontrollare prima di
  ogni sottomissione.

---

## Fonti

- Apple: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) ·
  [Offering account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/)
- Google: [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) ·
  [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111)
