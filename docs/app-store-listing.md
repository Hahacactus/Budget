# Scheda App Store — testi pronti da incollare

> Tutto ciò che serve in **App Store Connect** il giorno della pubblicazione.
> Copia/incolla. I limiti di caratteri Apple sono indicati accanto a ogni campo.
> Aggiornato: 24 luglio 2026.

---

## ⛔ PRIMA DI TUTTO: l'account demo (blocco di review molto comune)

Apple **rifiuta** le app con login se il revisore non può entrare. Devi creare
un account vero e scriverlo nelle note di review.

1. Registra un account con un'email che controlli (es. `demo+appstore@…`).
2. **Popolalo**: 2 conti, qualche categoria, 15–20 movimenti su 2–3 mesi, 1 budget,
   1 portafoglio con un titolo. Un account vuoto fa sembrare l'app rotta.
3. Se l'email richiede conferma, **confermala** prima di sottomettere.
4. Metti email e password nei campi *Sign-in required → Demo Account* di ASC
   **e** ripetile nelle note (sotto).

---

## 1. Campi della scheda

| Campo | Valore | Limite |
|---|---|---|
| **Name** | `BudgetBase` | 30 |
| **Subtitle (IT)** | `Spese, budget e scontrini` | 30 |
| **Subtitle (EN)** | `Expenses, budget, receipts` | 30 |
| **Categoria primaria** | Finanza / Finance | — |
| **Categoria secondaria** | Produttività / Productivity | — |
| **Age rating** | 4+ | — |
| **Copyright** | `2026 Lorenzo Filipetta` | — |
| **Privacy Policy URL** | `https://budget-sooty-theta.vercel.app/privacy` | — |
| **Support URL** ⚠️ | serve un URL (non un mailto): usa `https://budget-sooty-theta.vercel.app/scarica` | — |
| **Prezzo** | Gratis, nessun acquisto in-app | — |

### Keywords (100 caratteri, senza spazi dopo le virgole)

**IT** — `budget,spese,bilancio,scontrini,risparmio,conti,finanze,soldi,entrate,uscite,investimenti`

**EN** — `budget,expenses,spending,receipts,savings,money,finance,tracker,accounts,investments`

> Non ripetere "BudgetBase": il nome è già indicizzato. Non usare nomi di
> concorrenti (violazione).

### Promotional text (170 caratteri, modificabile senza nuova review)

**IT** — `Scansiona uno scontrino e il movimento si compila da solo. Budget, report e investimenti in un'app che funziona anche offline e non ti traccia.`

**EN** — `Scan a receipt and the transaction fills itself in. Budgets, reports and investments in an app that works offline and never tracks you.`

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

INVESTIMENTI
Portafogli, titoli, operazioni di acquisto e vendita, guadagno potenziale e già incassato, con il movimento di cassa collegato in automatico. Quotazioni e grafici sono a scopo puramente informativo: BudgetBase non fornisce consulenza finanziaria.

CONDIVIDI SOLO QUELLO CHE VUOI
Collega il tuo account a quello di un'altra persona e scegli tu cosa mostrare: quali conti, in sola lettura o con modifica, nascondendo le categorie che vuoi tenere private.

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

INVESTMENTS
Portfolios, holdings, buy and sell trades, potential and realized gains, with the matching cash transaction created automatically. Quotes and charts are for information only: BudgetBase does not provide financial advice.

SHARE ONLY WHAT YOU WANT
Link your account with someone else and decide exactly what they see: which accounts, read-only or editable, hiding the categories you want to keep private.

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
Email: <demo@example.com>
Password: <password>
The account is pre-populated with accounts, categories, transactions, a budget
and an investment portfolio.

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

ACCOUNT DELETION (re: guideline 5.1.1(v))
Settings → "Zona pericolosa" / "Danger zone" → Delete account. It requires
typing a confirmation word and permanently deletes the account and all
associated data. A public web page is also available at
https://budget-sooty-theta.vercel.app/delete-account

INVESTMENTS SECTION
Read-only market data (prices and charts) shown for information only. The app
does not execute trades, does not connect to any brokerage, does not move money
and does not provide financial advice. This is stated in-app and in the Terms.

DATA / PERMISSIONS
• Camera + photo library: only to capture receipts for the OCR feature.
• Face ID: only to unlock the app; no biometric data is accessed or stored by us.
• Sign-in is email + password (no third-party social login, so Sign in with
  Apple is not applicable).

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
| Identifiers | **User ID** | ✅ Sì | ❌ No | App Functionality |
| User Content | **Photos or Videos** | ✅ Sì | ❌ No | App Functionality |

**NON** spuntare: Location, Contacts, Health, Browsing History, Search History,
Purchases, Usage Data, Diagnostics, Advertising Data, Sensitive Info.

**Tracking**: alla domanda "Do you or your partners use data for tracking?" →
**No**. (Nessun ATT prompt necessario.)

> Note per te: *Other Financial Info* copre importi, movimenti e dati di
> portafoglio inseriti dall'utente. *Photos or Videos* copre le immagini degli
> scontrini salvate. *User ID* è l'identificativo dell'account.

---

## 6. Screenshot — cosa serve davvero

⚠️ Il target è **iPhone + iPad** (`TARGETED_DEVICE_FAMILY = "1,2"`): App Store
Connect chiederà **anche** gli screenshot iPad. Se non vuoi curarli, valuta di
impostare il target solo-iPhone prima di sottomettere.

- **iPhone 6.9"** (1320×2868 o 1290×2796) — obbligatori, 3–10 immagini
- **iPad 13"** (2064×2752 o 2048×2732) — obbligatori se resta il supporto iPad
- Niente contenuti finti che promettono funzioni inesistenti; niente dati
  personali veri negli screenshot (usa l'account demo)

**Sequenza consigliata** (racconta un beneficio, non l'interfaccia):
1. Dashboard con saldo e andamento → *"Tutti i tuoi conti in un colpo d'occhio"*
2. Scansione scontrino → *"Fotografa lo scontrino, il resto lo fa l'app"*
3. Budget per categoria → *"Sai sempre quanto ti resta"*
4. Report/confronti → *"Capisci dove vanno i soldi"*
5. Investimenti → *"Anche i tuoi investimenti, in chiaro"*
6. Offline/Face ID → *"Funziona offline. Protetta da Face ID."*

---

## 7. Ordine delle operazioni il giorno del lancio

1. Xcode → Signing: team a pagamento selezionato (⚠️ se il **Team ID** è diverso
   da `D47HTX9XTP`, aggiorna `DEVELOPMENT_TEAM` **e**
   `public/.well-known/apple-app-site-association`, poi rideploya il sito).
2. Crea l'**account demo** e popolalo (§0).
3. Product → **Archive** → Distribute → App Store Connect → Upload.
4. In ASC: scheda (§1–3), privacy labels (§5), screenshot (§6), note review (§4).
5. **TestFlight**: installa la build sul tuo iPhone e provala firmata prima di
   inviare in review.
6. Submit for Review.
