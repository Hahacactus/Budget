# Scheda App Store — testi pronti da incollare

> Tutto ciò che serve in **App Store Connect** il giorno della pubblicazione.
> Copia/incolla. I limiti di caratteri Apple sono indicati accanto a ogni campo.
> Aggiornato: 7 ottobre 2026.
>
> ✅ **Appello accolto il 18 agosto: la scheda è di nuovo candidabile.** Questi
> testi restano validi e vanno riusati così come sono. Build e caricamento:
> `come-fare-una-build.md`.

---

## ✅ Account demo — GIÀ CREATO E POPOLATO

⭐ **Da agosto 2026 il login non è più un punto di rottura.** Nella schermata di
accesso c'è **«Usa senza account»**: il revisore entra nell'app completa senza
digitare nulla. Nella risposta al campo *Sign-in required* conviene dirlo
esplicitamente — è la contromisura diretta al rischio "il revisore non riesce
ad entrare", che resta l'ipotesi più concreta dietro il rifiuto 5.6.

Testo suggerito per le note di review:

> A sign-in is **not required** to evaluate the app. On the sign-in screen, tap
> **"Use without an account"** to access the full app with data stored on the
> device. Demo credentials are provided below only to review the optional
> account features (multi-device sync and sharing).

L'account demo resta comunque necessario per far provare sincronizzazione e
condivisione. È già pronto:

```
Email:    demo.appstore@budgetbase.app
Password: BudgetBase-Demo-2026
```

Email **già confermata**: il revisore entra al primo tentativo. Contiene 2 conti,
9 categorie (2 sottocategorie), 9 fornitori, 38 movimenti su 4 mesi, un
ricorrente attivo e 3 budget. Niente investimenti: il portafoglio e i suoi
movimenti sono stati tolti il 27 settembre, insieme alla pagina.

Va incollato nei campi *App Review Information → Sign-in required → Demo Account*
di App Store Connect **e** ripetuto nelle note (§4).

Ripopolare o rimuovere (script `scripts/seed-demo-account.mjs`):

```bash
node scripts/seed-demo-account.mjs           # ricrea i dati
node scripts/seed-demo-account.mjs --delete  # elimina l'account
```

> Usalo anche per gli **screenshot**: così non finiscono online i tuoi dati veri.

---

## 1. Campi della scheda

| Campo | Valore | Limite |
|---|---|---|
| **Name (EN)** | `BudgetBase · Personal Budget` (28) | 30 |
| **Name (IT)** | `BudgetBase · Budget personale` (29) | 30 |
| **Subtitle (IT)** | `Spese, budget e scontrini` | 30 |
| **Subtitle (EN)** | `Expenses, budget, receipts` | 30 |
| **Categoria primaria** | Finanza / Finance | — |
| **Categoria secondaria** | Produttività / Productivity | — |
| **Age rating** | **18+** (questionario, poi *Age Rating Override* → 18+) | — |
| **Disponibilità** | tutti i Paesi **tranne** Cina continentale, Regno Unito, Canada (per ora), Russia, Bielorussia, Turchia, Arabia Saudita, Vietnam, Indonesia — *Pricing and Availability → Country or Region Availability* | — |
| **Copyright** | `2026 Lorenzo Filipetta` | — |
| **Privacy Policy URL** | `https://budgetbase.it/privacy` | — |
| **Support URL** | `https://budgetbase.it/support` (la pagina Assistenza: il 18 ottobre Apple ha rifiutato la home, guideline 1.5) | — |
| **Marketing URL** | `https://budgetbase.it` (è il link che più aiuta Google a riconoscere il sito) | — |
| **Prezzo** | Gratis, nessun acquisto in-app | — |

