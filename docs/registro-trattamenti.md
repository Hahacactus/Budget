# Registro delle attività di trattamento

> Art. 30 par. 1 GDPR — documento interno del Titolare.
> **Non si invia a nessuno**: si esibisce se il Garante lo chiede (art. 30 par. 4).
> Va aggiornato quando cambia una finalità, un fornitore o una categoria di dati.
> Le procedure (segnalazioni, richieste degli interessati, violazioni, pulizie
> periodiche) stanno in `docs/procedure-privacy.md`.
>
> Ultimo aggiornamento: **5 ottobre 2026** (sito su Cloudflare)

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
| **Intestatario degli account sviluppatore** | Alessio Filipetta (`LEGAL_PUBLISHER`), per Apple e, quando nasceranno, Google Play e Microsoft. Pubblica l'app e, verso gli store, ne concede la licenza **per conto del Titolare** (accordo scritto: `BudgetBase-Policy-TXT/accordo-distribuzione.md`, da firmare). Non è Titolare né responsabile e non accede ai dati degli utenti: vede solo ciò che lo store mostra a chi pubblica (download, recensioni, rapporti di arresto raccolti da Apple/Google) |
| **Responsabile protezione dati (DPO)** | non nominato — non ricorre nessuno dei casi obbligatori dell'art. 37 |
| **Rappresentante ex art. 27** | non necessario: il Titolare è stabilito nell'UE |

## B. Finalità del trattamento e basi giuridiche

