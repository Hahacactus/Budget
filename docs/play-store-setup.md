# Pubblicazione su Google Play — procedura

> Stato (4 novembre 2026): **non avviata**. Nessun account Play Console,
> nessuna chiave di firma. Il progetto Android compila, gira su un Galaxy A56,
> ha `applicationId app.budgetbase`, `targetSdk 36` e il solo permesso
> `INTERNET`. Sull'App Store l'app è uscita il 26 ottobre.
>
> 🤖 = lo fa Claude · 👤 = lo fai tu (account, pagamenti, chiavi e password
> restano tuoi).

## Costo

**25 USD una tantum** (~23 €), non annuale — a differenza dei 99 $/anno di Apple.
Si paga con carta alla creazione dell'account. Non c'è altro da pagare.

## Tempi reali

**Non si pubblica oggi.** Il vincolo non è tecnico: gli account personali aperti
dopo novembre 2023 devono prima far girare un **test chiuso con almeno 12 tester
iscritti, ininterrotto per 14 giorni**, e solo dopo possono chiedere l'accesso
alla produzione. Sommando verifica identità, test e revisione: **3-5 settimane**.

⚠️ Google ha già cambiato questa regola una volta: **verifica il numero e i
giorni esatti dentro la Console** quando ci arrivi, non fidarti di questo file.

Gli account **organizzazione** ne sono esenti, ma richiedono un numero D-U-N-S e
una società vera: per una persona fisica non è una strada.

---

## Fase 1 — Account (giorno 1)

1. **Intestatario: Alessio Filipetta**, come l'account Apple (deciso il 3
   ottobre): così privacy e termini restano giusti senza ritocchi. Il nome
   dello sviluppatore **è pubblico** sulla scheda Play.
2. Vai su `play.google.com/console`, accedi con l'account Google che vuoi
   legare per sempre a questa app, scegli **account personale**, paga i 25 $.
3. **Verifica identità**: documento + indirizzo. Richiede da poche ore a
   qualche giorno. Finché non passa non si pubblica niente.
4. **Email di contatto pubblica**: compare sulla scheda. Metti
   `support@budgetbase.it` (arriva nella tua Gmail), mai quella personale.

## Fase 2 — Chiave di firma (30 minuti, la fai TU)

La chiave firma ogni aggiornamento. Chi ce l'ha può pubblicare aggiornamenti a
tuo nome: la password la scegli tu e non deve passare da nessuna parte.

```bash
keytool -genkeypair -v \
  -keystore ~/Documents/budgetbase-upload.jks \
  -alias budgetbase-upload \
  -keyalg RSA -keysize 4096 -validity 10000 \
  -storetype PKCS12
```

Poi crea `android/keystore.properties` (già ignorato da git) con il **percorso
assoluto**:

```properties
storeFile=/Users/lollo/Documents/budgetbase-upload.jks
storePassword=<quella che hai scelto>
keyAlias=budgetbase-upload
keyPassword=<quella che hai scelto>
```

**Backup della chiave**: copia il `.jks` e le due password nel gestore di
password. Il file sta **fuori** dalla cartella del progetto di proposito.

> Attiva **Play App Signing** quando la Console te lo chiede (è il default):
> Google custodisce la chiave vera e questa diventa solo una "upload key",
> resettabile se la perdi. Senza, perdere il file = non poter più aggiornare
> l'app, mai.

## Fase 3 — Build firmata (10 minuti)

```bash
npm run build:native && npx cap sync android
```

```bash
cd android && JAVA_HOME="/Volumes/SamsungT9/Applicazioni/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew bundleRelease
```

Esce `android/app/build/outputs/bundle/release/app-release.aab` — è il file da
caricare (AAB, non APK: Play non accetta più gli APK per le app nuove).

⚠️ Il `java` di sistema è **Java 8** e non basta: serve il JDK 21 di Android
Studio, da cui la variabile `JAVA_HOME` qui sopra.

⚠️ Senza `npx cap sync android` carichi il JavaScript vecchio.

