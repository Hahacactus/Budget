# Registro delle attività di trattamento

> Art. 30 par. 1 GDPR — documento interno del Titolare.
> **Non si invia a nessuno**: si esibisce se il Garante lo chiede (art. 30 par. 4).
> Va aggiornato quando cambia una finalità, un fornitore o una categoria di dati.
>
> Ultimo aggiornamento: **8 agosto 2026**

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
| **Responsabile protezione dati (DPO)** | non nominato — non ricorre nessuno dei casi obbligatori dell'art. 37 (non è autorità pubblica, non fa monitoraggio sistematico su larga scala, non tratta categorie particolari su larga scala) |
| **Rappresentante ex art. 27** | non necessario: il Titolare è stabilito nell'UE |

## B. Finalità del trattamento e basi giuridiche

| # | Finalità | Base giuridica |
|---|---|---|
| 1 | Creazione e gestione dell'account, autenticazione | art. 6.1.b — esecuzione del contratto |
| 2 | Erogazione delle funzioni dell'app (movimenti, budget, categorie, investimenti, scansione scontrini) | art. 6.1.b — esecuzione del contratto |
| 3 | Sincronizzazione multi-dispositivo e conservazione dei dati inseriti | art. 6.1.b |
| 4 | Condivisione selettiva fra utenti (funzione «Condivisione») | art. 6.1.a — consenso dell'utente, espresso attivando la condivisione |
| 5 | Sicurezza dell'infrastruttura, prevenzione abusi, log tecnici | art. 6.1.f — legittimo interesse a un servizio sicuro |
| 6 | Adempimento di obblighi di legge (richieste dell'Autorità, notifiche di violazione) | art. 6.1.c |

## C. Categorie di interessati

Utenti registrati del Servizio. Non sono previsti trattamenti di dati di
soggetti non registrati, salvo i dati tecnici di chi visita il sito pubblico.

⚠️ Un utente potrebbe inserire dati di terzi (es. il nome di una persona in una
nota, o uno scontrino intestato ad altri). I Termini lo vietano (§ 6) ma il
rischio non è azzerabile.

## D. Categorie di dati personali

| Categoria | Dettaglio |
|---|---|
| Identificativi | indirizzo email; **nome utente** scelto dall'utente (facoltativo) — conservato **in chiaro** perché l'unicità globale richiede che il server possa confrontarlo; leggibile da un altro utente autenticato solo cercandone il testo **esatto**, mai in elenco |
| Immagini identificative | **foto profilo** (facoltativa) — **cifrata end-to-end sul dispositivo**: la aprono i soli membri dei gruppi dell'utente, né il Titolare né Supabase possono visualizzarla |
| Credenziali | password, conservata solo come hash dal sistema di autenticazione — mai in chiaro, mai accessibile al Titolare |
| **Dati finanziari** | conti, movimenti (importo, data, descrizione, note), categorie, fornitori, budget, portafogli e operazioni di investimento |
| Immagini | fotografie di scontrini caricate dall'utente |
| Dati tecnici | indirizzo IP, data/ora di accesso, tipo di browser e dispositivo, log dell'infrastruttura |
| Dati di relazione | appartenenza a un gruppo di condivisione, permessi concessi e categorie/fornitori esclusi dalla condivisione |

**Categorie particolari (art. 9): non trattate deliberatamente.** L'OCR gira sul
dispositivo e il testo estratto è scelto dall'utente; i Termini vietano
l'inserimento di dati ex art. 9. Resta il rischio residuo che uno scontrino
(es. di farmacia) contenga informazioni deducibili sullo stato di salute:
l'immagine non viene analizzata né indicizzata dal Titolare.

**Dati biometrici: non trattati.** Face ID / Touch ID sono gestiti dal sistema
operativo; l'app riceve solo l'esito riuscito/non riuscito.

## E. Categorie di destinatari

| Destinatario | Ruolo | Cosa riceve |
|---|---|---|
| **Supabase** | responsabile (art. 28) | database, autenticazione, storage, realtime. Server UE (`eu-central-1`) |
| **Vercel** | responsabile (art. 28) | hosting, CDN, funzioni server. Tratta IP e log di accesso |
| **Apple / Google** | titolari autonomi | distribuzione dell'app. Non ricevono i dati dell'app |
| Twelve Data, EODHD, justETF, OpenFIGI | destinatari | **solo** il simbolo o ISIN cercato, inoltrato dal server. Nessun dato personale, nessun IP dell'utente (la chiamata parte dal proxy) |

Nessuna comunicazione a terzi per finalità di marketing. Nessuna vendita di
dati. Nessun tracciamento pubblicitario.

## F. Trasferimenti verso Paesi terzi

I dati dell'app risiedono nell'**Unione Europea**. Vercel e alcuni provider di
dati di mercato hanno sede negli Stati Uniti: il trasferimento avviene sulla
base delle **Clausole Contrattuali Standard** adottate dalla Commissione
europea, incorporate nei rispettivi DPA. Ai provider di mercato non vengono
trasferiti dati personali.

## G. Termini di conservazione

| Dato | Conservazione |
|---|---|
| Dati dell'account e contenuti | per tutta la durata dell'account |
| Tutto il precedente, dopo cancellazione | eliminato in cascata (`ON DELETE CASCADE` sulle FK a `auth.users`) |
| Backup automatici | breve periodo tecnico di ritenzione del fornitore |
| Log tecnici | secondo la ritenzione dell'infrastruttura |
| Nome utente e foto profilo | per tutta la durata dell'account; rimovibili in qualunque momento dalle impostazioni del profilo. La foto è conservata in due copie cifrate — una sotto la chiave personale, una per ciascun gruppo condiviso — entrambe eliminate in cascata con l'account |
| Sintesi per i widget iOS | **solo sul dispositivo**, mai trasmessa: numeri già aggregati in un'area condivisa con l'estensione. Cancellata all'uscita dall'account o rimuovendo l'app |

## H. Misure di sicurezza (descrizione generale, art. 30.1.g)

- **Isolamento per utente**: Row Level Security attiva su tutte le tabelle, con
  policy separate per select/insert/update/delete legate a `auth.uid()`. Nessuna
  policy per il ruolo anonimo.
- **Autenticazione**: password sottoposta a hash dal provider; controllo delle
  password già compromesse (HaveIBeenPwned in k-anonymity) su tutti i punti in
  cui si imposta una password.
- **Cifratura in transito**: HTTPS obbligatorio, nessun traffico in chiaro
  (`usesCleartextTraffic=false` su Android).
- **Immagini scontrino**: bucket privato con policy per-utente, mai pubblico.
- **Segreti**: chiavi server-side mai esposte al client, nessuna chiave nei
  bundle.
- **Superficie ridotta**: nessun tracciamento, nessuna analitica di terze parti,
  nessun permesso di sistema superfluo (su Android non è dichiarato nemmeno
  `CAMERA`).
- **Backup dispositivo disattivato** su Android (`allowBackup=false`) per non far
  uscire token di sessione e dati locali via backup Google.
- **Rate limiting** sugli endpoint pubblici di mercato.
- **Sicurezza applicativa**: security header e CSP, validazione dei redirect.

---

## Come si risponde a una richiesta di accesso (art. 15)

Termine: **1 mese**. In ordine di preferenza:

1. **Rimanda all'export dell'app.** Impostazioni → Esporta produce già movimenti,
   conti, categorie, budget e investimenti in un formato strutturato. Il
   Considerando 63 GDPR incoraggia esplicitamente l'accesso diretto tramite il
   servizio stesso. È la strada migliore: l'utente si serve da solo e tu non
   maneggi i dati finanziari di nessuno.
2. **Se non può accedere** (ha perso l'account, o chiede tutto per iscritto):
   `scripts/gdpr-export-user.sql` nel SQL Editor di Supabase, un uuid da
   sostituire, esce un JSON unico.
3. **Immagini scontrini**: non sono nel database. Storage → bucket `receipts` →
   cartella con l'uuid dell'utente.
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
