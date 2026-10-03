# Registro delle attività di trattamento

> Art. 30 par. 1 GDPR — documento interno del Titolare.
> **Non si invia a nessuno**: si esibisce se il Garante lo chiede (art. 30 par. 4).
> Va aggiornato quando cambia una finalità, un fornitore o una categoria di dati.
>
> Ultimo aggiornamento: **3 ottobre 2026**

## Perché è obbligatorio qui

L'esenzione dell'art. 30 par. 5 (sotto i 250 dipendenti) **non si applica**: cade
quando ricorre anche **una sola** di queste condizioni, e qui ne ricorrono due.

1. Il trattamento **non è occasionale** — è continuativo per tutta la vita
   dell'account.
2. Può **presentare un rischio** per diritti e libertà — sono dati finanziari
   dettagliati, associati a una persona identificata.

---

## A. Titolare del trattamento

| | |
|---|---|
| **Titolare** | Lorenzo Filipetta, persona fisica residente in Italia |
| **Contatto** | vedi `LEGAL_EMAIL` in `src/components/legal/legal-meta.ts` |
| **Intestatario dell'account sviluppatore** | Alessio Filipetta (`LEGAL_PUBLISHER`): pubblica l'app sugli store, non è Titolare né responsabile e non accede ai dati degli utenti. Vede solo ciò che lo store mostra a chi pubblica (download, recensioni, rapporti di arresto raccolti da Apple/Google) |
| **Responsabile protezione dati (DPO)** | non nominato — non ricorre nessuno dei casi obbligatori dell'art. 37 |
| **Rappresentante ex art. 27** | non necessario: il Titolare è stabilito nell'UE |

## B. Finalità del trattamento e basi giuridiche

| # | Finalità | Base giuridica |
|---|---|---|
| 1 | Creazione e gestione dell'account, autenticazione | art. 6.1.b — esecuzione del contratto |
| 2 | Erogazione delle funzioni dell'app (movimenti, budget, categorie, scansione scontrini, notifiche) | art. 6.1.b — esecuzione del contratto |
| 3 | Sincronizzazione multi-dispositivo e conservazione dei dati inseriti | art. 6.1.b |
| 4 | Condivisione selettiva fra utenti (funzione «Condivisione») | art. 6.1.a — consenso dell'utente, espresso attivando la condivisione |
| 5 | Sicurezza dell'infrastruttura, prevenzione abusi, log tecnici | art. 6.1.f — legittimo interesse a un servizio sicuro |
| 6 | Adempimento di obblighi di legge (richieste dell'Autorità, notifiche di violazione) | art. 6.1.c |

## C. Categorie di interessati

Utenti dell'app, distribuita solo tramite App Store, Google Play, Microsoft Store e, per i Mac, dal sito: il Servizio
non esiste in versione web (la vecchia web app è chiusa dal 27 settembre 2026:
ogni suo indirizzo porta alla pagina dell'app). Il sito pubblico (privacy,
termini, cookie, download, cancellazione account) tratta solo i dati tecnici di
chi lo visita, un cookie tecnico per la lingua e, per chi reimposta la password
o conferma l'email dal browser, il cookie della sessione aperta dal link,
cancellato a operazione conclusa.

**Modalità «solo su questo dispositivo»** (app, senza account): nessun
trattamento da parte del Titolare. Nessun dato lascia il telefono.

**Età**: l'app è riservata a chi ha almeno 14 anni (età del consenso digitale,
art. 2-quinquies Codice Privacy); negli Stati Uniti e in India almeno 18,
dichiarati accettando i Termini. In India la legge (DPDP, dal 13 maggio 2027)
chiede il consenso verificato di un genitore per chi ha meno di 18 anni: da qui
la soglia. **Verifica solo dove una legge USA la impone** (Texas SB2420, poi
altri Stati): l'app chiede ad Apple la fascia d'età (Declared Age Range, store
USA e solo se iOS dice che per quella persona è richiesta) e non si apre a chi ha
meno di 18 anni. La fascia resta sul telefono: il Titolare non la riceve né la
conserva. Altrove nessuna verifica.

