# Come fare una build e mandarla ai tester

Guida pratica, da seguire dall'inizio alla fine ogni volta che vuoi far
arrivare una versione nuova dell'app a te o agli altri.

> **La regola che spiega tutto il resto**
> Xcode ha due modi di produrre l'app, e servono a cose diverse:
> **▶ Run** la installa *adesso* su un dispositivo collegato, per provarla tu.
> **Archive** prepara il pacchetto da caricare su App Store Connect, per darla
> ad altri. Ognuno vuole una **destinazione** diversa, ed è lì che ci si blocca.

---

## ⚠️ UNA VOLTA SOLA: il permesso condiviso per i widget (12 agosto 2026)

Da fare **la prima volta che apri Xcode dopo i widget**, e mai più. Salta questo
passaggio e i widget si installano, si vedono nella galleria, si aggiungono alla
home — e restano **vuoti per sempre**, senza nessun messaggio d'errore da nessuna
parte. È il modo peggiore di perdere un pomeriggio, quindi si fa subito.

Serve perché l'app e il widget sono due programmi separati: l'unico posto in cui
possono parlarsi è una cartella condivisa, e quella cartella va autorizzata.

1. Apri `ios/App/App.xcworkspace` (o `App.xcodeproj`).
2. Nella colonna di sinistra clicca l'icona blu **App** in cima.
3. Al centro, sotto **TARGETS**, seleziona **App** → linguetta
   **Signing & Capabilities**.
4. Cerca il riquadro **App Groups**. Dentro deve esserci
   **`group.app.iVault`** con la **spunta attiva**.
   - Se il riquadro non c'è: **+ Capability** (in alto a sinistra della
     linguetta), scrivi «App Groups», doppio clic. Poi **+** dentro al riquadro
     e scrivi `group.app.iVault` esatto.
   - Se compare un errore rosso tipo *"Provisioning profile doesn't include..."*:
     clicca **Try Again**. Xcode lo registra da solo sul portale Apple.
5. **Ripeti dal punto 3 per l'altro target**: sotto **TARGETS** ora c'è anche
   **BudgetWidgetExtension**. Stessa linguetta, stesso `group.app.iVault`.
   ⚠️ Devono essere **identici**. Se su uno c'è e sull'altro no, non si vedono.
6. Fatto. Da qui in poi non ci pensi più: resta salvato nel progetto.

> Come capire se ha funzionato, dopo aver installato: aggiungi un widget alla
> home. Se mostra dei numeri, siamo a posto. Se mostra «Apri BudgetBase» anche
> dopo aver aperto l'app e aspettato qualche secondo, torna al punto 4.

---

## Errori che vedrai, e cosa significano

| Messaggio | Cosa vuol dire | Rimedio |
|---|---|---|
| *A build only device cannot be used to run this target* | Hai premuto **▶** con **Any iOS Device** selezionato. Quella destinazione non è un telefono vero: serve solo ad **Archive** | Per provare: scegli il tuo iPhone o un simulatore. Per distribuire: non premere ▶, usa **Product → Archive** |
| **Archive** è grigio nel menu | La destinazione è un **simulatore** | Scegli **Any iOS Device (arm64)** |
| *The bundle version must be higher than…* | Hai riusato un numero di build già caricato | Alza il **Build** e rifai Archive |
| *Cannot find 'SceneDelegateProxy' in scope* | Xcode usa ancora la copia vecchia di Capacitor che tiene in cache (succede dopo un aggiornamento di Capacitor) | **Product → Clean Build Folder** (⇧⌘K), poi di nuovo ▶ o Archive |

---

# Parte 1 — Preparare il codice (Terminale)

Da fare **sempre**, prima di aprire Xcode, ogni volta che il codice è cambiato.

```bash
cd /Users/lollo/Desktop/Budget_Famiglia
npm run build:native && npx cap sync ios
```

