# Mettere BudgetBase su un telefono Android tuo

Guida per installare l'app su un **tuo** dispositivo, per provarla. Non è la
pubblicazione: per quella c'è `docs/play-store-setup.md`.

## L'account Google Play developer NON serve

I 25 $ una tantum servono a **pubblicare sul Play Store**, cioè a far comparire
l'app nella ricerca e a farla scaricare da estranei. Installare un'app che hai
compilato tu su un telefono che è tuo è sempre permesso e non costa niente:
Android lo chiama *sideload* ed è una funzione di sistema, non un'eccezione.

Quello che ottieni è una **build di debug**: identica nelle funzioni, firmata in
automatico con una chiave di prova che Android Studio genera da sé. Ecco perché
non serve né l'account né la chiave di firma vera (`keystore.properties`, oggi
assente di proposito).

---

## Prerequisiti

| Cosa | Stato al 10 agosto 2026 | Come controllare |
|---|---|---|
| Android **7.0 o più recente** sul telefono | da verificare sul tuo | Impostazioni → Informazioni sul telefono → Versione di Android |
| ~200 MB liberi sul telefono | da verificare | l'APK pesa 51 MB, installata occupa di più |
| Android Studio sul Mac | ✅ installato | `/Volumes/SamsungT9/Applicazioni/Android Studio.app` |
| JDK 21 | ✅ c'è dentro Android Studio | non serve installarlo a parte |
| Android SDK + `adb` | ✅ `~/Library/Android/sdk` | — |
| **Cavo USB dati** | da verificare | vedi sotto |

⚠️ **Il cavo è la trappola numero uno.** Molti cavi in dotazione ai
caricabatterie portano solo corrente e non dati: il telefono si carica, ma il
Mac non lo vede e `adb devices` resta vuoto. Se non compare niente, prima di
tutto **prova un altro cavo** — di solito è quello.

Il minimo Android 7.0 viene da `minSdkVersion = 24` in
`android/variables.gradle`: copre praticamente ogni telefono dal 2016 in poi.

---

## Passo 1 — Costruire l'APK sul Mac

Tre comandi, dalla cartella del progetto. **Vanno eseguiti in quest'ordine.**

```bash
cd /Users/lollo/Desktop/Budget_Famiglia && npm run build:native
```

Costruisce il sito dentro `out/`. Alla fine deve dire
`[build-native] OK → bundle statico in out/`.

```bash
cd /Users/lollo/Desktop/Budget_Famiglia && npx cap sync android
```

⚠️ **Non saltarlo mai.** È il passaggio che copia il JavaScript dentro il
progetto Android. Senza, Gradle ricompila l'involucro nativo attorno al codice
**vecchio**: l'app si installa, parte, e le tue modifiche sembrano non esserci.
È il modo più veloce per perdere un pomeriggio.

```bash
cd /Users/lollo/Desktop/Budget_Famiglia/android && JAVA_HOME="/Volumes/SamsungT9/Applicazioni/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleDebug
```

⚠️ **`JAVA_HOME` davanti al comando non è decorazione.** Il `java` di sistema su
questo Mac è la **versione 8**, e i plugin di Capacitor 8 pretendono la 21. Senza
quel prefisso la build fallisce con errori che parlano di versioni di classe e
non dicono qual è il vero problema.

Deve finire con `BUILD SUCCESSFUL`. La riga
`Unable to strip … libmlkit_google_ocr_pipeline.so` è **normale**: è la libreria
di riconoscimento testo di Google, non un errore.

Il file prodotto:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Passo 2 — Preparare il telefono (una volta sola)

Serve attivare le **Opzioni sviluppatore**, che Android tiene nascoste.

1. **Impostazioni → Informazioni sul telefono**
2. Trova **Numero build** e **toccalo 7 volte** di fila. Dopo il terzo tocco
   compare un conto alla rovescia («Mancano 4 passaggi…»), poi
   «Ora sei uno sviluppatore».
3. Se il telefono chiede il PIN, inseriscilo.

Dove sta «Numero build» cambia da marca a marca:

- **Google Pixel / Android puro**: Impostazioni → Informazioni sul telefono → *Numero build*
- **Samsung**: Impostazioni → Informazioni sul telefono → **Informazioni software** → *Numero build*
- **Xiaomi / Redmi / POCO**: Impostazioni → Informazioni sul telefono → tocca 7 volte *Versione HyperOS* (o *Versione MIUI*)

Poi attiva il debug:

4. Torna in **Impostazioni** e apri **Opzioni sviluppatore**:
   - **Pixel/Android puro**: Impostazioni → Sistema → Opzioni sviluppatore
   - **Samsung**: Impostazioni → in fondo alla lista, *Opzioni sviluppatore*
   - **Xiaomi**: Impostazioni → Impostazioni aggiuntive → Opzioni sviluppatore
