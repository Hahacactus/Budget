# Google Play — tutto, passo per passo

> Ogni passo dice **dove cliccare** e **cosa scrivere**. Si fa dall'alto in
> basso, senza saltare. 🤖 = lo fa Claude · 👤 = lo fai tu.
>
> Stato (10 novembre 2026): account Play Console creato, chiave di firma creata
> (`~/Documents/budgetbase-upload.jks`). Il resto è da fare.

**Dati fissi** (servono in tanti punti):

| Cosa | Valore |
|---|---|
| Nome dell'app | `BudgetBase` (uguale in inglese e italiano) |
| Nome del pacchetto | `app.budgetbase` — **non si cambia mai più** dopo il primo caricamento |
| Lingua predefinita | **English (United States) – en-US**; italiano come traduzione |
| Titolare | **Alessio Filipetta** (come su Apple, privacy e termini) |
| Email pubblica | `support@budgetbase.it` |
| Sito | `https://budgetbase.it` |
| Privacy | `https://budgetbase.it/privacy` |
| Eliminazione account | `https://budgetbase.it/delete-account` |
| Account demo | email `demo.appstore@budgetbase.app` · password `BudgetBase-Demo-2026` |

---

## 0. Nel Terminale: le cose da sapere

- I comandi del progetto (`npm`, `npx`, `./gradlew`) vanno lanciati **dentro la
  cartella del progetto**. Ogni volta che apri il Terminale, prima:
  ```bash
  cd /Volumes/SamsungT9/Progetti/Budget_Famiglia
  ```
  Se vedi `Could not read package.json` hai dimenticato questo passo.
- Le righe `storeFile=…`, `storePassword=…` **non si scrivono nel Terminale**:
  stanno in un file (passo 2).

## 1. Chiave di firma ✅ creata il 10 novembre

Creata con `keytool` (nome `Alessio Filipetta`, unità e organizzazione
`BudgetBase`, paese `IT`, città e provincia vuote). Store password e key
password sono **la stessa**.

👤 **Cambia la password** (quella del 10 novembre è finita nella chat e nella
cronologia del Terminale):
```bash
keytool -storepasswd -keystore ~/Documents/budgetbase-upload.jks
```
Chiede la password vecchia, poi due volte la nuova. Cambia insieme quella del
file e quella della chiave.

👤 **Backup**: salva nel gestore di password la password nuova **e** una copia
del file `budgetbase-upload.jks` (o mettilo su una chiavetta). Perderli = non
poter più aggiornare l'app finché Google non resetta la chiave (giorni).

## 2. Il file con la password

🤖 Il file `android/keystore.properties` esiste già (git lo ignora, non va su
GitHub). 👤 Aprilo:
```bash
open -e /Volumes/SamsungT9/Progetti/Budget_Famiglia/android/keystore.properties
```
Sostituisci **le due** scritte `SCRIVI_QUI_LA_PASSWORD` con la password (la
stessa in tutte e due le righe), senza spazi e senza virgolette. Salva (⌘S) e
chiudi.

## 3. Costruire il file da caricare (`.aab`)

👤 Tre comandi, uno dopo l'altro:
```bash
cd /Volumes/SamsungT9/Progetti/Budget_Famiglia
```
```bash
npm run build:native && npx cap sync android
```
```bash
cd android && JAVA_HOME="/Volumes/SamsungT9/Applicazioni/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew bundleRelease
```
Alla fine deve comparire **BUILD SUCCESSFUL**. Il file è:
`/Volumes/SamsungT9/Progetti/Budget_Famiglia/android/app/build/outputs/bundle/release/app-release.aab`

Se esce un errore con `keystore` o `password`: hai sbagliato il passo 2.

## 4. Account: le verifiche

Nella Play Console, in alto o nella **Dashboard**, Google mostra le verifiche
che mancano. Vanno finite tutte, sennò non si pubblica:

- **Verifica dell'identità**: documento di **Alessio**, dati scritti come sul
  documento. Da poche ore a qualche giorno.
- **Numero di telefono** e **email di contatto**: quella che Google ti chiede
  per scriverti (va bene la Gmail); come email **pubblica** metti
  `support@budgetbase.it`.