> **Età (cambiata il 3 ottobre 2026)**: i Termini chiedono **18 anni ovunque**
> e Apple vuole che, se la EULA ha un'età minima più alta della classificazione
> calcolata, la classificazione la rifletta: il questionario dà 4+, quindi si usa
> l'*override* a 18+. Il prezzo: in alcuni Paesi Apple può chiedere agli adulti
> di confermare l'età prima di scaricare un'app 18+. Il 18+ non esonera dal
> Texas: le leggi USA sull'età (SB2420 e seguenti) le copre ancora
> `AgeRangePlugin.swift` con la Declared Age Range di Apple. La capability
> **Declared Age Range** va attiva sul target App (con la firma automatica la
> aggiunge Xcode).
>
> **Questionario (corretto il 22 ottobre 2026)**: tutto «No» tranne
> **User-Generated Content → Sì** (nomi utente, foto e nomi dei gruppi visibili
> agli altri membri). *Social Media* → No (niente bacheca né scoperta di
> contenuti), *Messaging and Chat* → No. Il calcolo resta 4+; poi
> *Age Categories and Override* → **18+**, non «Not Applicable»: Apple lo
> impone quando la EULA ha un'età minima più alta.
>
> **Age Assurance → None.** Il 18 ottobre Apple ha rifiutato il «Sì»
> (guideline 2.3.6): il revisore non trova il controllo, perché la Declared
> Age Range compare solo sullo store USA e dove la legge la chiede. Apple
> stessa indica «None» in questo caso. Il controllo resta nell'app e continua
> a funzionare negli USA: la risposta del questionario non lo accende né lo
> spegne.

### Keywords (100 caratteri, senza spazi dopo le virgole)

**IT** — `spese,bilancio,scontrini,risparmio,conti,finanze,soldi,entrate,uscite,famiglia,abbonamenti`

**EN** — `expenses,spending,receipts,savings,money,finance,tracker,accounts,family,bills,subscriptions`

> `budget` tolto da ENTRAMBE le lingue: e' gia' nel nome localizzato, che Apple
> indicizza. Ripeterlo non aggiunge peso in ricerca, occupa e basta. Lo spazio
> liberato e' andato a `bills` (EN) e `abbonamenti` (IT).

> Non ripetere "BudgetBase": il nome è già indicizzato. Non usare nomi di
> concorrenti (violazione).

### Promotional text (170 caratteri, modificabile senza nuova review)

**IT** — `Scansiona uno scontrino e il movimento si compila da solo. Budget, report e conti condivisi in un'app che funziona anche offline e non ti traccia.`

**EN** — `Scan a receipt and the transaction fills itself in. Budgets, reports and shared accounts in an app that works offline and never tracks you.`

---

## 2. Descrizione — ITALIANO (max 4000)

```
BudgetBase ti fa capire dove vanno i tuoi soldi, senza fatica e senza rinunciare alla privacy.

TIENI TRACCIA DI TUTTO
• Entrate e uscite con categorie e sottocategorie tue
• Più conti (contante, carte, banche) con saldo sempre aggiornato
• Fornitori e note per ritrovare qualsiasi movimento
• Ricerca per testo, importo esatto o periodo

SCANSIONA GLI SCONTRINI
Inquadra lo scontrino: BudgetBase legge totale, data ed esercente e compila il movimento al posto tuo. Il riconoscimento del testo avviene interamente sul tuo iPhone.
E impara: la seconda volta che scansioni lo stesso negozio, categoria e conto sono già pronti.

BUDGET CHE FUNZIONANO DAVVERO
• Budget per categoria: mensili, trimestrali o annuali
• Movimenti pianificati e ricorrenti (affitto, abbonamenti, stipendio)
• Vedi subito quanto ti resta prima di sforare

REPORT CHIARI
Andamento mese per mese, confronti tra periodi, categorie e fornitori che pesano di più, fino al singolo movimento.

CONDIVIDI SOLO QUELLO CHE VUOI
Collega il tuo account a quello di un'altra persona e scegli tu cosa mostrare: quali conti, in sola lettura o con modifica, nascondendo le categorie che vuoi tenere private.

SEMPRE SOTT'OCCHIO
Widget per la schermata Home e di blocco — quanto hai speso, quanto resta del budget, il saldo, gli ultimi movimenti. E con Siri aggiungi una spesa senza cercare l'app.

FUNZIONA ANCHE OFFLINE
I dati vivono sul tuo iPhone: l'app si apre e funziona senza rete e si sincronizza quando torni online, anche tra più dispositivi.

PRIVATA PER SCELTA
• Nessuna pubblicità, nessun tracciamento, nessun profilo commerciale
• Blocco dell'app con Face ID
• Esporti tutto in Excel quando vuoi
• Elimini account e dati direttamente dall'app

Disponibile in italiano e inglese. Gratis, senza acquisti in-app.
```