## Fase 4 — Prova su un telefono vero (mezza giornata) ⚠️

**Mai fatta.** È il rischio tecnico più concreto di tutta l'operazione: emulatore
e device reale divergono proprio dove quest'app lavora.

👤 Installa l'app sul Galaxy (`npm run apk`, poi `docs/android-sul-tuo-telefono.md`)
e verifica:

- [ ] **Fotocamera dal vivo** — la scansione usa `<input type=file capture>` e
      funziona solo perché il permesso `CAMERA` **non** è dichiarato. Su device
      reale è la prima cosa che può rompersi.
- [ ] **OCR ML Kit** su uno scontrino vero, non su uno screenshot
- [ ] **Sblocco biometrico** (impronta, non PIN)
- [ ] **Share sheet** dell'export Excel
- [ ] Login, sincronizzazione, uso offline con la rete spenta

## Fase 5 — Materiali della scheda

I **testi** si riusano da `app-store-listing.md` (IT + EN già pronti). Le
**immagini no**: servono formati Android.

| Cosa | Formato | Stato |
|---|---|---|
| Icona | 512×512 PNG | da esportare |
| Immagine in evidenza | **1024×500** — obbligatoria | **non esiste** |
| Screenshot telefono | 2-8, min 320 px lato corto | da catturare |
| Screenshot tablet 7" e 10" | facoltativi ma senza c'è la nota "non ottimizzata per tablet" | da catturare |
| Descrizione breve | 80 caratteri | riadatta da listing |
| Descrizione completa | 4000 caratteri | riusa da listing |

Screenshot dall'emulatore: `adb exec-out screencap -p > shot.png` (niente
cornice della finestra, stesso problema avuto su iOS).

## Fase 6 — Moduli della Console

- **Privacy policy URL** → `https://budgetbase.it/privacy`, obbligatorio.
- **Sito web** (Scheda dello Store → Dettagli di contatto) →
  `https://budgetbase.it`, ed eliminazione dell'account →
  `https://budgetbase.it/delete-account`.