- **Accesso a un dispositivo Android**: installa sul Galaxy l'app **Google Play
  Console** dal Play Store ed entra con lo **stesso account Google**. Google lo
  usa per confermare che hai un telefono Android vero.

## 5. «Crea app»

| Campo | Cosa mettere |
|---|---|
| Nome dell'app | `BudgetBase` |
| Lingua predefinita | `English (United States) – en-US` |
| App o gioco | **App** |
| Gratuita o a pagamento | **Gratuita** ⚠️ non si cambia più |
| Dichiarazioni | spunta **Norme del programma per gli sviluppatori** e **Leggi sull'esportazione degli Stati Uniti** (e quella di Play App Signing, se c'è) |

→ **Crea app**.

## 6. «Configura l'app» (Dashboard)

Nella **Dashboard** c'è l'elenco **«Configura l'app»**. Cliccando ogni voce si
apre il modulo; si salva in fondo. Risposte:

### 6.1 Norme sulla privacy
`https://budgetbase.it/privacy` → **Salva**.

### 6.2 Accesso all'app
- **Tutte le funzionalità o alcune sono limitate** → **Aggiungi istruzioni**.
- Nome: `Demo account`
- Nome utente: `demo.appstore@budgetbase.app`
- Password: `BudgetBase-Demo-2026`
- Altre informazioni:
  ```
  The app also works without an account (choose "Only on this device" at the start). With the demo account the app may ask to accept the current Terms: tick both boxes and tap Continue.
  ```
- Spunta «Non sono necessarie altre informazioni…» se c'è → **Applica** → **Salva**.

### 6.3 Annunci
**No, la mia app non contiene annunci.**

### 6.4 Classificazione dei contenuti
**Avvia questionario**:
- Email: `support@budgetbase.it`
- Categoria: **Tutti gli altri tipi di app** (non giochi, non social).
- Violenza, sesso, linguaggio volgare, sostanze, gioco d'azzardo, contenuti
  generati dagli utenti pubblici: **No** a tutto.
- *Gli utenti possono interagire o scambiarsi contenuti?* **Sì** (i gruppi
  condividono conti, nomi e foto fra persone invitate).
- *Condivide la posizione con altri utenti?* **No**.
- *Acquisti di beni digitali?* **No**.
- *È un browser web o un motore di ricerca?* **No**.
→ **Salva** → **Invia**.

### 6.5 Pubblico di destinazione e contenuti
- Fasce di età: spunta **solo «18 e più»**. ⚠️ Mai fasce più giovani.
- *L'app potrebbe attirare involontariamente i bambini?* **No**.
→ **Salva**.

### 6.6 App di notizie
**No**.

### 6.7 ID pubblicità
*La tua app usa l'ID pubblicità?* **No**.

### 6.8 App governative
**No**.

### 6.9 Funzionalità finanziarie
Spunta **«La mia app non fornisce nessuna funzionalità finanziaria»**.
BudgetBase non presta soldi, non li sposta, non fa pagamenti, non tratta
investimenti né cripto: tiene solo il conto. (Se nell'elenco c'è una voce tipo
«gestione del budget senza movimento di denaro», va bene anche quella.)

### 6.10 App per la salute
**La mia app non ha funzionalità relative alla salute.**

### 6.11 Sicurezza dei dati
Deve combaciare con la privacy. Pagina per pagina:

**Raccolta e condivisione**
- *La tua app raccoglie o condivide i tipi di dati utente richiesti?* **Sì**
- *Tutti i dati raccolti sono criptati in transito?* **Sì**
- *Metodi di creazione dell'account*: **Nome utente e password** (email e
  password).
- *URL per l'eliminazione dell'account*: `https://budgetbase.it/delete-account`
- *Gli utenti possono chiedere di eliminare alcuni dati senza eliminare
  l'account?* **Sì** (movimenti, conti, categorie si eliminano dall'app).

**Tipi di dati** — spunta solo questi:

| Gruppo → tipo | Raccolto | Condiviso | Temporaneo | Obbligatorio? | Scopi |
|---|---|---|---|---|---|
| Informazioni personali → **Indirizzo email** | Sì | No | No | Obbligatorio | Funzionalità dell'app, Gestione dell'account |
| Informazioni personali → **ID utente** | Sì | No | No | Obbligatorio | Funzionalità dell'app, Gestione dell'account |
| Informazioni finanziarie → **Altre informazioni finanziarie** | Sì | No | No | Obbligatorio | Funzionalità dell'app |
| Foto e video → **Foto** | Sì | No | No | **Facoltativo** | Funzionalità dell'app |
| Info e prestazioni dell'app → **Diagnostica** | Sì | No | No | **Facoltativo** | Analisi |
| Dispositivo o altri ID → **Dispositivo o altri ID** | Sì | No | No | **Facoltativo** | Analisi |
| Contenuti dell'app → **Altri contenuti generati dagli utenti** | Sì | No | No | **Facoltativo** | Funzionalità dell'app |

Note per non sbagliare:
- *Foto* = solo la foto del profilo e del gruppo. Le foto degli **scontrini**
  non escono dal telefono: non contano.
- *Diagnostica* e *ID* li raccoglie Google ML Kit (lettura degli scontrini),
  solo se l'utente accetta alla prima scansione.
- **Non** spuntare posizione, contatti, cronologia, messaggi, audio, salute,
  file, calendario, cronologia web.

→ **Avanti** → **Salva**.

### 6.12 Categoria e contatti
**Fai crescere gli utenti → Presenza sullo Store → Impostazioni dello Store**:
- Categoria dell'app: **App** → **Finanza**
- Tag: facoltativi (es. *Budget*, *Spese*)
- Email: `support@budgetbase.it` · Telefono: vuoto · Sito web:
  `https://budgetbase.it`
- *Annunci esterni*: no.
→ **Salva**.

## 7. Scheda dello Store

**Fai crescere gli utenti → Presenza sullo Store → Scheda principale dello
Store**. Prima compili l'**inglese** (lingua predefinita), poi **Gestisci
traduzioni → Aggiungi le tue traduzioni → Italiano – it-IT** e compili
l'italiano.

### Inglese (en-US)
- **Nome**: `BudgetBase`
- **Descrizione breve** (max 80):
  ```
  Expenses, budgets and receipts in one simple, private app. No ads.
  ```
- **Descrizione completa**:
  ```
  BudgetBase shows you where your money actually goes — without the busywork, and without giving up your privacy.

  TRACK EVERYTHING
  • Income and expenses with your own categories and subcategories
  • Multiple accounts (cash, cards, banks) with always-current balances
  • Vendors and notes so you can find any transaction again
  • Search by text, exact amount or period

  SCAN YOUR RECEIPTS
  Point at a receipt: BudgetBase reads the total, date and merchant and fills in the transaction for you. Text recognition happens on your phone.
  And it learns: the next time you scan the same shop, the category and account are already set.

  BUDGETS THAT ACTUALLY WORK
  • Per-category budgets: monthly, quarterly or yearly
  • Planned and recurring transactions (rent, subscriptions, salary)
  • See what's left before you go over

  CLEAR REPORTS
  Month-by-month trends, period comparisons, the categories and vendors that weigh most — down to the single transaction.

  SHARE ONLY WHAT YOU WANT
  Link your account with someone else and decide exactly what they see: which accounts, read-only or editable, hiding the categories you want to keep private.

  WORKS OFFLINE
  Your data lives on your phone: the app opens and works with no connection, and syncs when you're back online — across devices too.

  PRIVATE BY DESIGN
  • No ads, no tracking, no advertising profile
  • Amounts and descriptions are end-to-end encrypted
  • Export everything to Excel whenever you want
  • Delete your account and data straight from the app

  Available in English and Italian. Free, no in-app purchases.
  ```

### Italiano (it-IT)
- **Nome**: `BudgetBase`
- **Descrizione breve** (max 80):
  ```
  Spese, budget e scontrini in un'app semplice e privata. Niente pubblicità.
  ```