5. Attiva **Debug USB**.
6. **Solo Xiaomi/Redmi/POCO**: attiva anche **Installa tramite USB**. Quella voce
   pretende un account Mi collegato e una SIM nel telefono, ed è una seccatura
   nota — se si rifiuta, salta al *Passo 5* (installazione senza cavo), che su
   questi telefoni funziona sempre.

---

## Passo 3 — Collegare e autorizzare il Mac

Collega il telefono al Mac col cavo, poi:

```bash
~/Library/Android/sdk/platform-tools/adb devices
```

Cosa può uscire:

- **`List of devices attached` e basta** → il Mac non vede il telefono. Nell'ordine:
  cambia cavo (vedi sopra), prova un'altra porta USB, e controlla che sul
  telefono la modalità USB non sia «Solo ricarica» (si cambia dalla notifica
  «Ricarica il dispositivo tramite USB» → scegli **Trasferimento file**).
- **`<numero>  unauthorized`** → guarda il telefono: c'è una finestra
  «Consentire il debug USB?». Metti la spunta su **Consenti sempre da questo
  computer** e tocca **Consenti**. Poi rilancia il comando.
- **`<numero>  device`** → è tutto pronto.

---

## Passo 4 — Installare

```bash
~/Library/Android/sdk/platform-tools/adb install -r /Users/lollo/Desktop/Budget_Famiglia/android/app/build/outputs/apk/debug/app-debug.apk
```

`-r` significa «sostituisci se c'è già»: è quello che userai a ogni giro
successivo, senza disinstallare niente.

Deve stampare `Success`. L'icona **BudgetBase** compare nel cassetto delle app.

---

## Passo 5 — Alternativa senza cavo

Se il cavo non c'è o Xiaomi fa i capricci, l'APK è un file normale: basta
portarlo sul telefono.

1. Carica `app-debug.apk` (51 MB) su **Google Drive**, oppure mandatelo per
   email o su WhatsApp a te stesso. *AirDrop non funziona verso Android.*
2. Sul telefono, scarica il file e **toccalo**.
3. Android dirà che l'app non può essere installata da quella fonte: tocca
   **Impostazioni** nell'avviso e attiva **Consenti da questa fonte** per
   l'app da cui stai aprendo il file (Drive, Gmail, File…). Poi torna indietro.
4. Può comparire **«App non sicura bloccata»** di Play Protect. È il messaggio
   standard per qualunque app non scaricata dal Play Store, non un difetto della
   nostra: tocca **Altri dettagli** → **Installa comunque**.

---

## Cosa provare per primo

Su Android queste tre cose **non sono mai state provate su un telefono vero**,
solo su emulatore — dove la fotocamera è finta e il sensore biometrico è
simulato. Sono quindi le prime da guardare:

1. **Scansione di uno scontrino** con la fotocamera dal vivo. L'app non chiede
   il permesso fotocamera **di proposito**: usa il selettore di sistema. Se
   chiedesse un permesso, è un difetto.
2. **Sblocco biometrico** (impronta / volto), che è dove finisce la chiave di
   cifratura.
3. **Esportazione in Excel** e la finestra di condivisione di Android.

---

## Rifare la build dopo una modifica

Sempre tutti e tre, sempre in quest'ordine:

```bash
cd /Users/lollo/Desktop/Budget_Famiglia && npm run build:native && npx cap sync android && cd android && JAVA_HOME="/Volumes/SamsungT9/Applicazioni/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew assembleDebug && ~/Library/Android/sdk/platform-tools/adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Per vedere gli errori dell'app mentre gira:

```bash
~/Library/Android/sdk/platform-tools/adb logcat | grep -i "capacitor\|budgetbase\|chromium"
```

---

## Trappole già pagate

- **`JAVA_HOME`**: il `java` di sistema è la 8. Ogni build Android vuole il
  prefisso col JDK 21 di Android Studio.
- **Centinaia di «Duplicate class»**: è `kotlin-stdlib-jdk7/-jdk8` tirato dalle
  dipendenze di test. L'esclusione va in `allprojects` del `build.gradle` di
  **root** — nel solo `:app` non basta.
- **Un cambio in `local.properties` che non ha effetto**: è il daemon Gradle che
  tiene in cache il percorso. `./gradlew --stop` e ricompila.
- **«App non installata»** dopo aver installato prima una versione firmata
  diversamente: Android non sovrascrive un'app con una firma diversa.
  Disinstalla e reinstalla. ⚠️ Vale anche al contrario: **il giorno in cui
  farai la build firmata per il Play Store, non si installerà sopra questa** —
  prima va disinstallata quella di debug, e con lei spariscono i dati tenuti
  solo sul telefono (in modalità «solo su questo dispositivo»).
- L'APK di debug è **debuggabile e non ottimizzata**: parte un filo più lenta e
  pesa di più. È giusto così per provarla; non è la build che si pubblica.

---

## Aggiornare senza cavo

### 1. Debug wireless — stessi comandi, niente cavo (Android 11+)

Accoppiamento **una volta sola**, poi il telefono si ricollega da solo ogni
volta che è sulla stessa rete Wi-Fi del Mac.

1. Telefono: **Opzioni sviluppatore → Debug wireless** → attiva.
2. Dentro, tocca **Accoppia dispositivo con codice di accoppiamento**. Compare
   un riquadro con un **codice a 6 cifre** e un **indirizzo IP:porta**.
3. Sul Mac, con quell'indirizzo:

   ```
   ~/Library/Android/sdk/platform-tools/adb pair 192.168.x.x:PORTA
   ```

   Chiede il codice: incollalo. Deve rispondere `Successfully paired`.

⚠️ **Le porte sono DUE e diverse.** Quella del riquadro di accoppiamento serve
solo per `adb pair` e cambia ogni volta. Per collegarsi si usa l'altra, quella
scritta nella schermata principale di *Debug wireless* sotto l'indirizzo IP:

```
~/Library/Android/sdk/platform-tools/adb connect 192.168.x.x:ALTRAPORTA
```

Da qui in poi `adb devices` e `adb install -r …` funzionano identici a col cavo.
Se dopo qualche ora `adb devices` è vuoto, basta ripetere il solo `adb connect`:
l'accoppiamento resta, non va rifatto.

### 2. Ricarica dal vivo — nessuna reinstallazione (il modo più comodo)

Punta il WebView dell'app al server di sviluppo del Mac: salvi un file e l'app
si aggiorna da sola. **Niente build, niente `adb install`.**

In un terminale:

```
npm run dev
```

In un altro:

```
npx cap run android -l --host 192.168.178.66 --port 3000
```

(l'IP è quello del Mac sulla rete: `ipconfig getifaddr en0`)

⚠️ **Vale per le modifiche al codice web, che sono la quasi totalità.** Un
plugin nuovo, un permesso, una modifica al manifest → serve comunque il giro
completo con `assembleDebug`.

⚠️ **Non è l'app vera.** In questa modalità gira il server di sviluppo
completo — con middleware e rotte `/api` — mentre il bundle nativo li esclude.
Ottimo per lavorare su schermate e grafica; **inaffidabile per provare accesso,
cifratura e notifiche**, che vanno verificate su un APK vero.

### 3. Consegna via aria, anche ad altre persone

Per mandare una build a qualcun altro senza cavi e senza account Play esiste
**Firebase App Distribution**: gratis, indipendente dal Play Store, il tester
riceve una notifica e installa da solo. Non è ancora stato configurato qui —
è la strada da prendere quando servirà far provare l'app a più persone, al
posto dei file su Drive.

---

## Mandare la build a qualcuno (WhatsApp, Drive, chiunque)

Un comando solo, dalla cartella del progetto:

```bash
npm run apk
```

Fa i tre passi nell'ordine giusto e mette **due file** sul Desktop:

| File | A cosa serve |
|---|---|
| `BudgetBase-<data>.apk` | Google Drive, cavo, qualunque cosa |
| `BudgetBase-<data>.apk.zip` | **WhatsApp** (ed è anche metà del peso) |

⚠️ **WhatsApp rifiuta gli `.apk`**, su ogni piattaforma e a qualunque
dimensione: blocca gli eseguibili (`.apk`, `.exe`, `.bat`) per sicurezza. Non
è un limite di peso, il file non parte proprio. Dentro uno zip passa, perché
l'estensione non si vede più — e per giunta si dimezza, da 52 a 26 MB.

**Chi lo riceve su Android**: apre lo zip (l'app *File* di sistema lo fa da
sé), tocca l'APK dentro, e all'avviso consente l'installazione da quella
fonte. Se compare **«App non sicura bloccata»** di Play Protect →
*Altri dettagli* → *Installa comunque*. È il messaggio standard per qualunque
app non presa dal Play Store.

### Se lo mandi spesso alle stesse persone

Caricalo **una volta** su Google Drive e manda il **link** su WhatsApp. Ai giri
successivi, su Drive: tasto destro sul file → **Gestisci versioni** → *Carica
nuova versione*. Il link resta **lo stesso per sempre**, e chi lo riceve scarica
sempre l'ultima. È il modo più vicino a un aggiornamento automatico senza
mettere mano al Play Store.

⚠️ Restano build di **debug**, firmate con la chiave di prova. Il giorno in cui
farai la build firmata per il Play Store non si installerà sopra queste:
Android non sovrascrive un'app con una firma diversa, va disinstallata prima.