- **Sicurezza dei dati** — deve combaciare con la privacy policy. Risposte
  (aggiornate il 3 ottobre 2026):
  - *L'app raccoglie o condivide dati?* **Sì**. *Cifrati in transito?* **Sì**.
    *L'utente può chiederne l'eliminazione?* **Sì** (in app e da
    `https://budgetbase.it/delete-account`).
  - **Informazioni personali → Indirizzo email**: raccolto, non condiviso,
    obbligatorio per l'account; scopo *Funzionalità dell'app* e *Gestione
    dell'account*.
  - **Informazioni personali → ID utente**: raccolto (identificativo
    dell'account e nome utente facoltativo, visibile ai membri dei gruppi);
    stessi scopi.
  - **Informazioni finanziarie → Altre informazioni finanziarie**: raccolte
    (importi e movimenti, cifrati end-to-end); scopo *Funzionalità
    dell'app*.
  - **Foto e video → Foto**: raccolte **solo** per la foto profilo e la foto
    del gruppo facoltative (cifrate end-to-end); scopo *Funzionalità dell'app*. ⚠️ Le
    foto degli **scontrini non escono dal telefono** dall'8 agosto: non vanno
    dichiarate.
  - **Info e prestazioni dell'app → Diagnostica** e **Dispositivo o altri ID**:
    raccolti da **Google ML Kit** (la lettura degli scontrini) per diagnostica e
    statistiche; non condivisi; **raccolta facoltativa** (dal 3 ottobre ML Kit
    parte solo se l'utente lo accetta alla prima scansione). Lo dice la [pagina di
    Google](https://developers.google.com/ml-kit/android-data-disclosure) e
    la privacy § 2.
  - **App → Altri contenuti generati dagli utenti**: descrizioni e note dei
    movimenti, nomi di categorie, fornitori e gruppi; scopo *Funzionalità
    dell'app*.
  - **Nessuna condivisione con terzi, nessuna pubblicità, nessun
    tracciamento.** Non dichiarare posizione, contatti, cronologia, messaggi,
    audio, salute, file.
- **Classificazione contenuti** — questionario IARC, si compila in 5 minuti.
- **Pubblico di destinazione** — **solo 18+** (i Termini chiedono 18 anni dal
  3 ottobre 2026). Non selezionare fasce di età infantili o scattano le regole
  Families, molto più severe.
- **Funzionalità finanziarie** — ⚠️ modulo dedicato. BudgetBase **non** presta
  denaro, non muove fondi, non tratta cripto: dichiara *nessuna funzionalità
  finanziaria*. Dichiararlo a caso attiva verifiche pesanti.
- **Annunci**: no. **App di notizie**: no. **App governativa**: no.

## Fase 7 — Test chiuso → produzione

🔴 **Paesi**: gli stessi esclusi su iOS (Cina, Regno Unito, Canada per ora,
Russia, Bielorussia, Turchia, Arabia Saudita, Vietnam, Indonesia). **Stati
Uniti solo con Play Age Signals**, l'equivalente di Google del controllo d'età
che su iOS fa `AgeRangePlugin.swift` (Texas SB2420 e seguenti): finché l'app
Android non lo usa, gli Stati Uniti restano esclusi anche loro.

1. Crea una release in **Test chiuso**, carica l'AAB.
2. Raccogli **12 persone** con account Google, iscrivile alla lista tester,
   falle **installare davvero** l'app (l'iscrizione da sola non conta).
3. Lascia correre **14 giorni pieni**. Se qualcuno si disiscrive e si scende
   sotto la soglia, il conteggio riparte.
4. Chiedi l'**accesso alla produzione**: Google fa una revisione manuale della
   scheda e del test.
5. Approvato → promuovi la release in produzione.

---

## Note che valgono soldi

- `applicationId app.budgetbase` **è immutabile dopo la prima pubblicazione**.
  Compare nell'URL della scheda. Ora è giusto: non toccarlo.
- `versionCode` va **incrementato a ogni caricamento**, anche per un test
  scartato. Ora è `1`. Play rifiuta un numero già usato, per sempre.
- Apple e Google sono revisioni indipendenti: quello che è successo su una
  non conta sull'altra.

---

## Pubblicare un aggiornamento (dopo la prima uscita)

Il test chiuso da 12 persone serve **solo per la prima uscita**: gli
aggiornamenti vanno dritti in produzione.

1. 🤖 Alzo `versionCode` (+1, sempre) e `versionName` (es. `1.1`) in
   `android/app/build.gradle`.
2. 👤 Fase 3 di questa guida: esce il nuovo `.aab`.
3. 👤 Play Console → **Test e rilascio → Produzione → Crea nuova release** →
   carica l'`.aab` → scrivi le **Note di rilascio** (IT ed EN, le preparo io)
   → **Avanti → Salva → Invia per la revisione**.
4. Google lo controlla in poche ore, a volte un paio di giorni. Poi parte da
   solo.
5. Facoltativo: **Rilascio graduale** (es. 20% degli utenti, poi 100%). Se
   esce un problema lo fermi prima che arrivi a tutti.

**Gli utenti non devono toccare niente**: Google Play aggiorna da sé le app
(di serie con il Wi-Fi). Chi ha spento gli aggiornamenti automatici lo vede
nell'elenco «Aggiornamenti disponibili» del Play Store.

### Farlo fare a GitHub (facoltativo)

Una volta preparato, i passi 2 e 3 li fa GitHub Actions: tu dai il via e
l'aggiornamento arriva da solo nella Console, già inviato in revisione.
Servono due cose che crei tu: un **account di servizio** Google con il
permesso di pubblicare (Play Console → Utenti e autorizzazioni), il cui file
`.json` va nei *Secrets* di GitHub, e la chiave di firma `.jks` con le sue
password, anche quella nei *Secrets*. Il resto (il workflow) lo scrivo io.