## 3. Descrizione — INGLESE (max 4000)

```
BudgetBase shows you where your money actually goes — without the busywork, and without giving up your privacy.

TRACK EVERYTHING
• Income and expenses with your own categories and subcategories
• Multiple accounts (cash, cards, banks) with always-current balances
• Vendors and notes so you can find any transaction again
• Search by text, exact amount or period

SCAN YOUR RECEIPTS
Point at a receipt: BudgetBase reads the total, date and merchant and fills in the transaction for you. Text recognition happens entirely on your iPhone.
And it learns: the next time you scan the same shop, the category and account are already set.

BUDGETS THAT ACTUALLY WORK
• Per-category budgets: monthly, quarterly or yearly
• Planned and recurring transactions (rent, subscriptions, salary)
• See what's left before you go over

CLEAR REPORTS
Month-by-month trends, period comparisons, the categories and vendors that weigh most — down to the single transaction.

SHARE ONLY WHAT YOU WANT
Link your account with someone else and decide exactly what they see: which accounts, read-only or editable, hiding the categories you want to keep private.

ALWAYS IN SIGHT
Home and Lock Screen widgets — what you've spent, what's left of the budget, your balance, your latest transactions. And Siri adds an expense without you hunting for the app.

WORKS OFFLINE
Your data lives on your iPhone: the app opens and works with no connection, and syncs when you're back online — across devices too.

PRIVATE BY DESIGN
• No ads, no tracking, no advertising profile
• Lock the app with Face ID
• Export everything to Excel whenever you want
• Delete your account and data straight from the app

Available in English and Italian. Free, no in-app purchases.
```

---

## 4. App Review Notes (incolla in *App Review Information → Notes*)

> In inglese: il team di review legge in inglese. **Sostituisci le credenziali.**

```
DEMO ACCOUNT
Email: demo.appstore@budgetbase.app
Password: BudgetBase-Demo-2026
The account is pre-populated with 2 accounts, categories with subcategories,
38 transactions over 4 months, a recurring transaction and budgets. The email
is already confirmed.

ABOUT THE APP
BudgetBase is a free personal budgeting app. There are no in-app purchases, no
ads, no third-party analytics and no tracking SDKs.

NATIVE FUNCTIONALITY (re: guideline 4.2)
This is not a website wrapper. The app is fully functional offline:
• The interface is bundled in the app; it launches and works with no network.
• Data is stored on device and synced to the backend when online, with a
  persistent local queue and last-write-wins merge across devices.
• Receipt scanning uses the native Apple Vision framework, on-device. No image
  is sent anywhere for recognition.
• Optional app lock via Face ID / Touch Local Authentication.
• Native file export (Excel) through the system document picker.
• Native camera and photo library capture for receipts.

USER-GENERATED CONTENT (re: guideline 1.2)
The only content other users can see is a username, a profile photo and a
group name/photo, and only inside private groups that people join with an
invite code. On the group page every member has a "Report" (flag) button and
there is "Report the group's name or photo". Reports reach the developer by
email at once and are handled within 24 hours (the name or photo is removed,
abusive accounts are suspended). The group creator can remove members, anyone
can leave a group, and offensive usernames are filtered when chosen. Contact:
support@budgetbase.it.

TERMS AND AGE
Users must be 18+. On sign-up two boxes must be ticked (age + Terms, and the
specific approval of some clauses required by Italian law). On first sign-in
with the demo account the app asks to accept the current Terms: tick both
boxes and tap "Accept and continue".

ACCOUNT DELETION (re: guideline 5.1.1(v))
Settings → "Zona pericolosa" / "Danger zone" → Delete account. It requires
typing a confirmation word and permanently deletes the account and all
associated data. A public web page is also available at
https://budgetbase.it/delete-account

DATA / PERMISSIONS
• Camera + photo library: only to capture receipts for the OCR feature.
• Face ID: only to unlock the app; no biometric data is accessed or stored by us.
• Sign-in is email + password (no third-party social login, so Sign in with
  Apple is not applicable).

COPYRIGHT / PRIVACY POLICY NAME
The account holder and the app's author are two different people. The copyright
notice and the data controller named in the privacy policy refer to the author,
who operates the backend; the account holder distributes the app. Both names are
accurate for their respective roles.

Thank you for reviewing.
```