**Paesi**: esclusi Cina continentale, Regno Unito, Russia, Bielorussia, Turchia,
Arabia Saudita, Vietnam e Indonesia; Canada rimandato all'aggiornamento con le
nuove lingue.

⚠️ Un utente potrebbe inserire dati di terzi (es. il nome di una persona in una
nota). I Termini lo vietano (§ 6) ma il rischio non è azzerabile.

## D. Categorie di dati personali

**Cifratura end-to-end** (dall'agosto 2026): i contenuti si cifrano sul
dispositivo con chiavi legate alla password dell'utente, che il Titolare non
possiede. Il server conserva involucri illeggibili.

| Categoria | Dettaglio | Sul server |
|---|---|---|
| Identificativi | indirizzo email; **nome utente** facoltativo (unico, cercabile solo per testo esatto, mai in elenco) | **in chiaro** |
| Credenziali | password, solo come hash del sistema di autenticazione | hash |
| **Dati finanziari** | nomi di conti, categorie e fornitori; descrizioni e note; importi, saldi, budget, ricorrenti; portafogli, titoli e operazioni di chi li aveva inseriti prima che gli investimenti fossero nascosti (27 settembre) | **cifrati** |
| Struttura dei dati | data e tipo (entrata/uscita) dei movimenti, collegamenti fra righe (conto, categoria, fornitore), stati «verificato»/«pianificato», periodi dei budget, colori e icone | in chiaro |
| Memoria delle scansioni | impronta dell'esercente (P.IVA o nome) → categoria/conto scelti | impronta cifrata, collegamenti in chiaro |
| Immagini identificative | foto profilo e foto del gruppo, facoltative | **cifrate** |
| Dati di relazione | appartenenza ai gruppi, permessi, categorie/fornitori esclusi; **nome del gruppo** (scelta del Titolare: leggibile, dichiarato nella Privacy §8 con l'invito a non metterci dati personali) | in chiaro |
| Immagini degli scontrini | restano **sul dispositivo** e non si caricano. ⚠️ Nel bucket `receipts` restano **7 immagini di 2 utenti** caricate prima del cambio, **non cifrate** (conteggio del 27 settembre) | solo quelle 7 |
| Dati tecnici | indirizzo IP, data/ora, tipo di dispositivo, log dell'infrastruttura | in chiaro, nei log dei fornitori |

**Categorie particolari (art. 9): non trattate deliberatamente.** I Termini ne
vietano l'inserimento; resta il rischio che una categoria o una nota le riveli
(es. «Farmacia»). Nomi e note sono cifrati: il Titolare non li legge.

**Dati biometrici: non trattati.** Face ID / Touch ID li gestisce il sistema
operativo; l'app riceve solo l'esito.

**Solo sul dispositivo, mai trasmessi**: sintesi per i widget iOS, notifiche
programmate (il testo si compone sul telefono), lettura dello scontrino (Apple
Vision, ML Kit, Apple Intelligence sul telefono; ML Kit manda però a Google
dati di diagnostica, vedi E).

## E. Categorie di destinatari

| Destinatario | Ruolo | Cosa riceve |
|---|---|---|
| **Supabase** | responsabile (art. 28) | database, autenticazione (le email di servizio partono tramite Resend), realtime. Server a **Francoforte** (`eu-central-1`), piano gratuito |
| **Vercel** | responsabile (art. 28) | sito pubblico (solo documenti legali e informazioni sull'app) e funzioni server usate dall'app (eliminazione account; le quotazioni sono spente dal 27 settembre). Funzioni a **Francoforte** (`fra1`, `vercel.json`) dal primo deploy dopo il 27 settembre; prima a Washington (`iad1`). Tratta IP e log di accesso |
| **Resend** | responsabile (art. 28) | invio delle email di servizio (conferma account, reset password) da `noreply@budgetbase.it`, SMTP collegato a Supabase dal 30 settembre 2026. Invio da **Irlanda** (`eu-west-1`), tracciamento di aperture e clic spento. Riceve email del destinatario e testo del messaggio |
| Have I Been Pwned | destinatario | i primi 5 caratteri dell'hash SHA-1 della password, dal dispositivo, quando si imposta una password (k-anonymity). Né la password né l'email |
| jsDelivr (`cdn.jsdelivr.net`) | destinatario, solo dati tecnici | file di Tesseract (motore e modelli `ita`/`eng`): sempre nell'app per computer, sul telefono solo se l'OCR nativo fallisce. Riceve IP e user agent; l'immagine non esce |
| **Google (ML Kit)** | titolare autonomo, solo dati tecnici | su Android ML Kit invia a Google dispositivo, app, identificativo per installazione e prestazioni, per diagnostica; non disattivabile. Mai immagini né testo |
| **OVH** | responsabile (art. 28) | dominio e DNS; inoltro di `support@budgetbase.it` senza copia |
| **Google (Gmail)** | responsabile (art. 28) | casella del Titolare dove arrivano e restano le richieste di assistenza; le risposte partono via SMTP di Resend |
| **Apple / Google** | titolari autonomi | distribuzione dell'app; i backup del dispositivo (iCloud) seguono le impostazioni dell'utente |

Nessun servizio di analisi, crash reporting, monitoraggio o pubblicità.
Nessuna comunicazione a terzi per marketing, nessuna vendita di dati.

## F. Trasferimenti verso Paesi terzi

Database e funzioni server risiedono nell'**Unione Europea** (Francoforte).
Supabase, Vercel, Resend e Google sono società statunitensi: il trasferimento
eventuale (accessi e sub-responsabili fuori dall'UE) avviene sulla base delle
**Clausole Contrattuali Standard** incorporate nei loro DPA (Resend e Google
aderiscono anche al Data Privacy Framework UE-USA). I DPA di Supabase e
Vercel sono stati accettati prima del primo invio ad Apple, quello di Resend è
in vigore dall'apertura dell'account; le copie si scaricano dalle rispettive
dashboard.

## G. Termini di conservazione

| Dato | Conservazione |
|---|---|
| Dati dell'account e contenuti | per tutta la durata dell'account |
| Dopo la cancellazione dell'account | eliminati subito, in cascata (`ON DELETE CASCADE` sulle FK a `auth.users`); le immagini rimaste nel bucket si cancellano nella stessa richiesta |
| Copie su altri dispositivi | alla successiva connessione la sessione risulta revocata e l'app cancella la copia locale (così è scritto il codice; non ancora provato); un dispositivo che non si ricollega la conserva |
| Dati inseriti da altri membri nei conti altrui | appartengono al titolare del conto e restano con lui |
| Gruppi creati da chi elimina l'account | eliminati per tutti i membri (`groups.created_by` in cascata), che conservano i propri dati; verificato il 3 ottobre con una cancellazione simulata e annullata |
| Backup del fornitore | Supabase tiene fino a 7 backup giornalieri anche sul piano gratuito (non scaricabili): un dato cancellato può restarvi fino a 7 giorni |
| Log tecnici | Supabase 1 giorno (piano Free), Vercel 1 ora (Hobby) |
| Registri di invio delle email (Resend) | fino a 30 giorni |
| Richieste di assistenza | il tempo di gestirle, poi cancellate entro 12 mesi dalla chiusura |
| Account inattivi | nessun termine: restano finché l'utente non li elimina |
| Dati sul dispositivo | fino all'uscita dall'account (che li cancella) o alla disinstallazione; su iOS possono entrare nei backup iCloud dell'utente, su Android il backup è escluso, su Windows e Mac (app per computer) restano nella cartella dell'utente |

## H. Misure di sicurezza (descrizione generale, art. 30.1.g)

- **Cifratura end-to-end** dei contenuti (AES-256-GCM, chiavi derivate dalla
  password con PBKDF2-SHA256 600k); chiavi nel Keychain / Keystore / Credential Manager di Windows / Portachiavi del Mac, mai nelle
  preferenze dell'app. Condivisione con chiavi per conto e per gruppo, incartate
  per i soli membri (RSA-OAEP 3072).
- **Isolamento per utente**: Row Level Security su tutte le tabelle, policy
  separate per select/insert/update/delete legate a `auth.uid()`, nessuna policy
  per il ruolo anonimo. Verificato con attacchi simulati: un estraneo legge,
  modifica e cancella 0 righe altrui.
- **Autenticazione**: password sottoposta a hash dal fornitore; controllo delle
  password compromesse (HaveIBeenPwned, k-anonymity).
- **Cifratura in transito**: HTTPS obbligatorio (`usesCleartextTraffic=false`
  su Android).
- **Immagini scontrino** sul solo dispositivo; il bucket delle vecchie è privato
  e in sola lettura.
- **Segreti**: chiavi server mai esposte al client.
- **Superficie ridotta**: nessun tracciamento né analitica di terze parti,
  nessun permesso superfluo (su Android nemmeno `CAMERA`).
- **Backup Android disattivato** (`allowBackup=false`).
- **Rate limiting** sugli endpoint pubblici di mercato; security header e CSP.

## I. Accettazione dei Termini

Al primo avvio dell'app: «Continuando accetti i Termini e Privacy & Cookie»,
con i documenti apribili dentro l'app. Data e versione restano **sul
dispositivo** (`fv.welcome.consent`), non sul server. Chi si registra vale come
utente che ha già passato quella schermata.

---

## Come si risponde a una richiesta di accesso (art. 15)

Termine: **1 mese**. In ordine di preferenza:

1. **Rimanda all'export dell'app.** Impostazioni → Esporta produce movimenti,
   conti, categorie e budget in un formato strutturato e
   leggibile. Con la cifratura end-to-end è **l'unica via che dà dati in
   chiaro**: il Titolare non ha le chiavi. Il Considerando 63 GDPR incoraggia
   l'accesso diretto tramite il servizio stesso.
2. **Se non può accedere**: `scripts/gdpr-export-user.sql` nel SQL Editor di
   Supabase, con l'uuid dell'utente. Esce un JSON con email, nome utente, date e
   struttura; i contenuti sono **involucri cifrati** che solo l'app
   dell'utente apre, e va detto nella risposta.
3. **Immagini scontrini**: sono sul dispositivo dell'utente. Nel bucket
   `receipts` solo quelle caricate prima del cambio, nella cartella con il suo
   uuid.
4. **Informazioni su finalità, destinatari e conservazione**: rimanda alla
   Privacy Policy, è ammesso.

⚠️ **Verifica sempre che la richiesta arrivi dall'email registrata**
(art. 12 par. 6). Spedire lo storico finanziario alla persona sbagliata è a sua
volta una violazione di dati.

## Registro delle violazioni (art. 33 par. 5)

Obbligatorio **anche per le violazioni non notificate**: va documentato il fatto,
gli effetti e i provvedimenti presi, così da poter dimostrare la valutazione
fatta.

| Data | Cosa è successo | Dati e interessati coinvolti | Valutazione del rischio | Notificato al Garante? | Azioni |
|---|---|---|---|---|---|
| 12 ago 2026 | Difetto nella funzione che elenca i membri di un gruppo condiviso (`fv_group_members`): mancava il filtro sul gruppo richiesto, quindi restituiva le righe di appartenenza di **tutti** i gruppi. Rilevato dal Titolare grazie alla segnalazione di un tester, il giorno stesso | **Email**, id utente, ruolo e data di adesione degli utenti appartenenti a un gruppo. Interessati coinvolti: **2** (gli unici due utenti con un gruppo attivo; si sono visti reciprocamente l'indirizzo email). **Nessun dato finanziario**: verificato che le funzioni che espongono movimenti, conti, categorie, fornitori e portafogli filtrano correttamente e restituiscono 0 righe a un non-membro, anche disponendo dell'identificativo del gruppo — identificativo che peraltro la funzione difettosa non restituiva | **Rischio improbabile** (art. 33 par. 1): due soli interessati, entrambi in rapporto diretto col Titolare e reciprocamente noti; dato di contatto ordinario, nessuna categoria particolare, nessun dato finanziario, nessuna evidenza di accesso da parte di terzi | **No** — rischio improbabile per i diritti e le libertà. Documentato qui ai sensi dell'art. 33 par. 5 | Correzione applicata in produzione il giorno stesso (`supabase_group_members_scope_fix.sql`) e verificata: un membro riceve solo il proprio gruppo, un estraneo 0 righe. Riesaminate una per una tutte le altre funzioni di gruppo: nessuna presenta lo stesso difetto. Aggiunto un controllo sistematico da rieseguire a ogni modifica |