| # | Finalità | Base giuridica |
|---|---|---|
| 1 | Creazione e gestione dell'account, autenticazione, email di servizio | art. 6.1.b — esecuzione del contratto |
| 2 | Erogazione delle funzioni dell'app (movimenti, budget, categorie, scansione scontrini, notifiche) | art. 6.1.b |
| 3 | Sincronizzazione multi-dispositivo e conservazione dei dati inseriti | art. 6.1.b |
| 4 | Condivisione selettiva fra utenti (funzione «Condivisione»), quando l'utente la attiva | art. 6.1.b |
| 5 | Sicurezza, prevenzione abusi, log tecnici, controllo delle password violate | art. 6.1.f — vedi il bilanciamento sotto |
| 6 | Assistenza (email a `support@budgetbase.it`) | art. 6.1.b; 6.1.c per l'esercizio dei diritti |
| 7 | Segnalazioni di nomi e foto nei gruppi (App Store 1.2) | art. 6.1.f |
| 8 | Prova dell'accettazione dei Termini (`terms_acceptances`) | art. 6.1.f |
| 9 | Telemetria di ML Kit su Android (Google titolare autonomo; l'app la abilita solo col sì) | art. 6.1.a + art. 122 Codice Privacy — consenso alla prima scansione, revocabile in Impostazioni |
| 10 | Adempimento di obblighi di legge (richieste dell'Autorità, notifiche di violazione) | art. 6.1.c |

### Bilanciamento del legittimo interesse (LIA, sintesi)

| Finalità | Interesse | Necessità | Bilanciamento |
|---|---|---|---|
| 5. Sicurezza | proteggere account e dati, impedire accessi e abusi | i log e i controlli sono il minimo per accorgersene | log brevi (1 ora–1 giorno), HIBP riceve 5 caratteri dell'hash, nessun profilo dell'utente: prevale l'interesse, che coincide con quello degli utenti |
| 7. Segnalazioni | tenere il Servizio libero da contenuti offensivi; regola degli store | senza registrare chi e cosa, la segnalazione non si può gestire | solo id, gruppo e ora; il segnalato non sa chi lo ha segnalato; cancellate entro 12 mesi |
| 8. Accettazione Termini | dimostrare il contratto e la versione accettata | la riga sul dispositivo si perde con la reinstallazione | solo id, versione e ora; si cancella con l'account |

Ci si oppone scrivendo a `support@budgetbase.it` (Privacy §3 e §10).

## C. Categorie di interessati

Utenti dell'app, distribuita solo tramite App Store, Google Play, Microsoft Store e, per i Mac, dal sito: il Servizio
non esiste in versione web (la vecchia web app è chiusa dal 27 settembre 2026:
ogni suo indirizzo porta alla pagina dell'app). Il sito pubblico (privacy,
termini, cookie, download, cancellazione account) tratta solo i dati tecnici di
chi lo visita, un cookie tecnico per la lingua e, per chi reimposta la password
o conferma l'email dal browser, il cookie della sessione aperta dal link,
cancellato a operazione conclusa (scade comunque dopo un'ora).

**Modalità «solo su questo dispositivo»** (app, senza account): nessun
trattamento da parte del Titolare: i dati inseriti non lasciano il telefono.
Restano le comunicazioni tecniche verso terzi (jsDelivr per Tesseract, ML Kit
su Android se accettato, aggiornamenti del Mac dal sito su Cloudflare), senza quei dati.

**Età**: **18 anni in ogni Paese** (dal 3 ottobre 2026, su parere legale: i 14
anni dell'art. 2-quinquies valgono per il consenso privacy, non per la capacità
di concludere un contratto). Dichiarati con la casella della registrazione;
App Store da portare a 18+. **Verifica solo dove una legge USA la impone** (Texas
SB2420, poi altri Stati): l'app chiede ad Apple la fascia d'età (Declared Age
Range, store USA e solo se iOS dice che per quella persona è richiesta) e non si
apre a chi ha meno di 18 anni. La fascia resta sul telefono.

**Paesi**: esclusi Cina continentale, Regno Unito, Russia, Bielorussia, Turchia,
Arabia Saudita, Vietnam e Indonesia; Canada rimandato al francese; USA esclusi
solo da Google Play. ⚠️ Il revisore consiglia un elenco di Paesi **verificati**
invece di «tutti meno alcuni» (matrice per Paese offerta da lui). India: il DPDP
Act entra in vigore nella sostanza a **maggio 2027**: revisione obbligatoria
prima di allora.

⚠️ Un utente potrebbe inserire dati di terzi (es. il nome di una persona in una
nota). I Termini lo vietano (§ 6) ma il rischio non è azzerabile.

## D. Categorie di dati personali

**Cifratura end-to-end** (dall'agosto 2026): i contenuti si cifrano sul
dispositivo con chiavi legate alla password dell'utente, che il Titolare non
possiede. Il server conserva involucri illeggibili.

| Categoria | Dettaglio | Sul server |
|---|---|---|
| Identificativi | indirizzo email (visibile ai membri dei propri gruppi); **nome utente** facoltativo (unico, cercabile solo per testo esatto, mai in elenco) | **in chiaro** |
| Credenziali | password, solo come hash del sistema di autenticazione | hash |
| **Dati finanziari** | nomi di conti, categorie e fornitori; descrizioni e note; importi, saldi, budget, ricorrenti; portafogli, titoli e operazioni di chi li aveva inseriti prima che gli investimenti fossero nascosti (27 settembre) | **cifrati** |
| Struttura dei dati | data e tipo (entrata/uscita) dei movimenti, collegamenti fra righe (conto, categoria, fornitore), stati «verificato»/«pianificato», periodi dei budget, colori e icone | in chiaro |
| Memoria delle scansioni | impronta dell'esercente (P.IVA o nome) → categoria/conto scelti | impronta cifrata, collegamenti in chiaro |
| Immagini identificative | foto profilo e foto del gruppo, facoltative | **cifrate** |
| Dati di relazione | appartenenza ai gruppi, permessi, categorie/fornitori esclusi; **nome del gruppo** (leggibile, dichiarato nella Privacy §8 con l'invito a non metterci dati personali) | in chiaro |
| Accettazione dei Termini | versione, ora del server, origine (`signup`/`update`), approvazione delle clausole 1341 | in chiaro (`terms_acceptances`) |
| Segnalazioni | chi segnala, chi è segnalato (o il gruppo), gruppo, ora, data di gestione | in chiaro (`content_reports`, nessun accesso dall'app) |
| Richieste di assistenza | email del mittente e testo | nella casella Gmail, non nel database |
| Immagini degli scontrini | restano **sul dispositivo** e non si caricano. Le 7 caricate prima del cambio sono state cancellate il 3 ottobre 2026: il bucket `receipts` è vuoto | nessuna |
| Dati tecnici | indirizzo IP, data/ora, tipo di dispositivo, log dell'infrastruttura | in chiaro, nei log dei fornitori |

**Categorie particolari (art. 9): non trattate deliberatamente.** I Termini ne
vietano l'inserimento; resta il rischio che una categoria o una nota le riveli
(es. «Farmacia»). Nomi e note sono cifrati: il Titolare non li legge.

**Dati biometrici: non trattati.** Face ID / Touch ID li gestisce il sistema
operativo; l'app riceve solo l'esito.

**Solo sul dispositivo, mai trasmessi**: sintesi per i widget iOS, notifiche
programmate (il testo si compone sul telefono), lettura dello scontrino (Apple
Vision, ML Kit, Apple Intelligence sul telefono; ML Kit, se accettato, manda a
Google dati di diagnostica, vedi E).

## E. Fornitori e destinatari (matrice)

| Fornitore (entità, Paese) | Ruolo | Dati | Finalità | Contratto | Dove / trasferimento | Conservazione |
|---|---|---|---|---|---|---|
| **Supabase** (Supabase Pte. Ltd., Singapore) | responsabile | tutti i dati dell'account, cifrati dove indicato in D | 1–4, 7, 8 | DPA accettato (SCC moduli 2 e 3), piano Free | progetto a Francoforte (`eu-central-1`); sub-responsabili anche USA → SCC | finché c'è l'account; log 1 giorno; **nessun backup automatico sul piano Free** (doc. Supabase, verificato il 3 ottobre) |
| **Resend** (Plus Five Five, Inc., USA) | responsabile | email destinatario, testo | 1, 6, 7 (avvisi segnalazioni) | DPA con l'accettazione dei termini (SCC modulo 2) + DPF | invio da Irlanda (`eu-west-1`); sub-responsabili USA | registri 30 giorni (piano Free) |
| **Cloudflare** (Cloudflare, Inc., USA) | responsabile | IP e dati tecnici delle richieste al sito, URL dei link email; DNS del dominio | 1, 5 | DPA self-serve, valido anche sul piano gratuito (SCC + DPF) | rete mondiale; sito statico, nessuna funzione con dati | nessun registro delle richieste attivato (dal 5 ottobre) |
| **OVH** (OVH SAS, Francia) | responsabile | registrazione del dominio, inoltro di `support@` | 6 | DPA nelle condizioni OVHcloud (da verificare nel pannello) | UE | nessuna copia dei messaggi |
| **Vercel** (Vercel Inc., USA) | responsabile **di fatto**, solo `budget-sooty-theta.vercel.app` | IP, log, token di sessione nelle eliminazioni dalle build di prova vecchie | 1 | 🟡 nessun DPA (Hobby): da mettere **in pausa** appena le build vecchie non servono | Francoforte (`fra1`) | log 1 ora (Hobby) |
| **Google (Gmail)** | fornitore della casella; termini consumer | email e testo delle richieste | 6 | 🟡 account Gmail personale: nessun accordo di trattamento. Valutare una casella OVH sul dominio | USA/mondo | entro 12 mesi dalla chiusura |
| **Have I Been Pwned** (Superlative Enterprises Pty Ltd, Australia) | titolare autonomo | 5 caratteri dell'hash, IP, user agent | 5 | nessuno (servizio pubblico) | Australia, server Azure USA | i suoi log fino a 31 giorni |
| **jsDelivr** (CDN) | titolare autonomo | dati tecnici della richiesta | 2 (file di Tesseract) | nessuno | rete mondiale | secondo la sua informativa |
| **Google (ML Kit)** | titolare autonomo | dispositivo, app, identificativo per installazione, prestazioni | 9 | termini ML Kit | USA | secondo Google |
| **Apple, Google, Microsoft** | titolari autonomi | download, account dello store, backup iCloud | distribuzione | contratti degli store | — | secondo loro |

Nessun servizio di analisi, crash reporting, monitoraggio o pubblicità.
Nessuna comunicazione a terzi per marketing, nessuna vendita di dati.
Revisione dei fornitori e dei loro sub-responsabili: una volta l'anno e a ogni
fornitore nuovo (`docs/procedure-privacy.md`).

## F. Trasferimenti verso Paesi terzi

Database e funzioni risiedono nell'**Unione Europea** (Francoforte). Le
garanzie per gli accessi da fuori: Supabase (Singapore) e i suoi sub-responsabili,
**SCC** del suo DPA; Resend, **SCC + Data Privacy Framework**; Google, DPF e i
suoi termini; Cloudflare, **SCC + DPF** del suo DPA; Vercel (solo il vecchio indirizzo), nessun DPA (vedi E). HIBP e jsDelivr ricevono
solo dati tecnici. Le copie dei DPA si scaricano dalle dashboard dei fornitori.

## G. Termini di conservazione

| Dato | Conservazione |
|---|---|
| Dati dell'account e contenuti | per tutta la durata dell'account |
| Dopo la cancellazione dell'account | eliminati subito, in cascata (`ON DELETE CASCADE` sulle FK a `auth.users`), comprese chiavi, profilo, accettazioni e segnalazioni; i file eventualmente rimasti nello Storage nella stessa richiesta |
| Backup del database | **nessuno**: il piano Free di Supabase non ha backup automatici (doc. ufficiale, 3 ottobre). Passando a Pro (7 giorni) va aggiornata la Privacy §7 |
| Copie su altri dispositivi | alla successiva connessione la sessione risulta revocata e l'app cancella la copia locale (così è scritto il codice; non ancora provato); un dispositivo che non si ricollega la conserva |
| Dati inseriti da altri membri nei conti altrui | appartengono al titolare del conto e restano con lui |
| Gruppi creati da chi elimina l'account | eliminati per tutti i membri (`groups.created_by` in cascata), che conservano i propri dati; verificato il 3 ottobre con una cancellazione simulata e annullata |
| Log tecnici | Supabase 1 giorno (piano Free); sito su Cloudflare senza registri; Vercel 1 ora finché resta acceso |
| Registri di invio delle email (Resend) | fino a 30 giorni |
| Richieste di assistenza | il tempo di gestirle, poi cancellate entro 12 mesi dalla chiusura |
| Segnalazioni | entro 12 mesi dalla gestione (pulizia in `docs/procedure-privacy.md`) |
| Accettazione dei Termini | finché c'è l'account |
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
- **Registri non modificabili**: `terms_acceptances` senza update/delete per gli
  utenti; `content_reports` scrivibile solo dalla funzione `fv_report_content`
  (membri dello stesso gruppo, massimo 10 al giorno), illeggibile dall'app.
- **Autenticazione**: password sottoposta a hash dal fornitore; controllo delle
  password compromesse (HaveIBeenPwned, k-anonymity).
- **Cifratura in transito**: HTTPS obbligatorio (`usesCleartextTraffic=false`
  su Android). Sul sito il cookie di sessione scade dopo un'ora.
- **Immagini scontrino** sul solo dispositivo.
- **Segreti**: chiavi server mai esposte al client; la chiave Resend per gli
  avvisi delle segnalazioni sta nel Vault di Supabase.
- **Superficie ridotta**: nessun tracciamento né analitica di terze parti
  (ML Kit solo col consenso e non avviato prima), nessun permesso superfluo (su
  Android nemmeno `CAMERA`).
- **Backup Android disattivato** (`allowBackup=false`).
- **Rate limiting** sugli endpoint pubblici di mercato; security header e CSP.

## I. Accettazione dei Termini

- **Con account**: due caselle obbligatorie nel modulo di registrazione (18 anni
  e Termini; approvazione specifica delle clausole §§ 6, 8, 12, 13, 14 ex artt.
  1341-1342 c.c.). La versione (`TERMS_VERSION` in `legal-meta.ts`) viaggia nei
  metadati di `signUp` e il trigger `fv_record_signup_terms` scrive la riga in
  `terms_acceptances` con l'ora del server, anche senza sessione.
- **Account già esistenti o Termini cambiati in modo sostanziale**: `TermsGate`
  chiede di nuovo le due caselle e scrive una riga `update`.
- **Senza account**: «Continuando confermi di avere almeno 18 anni, accetti i
  Termini e dichiari di aver letto l'informativa», al benvenuto; data e versione
  restano sul dispositivo (`fv.welcome.consent`).
- L'informativa privacy **non si accetta**: si dichiara di averla letta.

---

## Registro delle violazioni (art. 33 par. 5)

Obbligatorio **anche per le violazioni non notificate**: va documentato il fatto,
gli effetti e i provvedimenti presi, così da poter dimostrare la valutazione
fatta. Come si valuta e si notifica: `docs/procedure-privacy.md`.

| Data | Cosa è successo | Dati e interessati coinvolti | Valutazione del rischio | Notificato al Garante? | Azioni |
|---|---|---|---|---|---|
| 12 ago 2026 | Difetto nella funzione che elenca i membri di un gruppo condiviso (`fv_group_members`): mancava il filtro sul gruppo richiesto, quindi restituiva le righe di appartenenza di **tutti** i gruppi. Rilevato dal Titolare grazie alla segnalazione di un tester, il giorno stesso | **Email**, id utente, ruolo e data di adesione degli utenti appartenenti a un gruppo. Interessati coinvolti: **2** (gli unici due utenti con un gruppo attivo; si sono visti reciprocamente l'indirizzo email). **Nessun dato finanziario**: verificato che le funzioni che espongono movimenti, conti, categorie, fornitori e portafogli filtrano correttamente e restituiscono 0 righe a un non-membro, anche disponendo dell'identificativo del gruppo — identificativo che peraltro la funzione difettosa non restituiva | **Rischio improbabile** (art. 33 par. 1): due soli interessati, entrambi in rapporto diretto col Titolare e reciprocamente noti; dato di contatto ordinario, nessuna categoria particolare, nessun dato finanziario, nessuna evidenza di accesso da parte di terzi | **No** — rischio improbabile per i diritti e le libertà. Documentato qui ai sensi dell'art. 33 par. 5 | Correzione applicata in produzione il giorno stesso (`supabase_group_members_scope_fix.sql`) e verificata: un membro riceve solo il proprio gruppo, un estraneo 0 righe. Riesaminate una per una tutte le altre funzioni di gruppo: nessuna presenta lo stesso difetto. Aggiunto un controllo sistematico da rieseguire a ogni modifica |