- **Descrizione completa**:
  ```
  BudgetBase ti fa capire dove vanno i tuoi soldi, senza fatica e senza rinunciare alla privacy.

  TIENI TRACCIA DI TUTTO
  • Entrate e uscite con categorie e sottocategorie tue
  • Più conti (contante, carte, banche) con saldo sempre aggiornato
  • Fornitori e note per ritrovare qualsiasi movimento
  • Ricerca per testo, importo esatto o periodo

  SCANSIONA GLI SCONTRINI
  Inquadra lo scontrino: BudgetBase legge totale, data ed esercente e compila il movimento al posto tuo. Il riconoscimento del testo avviene sul tuo telefono.
  E impara: la seconda volta che scansioni lo stesso negozio, categoria e conto sono già pronti.

  BUDGET CHE FUNZIONANO DAVVERO
  • Budget per categoria: mensili, trimestrali o annuali
  • Movimenti pianificati e ricorrenti (affitto, abbonamenti, stipendio)
  • Vedi subito quanto ti resta prima di sforare

  REPORT CHIARI
  Andamento mese per mese, confronti tra periodi, categorie e fornitori che pesano di più, fino al singolo movimento.

  CONDIVIDI SOLO QUELLO CHE VUOI
  Collega il tuo account a quello di un'altra persona e scegli tu cosa mostrare: quali conti, in sola lettura o con modifica, nascondendo le categorie che vuoi tenere private.

  FUNZIONA ANCHE OFFLINE
  I dati vivono sul tuo telefono: l'app si apre e funziona senza rete e si sincronizza quando torni online, anche tra più dispositivi.

  PRIVATA PER SCELTA
  • Nessuna pubblicità, nessun tracciamento, nessun profilo commerciale
  • Importi e descrizioni cifrati end-to-end
  • Esporti tutto in Excel quando vuoi
  • Elimini account e dati direttamente dall'app

  Disponibile in italiano e inglese. Gratis, senza acquisti in-app.
  ```
  (Rispetto all'App Store mancano widget e Siri: su Android non ci sono.)

### Immagini (uguali per le due lingue)
| Cosa | Formato | Dove si prende |
|---|---|---|
| Icona | PNG 512×512 | `public/icons/icon-512.png` (già pronta) |
| Immagine in evidenza | PNG/JPG **1024×500**, obbligatoria | Scrivania: `BudgetBase-Play-evidenza-en.png` (scheda inglese) e `-it.png` (scheda italiana) |
| Screenshot del telefono | da 2 a 8, PNG/JPG, **rapporto massimo 2:1** | Scrivania: `BudgetBase-Screenshot-Play-en-1…5` (scheda inglese) e `-it-1…5` (italiana); sono quelli dell'App Store ritagliati a 1320×2640 (l'originale 1320×2868 supera il 2:1 e Play lo rifiuta) |
| Screenshot tablet | facoltativi | si possono saltare |

→ **Salva** (in fondo a destra).

## 8. Test chiuso (obbligatorio: 12 tester per 14 giorni)

Gli account personali nuovi devono farlo prima di poter pubblicare. ⚠️ Google
ha già cambiato numeri e giorni una volta: vale quello che scrive la Console.

### 8.1 Preparare la traccia
**Test e rilascio → Test → Test chiuso → Alpha → Gestisci traccia** (o **Crea
traccia**).

