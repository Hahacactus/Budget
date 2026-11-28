# Pubblicare un aggiornamento dell'app sull'App Store

Guida passo per passo, dall'inizio alla fine. Stato di partenza (10 novembre
2026): sullo store c'è la **1.0, build 38**. L'aggiornamento diventa la
**1.1** con la **build 39**.

> **Da ricordare**: sono due cose diverse. La **versione** (1.0 → 1.1) è il
> numero che vedono gli utenti, e sale solo quando pubblichi sullo store. La
> **build** (38 → 39) è un numero interno che deve salire a **ogni
> caricamento**, anche se Apple lo scarta. Mai riusare un numero di build.

Tempo totale: 1 ora di lavoro tuo + attesa di Apple (di solito 1-2 giorni).

Legenda: 🤖 lo faccio io (basta dirmelo) · 👤 lo fai tu.

---

## Prima di cominciare

- Il Mac deve avere il disco **SamsungT9 collegato** (il progetto sta lì).
- Serve **Xcode vero** (`/Applications/Xcode.app`), **mai Xcode-beta**: un
  archivio fatto con una beta l'App Store lo rifiuta.
- Serve l'accesso ad **App Store Connect**
  (<https://appstoreconnect.apple.com>) con l'account Apple del
  programma sviluppatori.
- 🔴 Mai caricare il binario del 28 luglio: si parte sempre dal codice
  attuale.

---

## Passo 1 — 🤖 Controllo del codice e numeri di versione

Dimmi: *«prepara l'aggiornamento 1.1»*. Io faccio:

1. `node_modules/.bin/tsc --noEmit -p .` e `npm run build` (devono passare
   senza errori);
2. alzo la **versione a 1.1** e la **build a 39** in **tutti e due** i
   programmi del progetto: **App** e **BudgetWidgetExtension** (devono avere
   lo stesso numero, sennò Apple respinge il caricamento con l'errore
   `ITMS-90473`);
3. ti preparo le **note «Novità»** in italiano e inglese (vedi Passo 6).

Se vuoi farlo a mano in Xcode: icona blu **App** → sotto **TARGETS** scegli
**App** → linguetta **General** → riquadro **Identity** → **Version** `1.1`,
**Build** `39`. Poi stesso per **BudgetWidgetExtension**.

---

## Passo 2 — 👤 Preparare i file web (Terminale)

Apri il **Terminale** e incolla, una riga alla volta:

```bash
cd /Volumes/SamsungT9/Progetti/Budget_Famiglia
```

```bash
npm run build:native && npx cap sync ios
```

Deve finire con **`Sync finished`**. Se dà errore, **fermati** e dimmelo.

> Se salti questo passo Xcode impacchetta il JavaScript **vecchio**: le
> modifiche non ci sono e non compare nessun errore.

---

## Passo 3 — 👤 Aprire il progetto in Xcode

```bash
open -a /Applications/Xcode.app /Volumes/SamsungT9/Progetti/Budget_Famiglia/ios/App/App.xcodeproj
```

(Il progetto non ha un file `.xcworkspace`: non cercarlo.)

Aspetta che Xcode finisca di indicizzare (barra in alto con la rotellina).

---

## Passo 4 — 👤 Creare l'archivio

1. In alto, accanto ai tasti ▶ e ■, clicca la parte **dopo il `›`**
   (`App › qualcosa`).
2. Scegli **Any iOS Device (arm64)**: è la prima voce, sopra i simulatori.
   Se scegli un simulatore, **Archive** resta grigio.
3. Menu **Product → Clean Build Folder** (⇧⌘K): è una pulizia che costa
   pochi secondi e toglie un sacco di problemi.
4. Menu **Product → Archive**. Dura qualche minuto.
5. A fine lavoro si apre da sola la finestra **Organizer**. Se non si apre:
   menu **Window → Organizer**.

Se Archive fallisce, copia l'errore rosso e mandamelo.

---

## Passo 5 — 👤 Caricare su App Store Connect

Nella finestra **Organizer**:

1. A sinistra, linguetta **Archives**: il tuo archivio è **il primo in
   alto** (versione 1.1, build 39).
2. Pulsante **Distribute App** a destra.
3. Scegli **App Store Connect** → **Next**.
4. Scegli **Upload** (non «Export») → **Next**.
5. Lascia le spunte di default (firma automatica, simboli inclusi) → **Next**
   fino a **Upload**.
6. Deve comparire **Upload Successful**.

**Se Xcode ti chiede di accedere**: Xcode → Settings → Accounts → il tuo
Apple ID. Lo fai tu, io non tocco password.

---

## Passo 6 — 👤 Aspettare l'elaborazione di Apple

1. Vai su App Store Connect → **La tua app** (BudgetBase) → linguetta
   **TestFlight**.
2. La build 39 compare con la scritta **«In elaborazione»**: aspetta
   **5-30 minuti**. Arriva anche una mail da Apple quando è pronta.
3. Se invece arriva una mail con un **errore** (es. `ITMS-...`), mandamela:
   di solito è un numero di build già usato o i due programmi con build
   diverse.

> Facoltativo ma consigliato: prima di mandarla in revisione, installa la
> build 39 da **TestFlight** sul tuo iPhone e prova le cose cambiate
> (accesso, aggiunta di un movimento, la parte nuova). Se qualcosa non va, è
> molto meglio scoprirlo ora che dopo una revisione.

---

## Passo 7 — 👤 Creare la versione 1.1 sull'App Store

In App Store Connect → **La tua app** → linguetta **App Store** (non
TestFlight).

1. In alto a sinistra, accanto a **«App iOS»**, clicca il **`+`**.
2. Scrivi **`1.1`** → **Crea**.
3. Si apre la pagina della versione 1.1. Compila:

   **Novità di questa versione** (una per lingua: cambia lingua dal menu in
   alto a destra, italiano e inglese). Io te le preparo; scrivi quello che
   vuoi dire in due righe e le adatto. Esempio, da correggere con ciò che
   è davvero cambiato:

   - **Italiano**: «Tutorial che compila da solo l'esempio, notifiche da
     scorrere, eliminazione del conto più chiara, menu dei gruppi più
     fluido e tante piccole correzioni.»
   - **English**: "A tutorial that fills in the example for you, swipeable
     notifications, a clearer way to delete an account, a smoother groups
     menu and many small fixes."

   **Build**: scorri fino al riquadro **Build** → **Aggiungi build** (o il
   `+`) → scegli la **39** → **Fine**.
   Se la 39 non compare nell'elenco, non ha finito l'elaborazione:
   ricarica la pagina tra qualche minuto.

   **Rilascio della versione**: scegli
   - **«Rilascia manualmente questa versione»** se vuoi decidere tu il
     giorno (consigliato per il primo aggiornamento: dopo l'approvazione
     premi tu **Rilascia questa versione**);
   - oppure **«Rilascia automaticamente»** se va bene che esca appena Apple
     approva.

   **Rilascio graduale per gli aggiornamenti automatici** (in fondo): puoi
   spuntarlo. L'aggiornamento arriva agli utenti in 7 giorni a scaglioni, e
   se esce un problema lo metti in pausa prima che arrivi a tutti. Si può
   sempre attivare «Rilascia a tutti» in anticipo.

   Il resto (screenshot, descrizione, parole chiave, URL, età 18+, App
   Privacy) **resta com'è**, viene copiato dalla 1.0. Aprili solo se hai
   cambiato qualcosa che riguarda dati o permessi (nuovo servizio, nuovo
   permesso): in quel caso dimmelo prima e aggiorno insieme i testi legali.

---

## Passo 8 — 👤 Mandare in revisione

1. In alto a destra, pulsante **«Aggiungi alla verifica»** (o **«Add for
   Review»**).
2. Se compare la domanda su **conformità all'esportazione**
   (crittografia): la risposta è già impostata nell'app
   (`ITSAppUsesNonExemptEncryption = false`), di norma non la chiede. Se la
   chiede, scegli che l'app usa solo la crittografia già inclusa nel
   sistema.
3. Se chiede le **informazioni per la revisione**: account demo e contatto
   sono già salvati dalla 1.0. Controlla solo che l'account demo funzioni
   ancora (`node scripts/seed-demo-account.mjs` lo rigenera: dimmelo).
4. Premi **Invia alla revisione**.

Lo stato passa a **«In attesa di revisione»**. Apple risponde in genere in
**1-2 giorni**.

---

## Passo 9 — Dopo l'invio: cosa significano gli stati

| Stato | Cosa fare |
|---|---|
| **In attesa di revisione** / **In revisione** | Niente, aspetta. |
| **Pronta per la distribuzione** | È approvata. Se hai scelto «manualmente», premi **Rilascia questa versione**. L'aggiornamento compare nell'App Store entro ~24 ore. |
| **Metadata Rejected** / **Rejected** | Apple ha scritto un motivo nella sezione **Resolution Center** (e per mail). Non rispondere a caldo: mandamelo e preparo la risposta. |
| **Developer Rejected** | Hai tolto tu la versione dalla revisione. |

Gli utenti **non devono fare niente**: l'iPhone aggiorna le app da solo
(Impostazioni → App Store → Aggiornamenti app, acceso di serie). Chi l'ha
spento vede l'aggiornamento nella scheda dell'App Store. Non si può
obbligare nessuno ad aggiornare.

### Per controllare che sia uscita

- Apri <https://apps.apple.com/app/id6795594158> da iPhone: deve dire
  **versione 1.1** (può servire un'ora o due).
- 🤖 Aggiorna a mano le righe di stato in `CLAUDE.md` (versione sullo store)
  dopo la pubblicazione: dimmi «è uscita la 1.1».

---

## Errori che puoi incontrare

| Messaggio / sintomo | Significato | Rimedio |
|---|---|---|
| **Archive** è grigio | Hai un simulatore selezionato | Scegli **Any iOS Device (arm64)** |
| *The bundle version must be higher than…* | Build già caricata | Alza il **Build** in tutti e due i programmi e rifai l'archivio |
| `ITMS-90473` (mail di Apple) | App e widget con build diverse | Stesso Build in **App** e **BudgetWidgetExtension** |
| *Cannot find 'SceneDelegateProxy' in scope* | Cache vecchia di Capacitor | **Product → Clean Build Folder** (⇧⌘K) e riprova |
| Nell'App Store Connect la build 39 non compare | Elaborazione in corso | Aspetta 30 minuti, ricarica |
| Sembra che le modifiche non ci siano nell'app | Hai saltato il Passo 2 | Rifai `npm run build:native && npx cap sync ios`, **alza la build a 40** e ricarica |
| Errore di firma / provisioning | Xcode ha perso l'account | Xcode → Settings → Accounts → ricontrolla l'Apple ID, poi **Try Again** |
| Widget vuoto | Manca il permesso condiviso `group.app.iVault` | Vedi `docs/come-fare-una-build.md`, sezione «UNA VOLTA SOLA» |

---

## Riassunto in 8 righe

1. 🤖 «Prepara l'aggiornamento 1.1» → controlli, versione 1.1, build 39, note.
2. 👤 Terminale: `npm run build:native && npx cap sync ios`.
3. 👤 Xcode: apri il progetto, **Any iOS Device (arm64)**, **Clean Build
   Folder**, **Product → Archive**.
4. 👤 Organizer: **Distribute App → App Store Connect → Upload**.
5. 👤 Aspetta l'elaborazione (TestFlight, 5-30 minuti), prova la build.
6. 👤 App Store Connect → **`+`** → **1.1** → note, **Build 39**, tipo di
   rilascio.
7. 👤 **Aggiungi alla verifica → Invia alla revisione**.
8. 👤 All'approvazione: **Rilascia questa versione** (se manuale).