> ⚠️ Se salti questo passaggio, Xcode compila l'app con il **JavaScript
> vecchio**: le modifiche sembrano non aver avuto effetto e si perdono ore a
> cercare un bug che non esiste. `xcodebuild` non copia da solo il codice web.

Deve finire con `Sync finished`. Se dà errore, fermati qui: non ha senso
proseguire.

---

# Parte 2 — Il numero di build

Apri il progetto:

```bash
open -a /Applications/Xcode.app /Users/lollo/Desktop/Budget_Famiglia/ios/App/App.xcodeproj
```

> Non cercare un file `.xcworkspace`: questo progetto non ce l'ha.

> ⚠️ `-a /Applications/Xcode.app` non è un dettaglio: sul Mac c'è anche
> **Xcode-beta** (in SamsungT9 → Applicazioni), e un archivio fatto con una beta
> l'App Store lo rifiuta. Archivia solo con l'Xcode delle Applicazioni del Mac.

1. Nella colonna di sinistra, in cima, l'icona blu **App** → cliccala.
2. Nella colonnina che compare ci sono due intestazioni: `PROJECT` e `TARGETS`.
   Clicca **App sotto TARGETS** (quello in basso).
   *Come capisci di aver cliccato giusto*: le linguette in alto diventano
   `General · Signing & Capabilities · … `. Se leggi solo
   `Info · Build Settings · Package Dependencies`, sei ancora su PROJECT.