**Paesi/regioni → Aggiungi paesi/regioni**: seleziona tutti, poi **togli**:
Cina, Regno Unito, Canada, Russia, Bielorussia, Turchia, Arabia Saudita,
Vietnam, Indonesia **e Stati Uniti** (l'app Android non ha ancora il controllo
dell'età di Google, «Play Age Signals»: senza, negli USA non si va).

**Tester → Crea elenco email**:
- Nome elenco: `Tester BudgetBase`
- Aggiungi **almeno 12** indirizzi Gmail (meglio 14-15, così se uno esce non
  riparte il conto). Uno per riga o separati da virgola.
- *URL o indirizzo email per i commenti*: `support@budgetbase.it`
→ **Salva**.

### 8.2 Caricare l'app
Sempre in **Test chiuso → Alpha → Crea nuova release**:
1. **Firma dell'app di Google Play**: lascia la scelta consigliata
   (**chiave generata da Google**) → **Continua**/**Accetta**.
2. **App bundle → Carica**: scegli
   `android/app/build/outputs/bundle/release/app-release.aab`.
3. **Nome release**: `1.0` (o lascia quello proposto).
4. **Note di rilascio** (incolla così):
   ```
   <en-US>
   First release.
   </en-US>
   <it-IT>
   Prima versione.
   </it-IT>
   ```
5. **Avanti** → leggi gli avvisi (gli «avvisi» gialli si possono ignorare, gli
   «errori» rossi no) → **Salva**.
6. Vai in **Panoramica della pubblicazione** (menu a sinistra) → **Invia
   modifiche per la revisione**. Google la controlla: da qualche ora a qualche
   giorno.

### 8.3 Far entrare i tester
Quando la release è approvata: **Test chiuso → Alpha → Tester → Copia link**.
Manda il link ai 12+ tester. Ognuno deve, **dal telefono Android con quella
Gmail**:
1. aprire il link → **Diventa un tester**;
2. toccare **Scarica su Google Play** e **installare** l'app;
3. aprirla almeno una volta e **non disinstallarla** per 14 giorni.

L'iscrizione senza installazione **non conta**. In Dashboard Google mostra il
conto dei tester e dei giorni.

## 9. Richiesta di accesso alla produzione

Dopo i 14 giorni, in **Dashboard** compare **Richiedi l'accesso alla
produzione**. Google fa alcune domande; risposte pronte (si può rispondere in
italiano):

- *Come hai trovato i tester?* `Amici, familiari e colleghi che gestiscono un budget personale.`
- *Quanto è stato facile reclutarli?* scegli la voce intermedia/facile.
- *Descrivi l'uso dell'app da parte dei tester:* `Hanno inserito movimenti, creato conti, categorie e budget, scansionato scontrini, usato l'app senza rete e provato la condivisione di un conto.`
- *Riepilogo dei commenti ricevuti:* scrivi quelli veri (anche «nessun problema bloccante»).
- *A chi è destinata l'app?* `Adulti che vogliono tenere sotto controllo spese, entrate e budget, da soli o in famiglia.`
- *Come si distingue / che valore offre?* `Budget personale semplice, funziona offline, legge gli scontrini sul telefono e cifra importi e descrizioni end-to-end. Gratis, senza pubblicità.`
- *Installazioni previste nel primo anno:* `0-10.000`.
- *Modifiche fatte dopo il test:* quelle vere; se nessuna, `Piccole correzioni all'interfaccia`.
- *L'app è pronta per la produzione?* **Sì**.

→ **Invia**. Google risponde di solito entro 7 giorni.

## 10. Pubblicazione

Approvato l'accesso:
1. **Test e rilascio → Produzione → Paesi/regioni**: **gli stessi** del passo
   8.1 (tutti tranne gli esclusi e gli USA).
2. **Test chiuso → Alpha → Promuovi release → Produzione** (lo stesso `.aab`,
   non serve ricostruirlo).
3. **Avanti → Salva** → **Panoramica della pubblicazione → Invia modifiche per
   la revisione**.
4. Approvata, l'app è sul Play Store. 🤖 Poi aggiungo il bottone Google Play
   al sito.

---

## Note che valgono soldi

- `app.budgetbase` e «Gratuita» **non si cambiano mai più**.
- `versionCode` (ora `2`, in `android/app/build.gradle`) va **alzato a ogni
  nuovo caricamento**, anche se scarti una prova: Play rifiuta un numero già
  usato. 🤖 Lo alzo io, basta dirmelo.
- `targetSdk` (ora 36) va aggiornato ogni anno entro il 31 agosto.
- Apple e Google sono revisioni indipendenti.

## Aggiornamenti (dopo la prima uscita)

Il test chiuso serve **solo la prima volta**.
1. 🤖 Alzo `versionCode` (+1) e `versionName` in `android/app/build.gradle` e
   preparo le note di rilascio IT/EN.
2. 👤 Passo 3 di questa guida: esce il nuovo `.aab`.
3. 👤 **Test e rilascio → Produzione → Crea nuova release** → carica l'`.aab` →
   note → **Avanti → Salva → Panoramica della pubblicazione → Invia modifiche
   per la revisione**. Facoltativo: rilascio graduale (es. 20%, poi 100%).

Gli utenti non devono fare niente: Play aggiorna da sé.

Facoltativo, più avanti: far fare i passi 2-3 a GitHub Actions. Servono un
account di servizio Google (Play Console → Utenti e autorizzazioni) e la chiave
`.jks` nei *Secrets* di GitHub, creati da te; il workflow lo scrivo io.