---

## 5. App Privacy labels — cosa spuntare in App Store Connect

Devono **combaciare** con `ios/App/App/PrivacyInfo.xcprivacy` (una discrepanza è
un rilievo). Stato del manifest: `NSPrivacyTracking = false`, nessun tracking domain.

Alla domanda iniziale rispondi **"Yes, we collect data from this app"**, poi:

| Categoria ASC | Tipo | Linked to user | Used for tracking | Scopo |
|---|---|---|---|---|
| Contact Info | **Email Address** | ✅ Sì | ❌ No | App Functionality |
| Financial Info | **Other Financial Info** | ✅ Sì | ❌ No | App Functionality |
| Identifiers | **User ID** (comprende il nome utente) | ✅ Sì | ❌ No | App Functionality |
| User Content | **Photos or Videos** (foto profilo e del gruppo, cifrate) | ✅ Sì | ❌ No | App Functionality |
| User Content | **Other User Content** (note, descrizioni, nomi di categorie, fornitori e gruppi) | ✅ Sì | ❌ No | App Functionality |

**NON** spuntare: Location, Contacts, Health, Browsing History, Search History,
Purchases, Usage Data, Diagnostics, Advertising Data, Sensitive Info.

⚠️ **«Photos or Videos» va spuntato per la foto profilo e la foto del gruppo**
(revisione legale del 3 ottobre 2026): per Apple un dato è *collected* se
**esce dal dispositivo**, e la cifratura end-to-end non cambia la risposta. Le
foto degli **scontrini** invece non escono e non contano. Dal 6 ottobre una
foto **segnalata** arriva al Titolare in chiaro, come allegato dell'email di
segnalazione: è sempre «Photos or Videos», App Functionality, non collegata
a scopi di tracciamento. Stessa cosa in
`PrivacyInfo.xcprivacy`: le due dichiarazioni devono combaciare.

**Tracking**: alla domanda "Do you or your partners use data for tracking?" →
**No**. (Nessun ATT prompt necessario.)

> Note per te: *Other Financial Info* copre importi e movimenti inseriti
> dall'utente. *User ID* è l'identificativo dell'account.
> Le cinque voci restano dovute perché l'app **può** creare un account: si dichiara
> ciò che si raccoglie quando lo si raccoglie, anche se esiste una modalità
> senza account che non raccoglie nulla.

### Digital Services Act — dichiararsi «non operatore» (*not a trader*)

Senza questa dichiarazione Apple toglie l'app dai 27 store dell'UE, Italia
compresa. La fa l'**Account Holder** (o un Admin), in due punti:

1. **Business** (in alto) → scheda **Agreements** → sezione **Compliance** →
   *Digital Services Act* → **Complete Compliance Requirements**;