3. Linguetta **General** → riquadro **Identity**.
4. **Version** resta `1.0` (cambia solo quando pubblichi una versione nuova
   sull'App Store). **Build**: mettici il numero successivo all'ultimo caricato.
5. Sempre sotto TARGETS clicca **BudgetWidgetExtension** e metti **lo stesso
   Build**. Xcode lo tiene separato per ogni target: se i due numeri non
   coincidono l'archivio si fa lo stesso, ma il caricamento viene respinto
   (`ITMS-90473`) quando ormai stai aspettando.

**Il Build va alzato a ogni caricamento, sempre.** È l'unico modo che ha App
Store Connect di distinguere due pacchetti. L'ultimo caricato è il `36`; il
`37` è già impostato in entrambi i target (3 ottobre), quindi per questo
caricamento non serve toccarlo. Dal prossimo si riparte da `38`.

---

# Parte 3 — Creare l'archivio

1. In alto nella barra, accanto a ▶ e ■, c'è `App › qualcosa`. Clicca sulla
   parte dopo il `›`.
2. Nel menu scegli **Any iOS Device (arm64)** — è in cima, sopra i simulatori.
3. Menu **Product → Archive**.
4. Qualche minuto. A fine lavoro si apre da sola la finestra **Organizer**
   (se non si apre: menu **Window → Organizer**).

---

# Parte 4 — Caricare su App Store Connect

Nella finestra **Organizer**:

1. A sinistra l'elenco degli archivi: il tuo è **il primo in alto**.
2. Pulsante **Distribute App** sulla destra.
3. Scegli **App Store Connect** (è la voce «TestFlight & App Store»: la build
   si può provare in TestFlight **e** mandare in revisione). **TestFlight
   Internal Only** solo per una build che non andrà mai sullo store; *Custom*
   non serve.
4. Avanti fino a **Upload**. Alla fine deve dire **Upload Successful**.

---

# Parte 5 — Far arrivare la build ai tester

Su [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → la tua app
→ linguetta **TestFlight**.

1. La build compare con accanto **In elaborazione**: aspetta, 5–30 minuti.
2. Quando la scritta sparisce, apri il gruppo di test (menu `Build iOS ⌄` →
   *Test esterno* o *Test interno* → il tuo gruppo).
3. Sezione **Build** → **`+`** → scegli la build nuova.

**I tester ricevono una notifica di aggiornamento in TestFlight**, e in TestFlight
trovano **Aggiorna** al posto di *Installa*. Non serve rifare inviti né
rimandare mail: chi è già nel gruppo resta nel gruppo per sempre.

### Serve di nuovo la revisione di Apple?

- **Gruppo interno**: mai. La build è disponibile appena finisce l'elaborazione.
- **Gruppo esterno**: solo la **prima build di una versione**. Finché resti su
  `1.0`, le build successive passano di solito senza attesa. Quando alzerai la
  Version a `1.1`, la prima build di quella versione tornerà in revisione.

---

# Riepilogo: cosa fare in base a cosa vuoi

### Provare l'app tu, adesso
Collega l'iPhone al Mac → destinazione **il tuo iPhone** → premi **▶**.
Nessun archivio, nessun caricamento. Dura 7 giorni, poi va rifatto.

### Aggiornare l'app degli altri
Parte 1 → alza il Build → Parte 3 → Parte 4 → Parte 5, punto 3.

### Aggiungere un tester nuovo
TestFlight → il gruppo → **Tester** → **`+`** → la sua email. Non serve una
build nuova: prende quella già assegnata al gruppo.

---

# Pubblicare un aggiornamento sull'App Store

L'app è sullo store dal 26 ottobre 2026 (versione 1.0, build 38). Un
aggiornamento è una **versione nuova** (1.1, 1.2…) con dentro una build nuova.

1. 🤖 Alzo la versione (`MARKETING_VERSION`, es. `1.1`) in **tutti e due** i
   target, App e BudgetWidget, insieme al numero di build. Il build sale
   sempre; la versione solo quando esce sullo store.
2. 👤 Parti 1, 3 e 4 di questa guida: archivio e caricamento.
3. 👤 App Store Connect → l'app → in alto a sinistra **«+»** accanto a «App
   iOS» → scrivi **1.1** → Crea.
4. 👤 Nella pagina della versione 1.1:
   - **Novità di questa versione**: le note in italiano e inglese (le preparo
     io);
   - **Build** → **Aggiungi build** → scegli quella nuova;
   - **Rilascio della versione**: «Rilascia automaticamente questa versione»
     (esce appena Apple approva), oppure «Rilascia manualmente» se vuoi
     scegliere tu il giorno;
   - facoltativo: **Rilascio graduale in 7 giorni**. Se esce un problema lo
     metti in pausa prima che arrivi a tutti.
5. 👤 **Aggiungi alla verifica** → **Invia alla revisione**. Di solito Apple
   risponde in 1-2 giorni.

**Gli utenti non devono toccare niente**: l'iPhone aggiorna le app da solo
(Impostazioni → App Store → «Aggiornamenti app», acceso di serie). Chi l'ha
spento vede l'aggiornamento nell'App Store. Non c'è modo di obbligare un
aggiornamento; se un giorno servirà, l'app può mostrare un avviso «C'è una
versione nuova» che porta allo store.

### Farlo fare a GitHub (facoltativo)

Con **fastlane** su GitHub Actions i passi 2-5 diventano un bottone: GitHub
compila su un Mac suo, firma, carica, crea la versione, la manda in revisione
e (se vuoi) la rilascia da sola all'approvazione. La revisione di Apple resta:
non si salta. Serve una **chiave API di App Store Connect** (Utenti e accessi →
Integrazioni → `+`), un file `.p8` che crei tu e metti nei *Secrets* di
GitHub. Nota: sul piano gratuito di GitHub un repository privato ha circa 200
minuti al mese su Mac, cioè 6-8 build.

---

# Cose che fanno perdere tempo

**Il tester deve aprire la mail di invito sull'iPhone**, non dal computer.

**Un tester esterno non deve iscriversi a niente.** Se finisce su una pagina
che chiede 99 $, è la pagina sbagliata (iscrizione al programma sviluppatori):
deve tornare al pulsante dentro la mail.

**Le mail di Supabase hanno un limite basso** (poche all'ora, e vale per tutto
il progetto): se stai provando reimpostazioni password a ripetizione, ti
bloccherà. Si risolve configurando un SMTP proprio.

**L'account demo non va condiviso fra più persone**: c'è un solo insieme di
dati dietro quelle credenziali e si sovrascrivono a vicenda.