2. **Apps** → BudgetBase → **App Information** → *App Store Regulations and
   Permits* → *Digital Services Act* → **Edit**.

**Scelta: «not a trader».** L'app è gratuita, senza pubblicità, acquisti in-app
né altri ricavi, e la pubblica un privato: è il caso che Apple indica come non
operatore. Conseguenze: sulla pagina dello store UE compare che verso lo
sviluppatore non valgono le tutele del consumatore; in cambio **indirizzo,
telefono ed email non vengono pubblicati** — li mostra solo chi si dichiara
operatore. Se un giorno l'app guadagnasse (abbonamento, pubblicità), si torna
qui e si diventa operatore.

---

### Etichette di accessibilità (Accessibility Nutrition Labels)

**Non spuntare «Testo più grande» / «Larger Text»**: Apple la concede a chi
ingrandisce il testo almeno del 200%, e l'app segue le dimensioni di sistema
fino al 135% (oltre, su un iPhone da 375 pt la pagina scenderebbe sotto i 280 px).
Le altre si spuntano solo dopo averle provate con i criteri di Apple.

## 6. Screenshot — pronti (24 settembre 2026)

I **20 PNG** stanno nella cartella del progetto, fuori da git
(`BudgetBase-Screenshot-*.png`), coi dati demo in modalità «solo su questo
dispositivo»: nessun dato vero.

| Slot di App Store Connect | Dimensione | File |
|---|---|---|
| iPhone 6,9" (obbligatorio) | 1320×2868 | `…-iphone69-{it,en}-*.png` |
| iPad 13" (obbligatorio: l'app è anche per iPad) | 2064×2752 | `…-ipad13-{it,en}-*.png` |

- Ordine: 1 dashboard · 2 movimenti · 3 budget · 4 report · 5 conti;
  `it` nella scheda italiana, `en` (in dollari) in quella inglese.
- Senza barra di stato: in alto resta la fascia della safe area.
- Manca la scansione: vuole la fotocamera, semmai uno scatto dal telefono vero.
- iPhone Duo: lo slot è aperto dal 5 ottobre 2026, **facoltativo fino ad aprile
  2027**. Misure: interno 2007×2853, esterno 1398×2034 (si fanno a parte:
  Apple controlla i pixel esatti). Senza, lo store mostra quelli dell'iPhone
  rimpiccioliti.
- **Si rifanno dopo ogni cambio d'interfaccia**, senza simulatore:
  `npm run build:native` → `node scripts/store-screenshots.mjs` (Chrome
  headless alla risoluzione esatta).

---

## 7. Stato tecnico — verificato il 28/07/2026

Provato per davvero, non dedotto:

| Cosa | Esito |
|---|---|
| `xcodebuild archive` Release per device | **ARCHIVE SUCCEEDED** |
| Export `.ipa` per App Store | **EXPORT SUCCEEDED**, 3,8 MB |
| Firma | `Apple Distribution: ALESSIO FILIPETTA (D47HTX9XTP)` |
| Entitlement Associated Domains | presente e firmato |
| `get-task-allow` | `false` (build di distribuzione, corretto) |
| `PrivacyInfo.xcprivacy` nel bundle | presente |
| Icona app (alpha) | nessuna trasparenza — non verrà rifiutata |
| `ITSAppUsesNonExemptEncryption` | dichiarato `false` (niente domanda a ogni upload) |
| Pagine legali online | privacy / cookie / termini / delete-account → 200 |
| Versione | 1.0 · iOS minimo 17 · iPhone + iPad (oggi: build sopra la 36, vedi `CLAUDE.md`) |
| Account demo | creato, popolato e **provato col login** |

⚠️ Il **Team ID** è confermato `D47HTX9XTP`, lo stesso dichiarato in
`public/.well-known/apple-app-site-association`: nessuna modifica necessaria.
