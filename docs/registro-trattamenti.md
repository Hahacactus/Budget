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
| **Intestatario degli account sviluppatore** | Alessio Filipetta (`LEGAL_PUBLISHER`), per Apple e, quando nasceranno, Google Play e Microsoft. Pubblica l'app e, verso gli store, ne concede la licenza **per conto del Titolare** (accordo scritto e firmato: `BudgetBase-Policy-TXT/accordo-distribuzione.md`). Non è Titolare né responsabile e non accede ai dati dell'app; dal 6 ottobre gestisce, come responsabile del trattamento (art. 28), le richieste sui dati personali che Lorenzo gli inoltra (§ E). Per il resto vede solo ciò che lo store mostra a chi pubblica (download, recensioni, rapporti di arresto raccolti da Apple/Google) |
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
| 5. Sicurezza | proteggere account e dati, impedire accessi e abusi | i log e i controlli sono il minimo per accorgersene | log brevi (1 ora–1 giorno), HIBP riceve 5 caratteri dell'hash dal sito (mai l'IP dell'utente), nessun profilo dell'utente: prevale l'interesse, che coincide con quello degli utenti |
| 7. Segnalazioni | tenere il Servizio libero da contenuti offensivi; regola degli store | senza registrare chi e cosa, la segnalazione non si può gestire; le foto sono cifrate, quindi senza la copia di chi segnala non si possono esaminare | solo id, gruppo e ora; la copia della foto (dal 6 ottobre) viaggia solo nell'email al Titolare, mai in una tabella, e l'email si cancella a segnalazione chiusa; il segnalato non sa chi lo ha segnalato; cancellate entro 12 mesi |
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
trattamento da parte del Titolare: l'app non trasmette i dati inseriti (possono
finire nei backup di sistema che l'utente ha attivato, iCloud o computer).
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
| Dati di relazione | appartenenza ai gruppi, permessi, categorie/fornitori esclusi; **nome del gruppo** (leggibile, dichiarato nella Privacy §8 con l'invito a non metterci dati personali). Dal 6 ottobre i membri non vedono più l'email degli altri (`fv_group_members` dà «#» + 6 caratteri dell'id) e la verifica del nome utente non dice di chi è (30 prove l'ora, `username_lookups`) | in chiaro |
| Accettazione dei Termini | versione, ora del server, origine (`signup`/`update`), approvazione delle clausole 1341 | in chiaro (`terms_acceptances`) |
| Segnalazioni | chi segnala, chi è segnalato (o il gruppo), gruppo, ora, data di gestione; per una foto, una copia decifrata come la vede chi segnala | in chiaro (`content_reports`, nessun accesso dall'app); la copia solo come allegato dell'email al Titolare (`fv_send_report_email`), mai salvata |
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
| **Supabase** (Supabase Pte. Ltd., Singapore) | responsabile | tutti i dati dell'account, cifrati dove indicato in D | 1–4, 7, 8 | DPA accettato (SCC moduli 2 e 3), piano Free | progetto a Francoforte (`eu-central-1`); sub-responsabili anche USA → SCC | finché c'è l'account; log: il Titolare li vede 1 giorno, Supabase li tiene secondo il DPA; **fino a 7 copie giornaliere tecniche** anche sul piano Free (FAQ Supabase, segnalata dal revisore il 6 ottobre), non accessibili al Titolare: i dati eliminati ne escono entro ~7 giorni |
| **Resend** (Plus Five Five, Inc., USA) | responsabile | email destinatario, testo, allegati (copia della foto segnalata) | 1, 6, 7 (avvisi segnalazioni) | DPA con l'accettazione dei termini (SCC modulo 2) + DPF | invio da Irlanda (`eu-west-1`), ma **conservazione negli USA** di messaggi e registri (pagina GDPR di Resend, verificata il 6 ottobre) | registri 30 giorni (piano Free) + fino a 7 giorni nei suoi backup; le email delle segnalazioni possono contenere la copia di una foto |
| **Cloudflare** (Cloudflare, Inc., USA) | responsabile | IP e dati tecnici delle richieste al sito, URL dei link email; DNS del dominio | 1, 5 | DPA self-serve, valido anche sul piano gratuito (SCC + DPF) | rete mondiale; sito statico; l'unica funzione con dati è l'inoltro a HIBP, che rifà la richiesta senza intestazioni dell'utente (`worker/index.mjs`, `pwnedRange`) e senza log (`observability` spento in `wrangler.jsonc`) | nessun registro delle richieste attivato (dal 5 ottobre) |
| **OVH** (OVH SAS, Francia) | responsabile | registrazione del dominio, inoltro di `support@` | 6 | DPA nelle condizioni OVHcloud (da verificare nel pannello) | UE | nessuna copia dei messaggi |
| **Alessio Filipetta** (persona fisica, Italia) | responsabile del trattamento (art. 28), addendum firmato all'accordo | richieste sui dati personali inoltrate da Lorenzo (email, testo, allegati); non le segnalazioni; nessun accesso al database né ai dati dell'app | 6 | addendum art. 28 firmato il 6 ottobre (`BudgetBase-Policy-TXT/addendum-richieste-privacy.md`); nessun sub-responsabile: la sua casella è una **Gmail personale**, dove Google è titolare autonomo (come per la Gmail di Lorenzo), dichiarato nella Privacy §5 e nell'addendum §4(d) | Italia; Gmail (USA/mondo) | entro 12 mesi dalla chiusura |
| **Google (Gmail)** | titolare autonomo (servizio consumer, nessun art. 28; dichiarato nella Privacy §5), per la casella di Lorenzo e per quella di Alessio | email e testo delle richieste | 6 | 🟡 account Gmail personale: nessun accordo di trattamento. Valutare una casella OVH sul dominio | USA/mondo | entro 12 mesi dalla chiusura |
| **Have I Been Pwned** (Superlative Enterprises Pty Ltd, Australia) | nessun dato personale | 5 caratteri dell'hash, chiesti dal Worker del sito (dal 6 ottobre): non riceve IP né user agent dell'utente | 5 | nessuno necessario (servizio pubblico, dati non personali) | Australia, server Azure USA | — |
| **jsDelivr** (Volentio JSD Limited, Regno Unito) | titolare autonomo | dati tecnici della richiesta | 2 (file di Tesseract) | nessuno (servizio pubblico) | Regno Unito (decisione di adeguatezza UE) e CDN di terzi | secondo la sua informativa |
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
suoi termini; Cloudflare, **SCC + DPF** del suo DPA. jsDelivr: Regno Unito,
decisione di adeguatezza. HIBP non riceve dati personali (passa dal Worker).
Vercel: vedi «Dismissione di Vercel» sotto.

### Accordi sul trattamento (DPA) applicabili — verificati il 7 ottobre 2026

| Fornitore | Documento e versione | Come si applica a BudgetBase | Garanzie trasferimento |
|---|---|---|---|
| Supabase | DPA «Version 1 — August 1, 2026», `supabase.com/legal/dpa` | parte dei Terms of Service accettati con l'account («supplements and forms part of the Supabase Terms of Service»); il testo non distingue i piani, vale quindi anche per il Free | SCC: «acceptance of the Agreement shall have the same effect as signing the SCCs» |
| Resend | DPA aggiornato al 31 dicembre 2025, `resend.com/legal/dpa` | vincolante con l'accettazione dei termini («upon Customer entering into the Agreement») | SCC UE, addendum UK, Svizzera; DPF |
| Cloudflare | Customer DPA versione 6.4 del 3 aprile 2026, `cloudflare.com/cloudflare-customer-dpa` | incorporato nel Self-Serve Subscription Agreement, § 6.1 («hereby incorporated by reference») | SCC UE/UK/CH; DPF |
| OVH (OVH SAS) | «Contratto per il trattamento dei dati», fra i documenti contrattuali OVHcloud Italia (`contract.eu.ovhapis.com/1.0/pdf/OVH_Data_Protection_Agreement-it.pdf`) | documento contrattuale applicabile ai servizi ordinati (dominio, inoltro email); i contratti accettati si vedono nel pannello OVH › Contratti | dati nell'UE |
| Google (Gmail di Lorenzo e di Alessio) | nessun DPA: Gmail per privati | Google titolare autonomo (Privacy § 5) | DPF |

I testi stanno ai link; la prova dell'accettazione è l'account attivo presso
ciascun fornitore. A ogni revisione annuale (`docs/procedure-privacy.md` § 5)
si riverifica la versione e si aggiorna questa tabella.

### Dismissione di Vercel

- **Cosa è stato**: hosting del sito e delle funzioni server fino al 5 ottobre
  2026 (piano Hobby, senza DPA). Non ha mai ospitato il database: trattava gli
  IP e i dati tecnici delle richieste.
- **Cosa resta**: il progetto `budget` (team `hahacactus-projects`) **in
  pausa**, che non serve e non registra più richieste; il codice e i log di
  compilazione delle vecchie versioni; i log di esecuzione, che il piano Hobby
  conserva 1 ora (quindi già scaduti), e le **variabili d'ambiente** delle
  vecchie funzioni: `SUPABASE_SERVICE_ROLE_KEY`, `EODHD_API_KEY`,
  `TWELVE_DATA_API_KEY` e le due chiavi pubbliche di Supabase. Nessuna serve
  più (l'account si elimina con una funzione del database).
- **Passo 1 (subito)**: togliere da Vercel tutte le variabili d'ambiente, a
  cominciare dalla chiave segreta di Supabase.
- **Passo 2 (quando la build nuova è sugli store)**: togliere da Supabase i
  Redirect URLs di `vercel.app`.
- **Passo 3 (eliminazione)**: quando sono scadute le build che usano
  `budget-sooty-theta.vercel.app` (TestFlight: 90 giorni dal caricamento
  dell'ultima; nessuna è mai stata sullo App Store), si **elimina il
  progetto**: con lui vanno via codice, log e impostazioni rimasti. Prima no,
  perché un altro potrebbe prendere quel nome e le vecchie build lo usano per
  le password salvate.
- Le versioni della privacy che citavano Vercel restano nella storia di git.

## G. Termini di conservazione

| Dato | Conservazione |
|---|---|
| Dati dell'account e contenuti | per tutta la durata dell'account |
| Dopo la cancellazione dell'account | eliminati subito, in cascata (`ON DELETE CASCADE` sulle FK a `auth.users`), comprese chiavi, profilo, accettazioni e segnalazioni; i file eventualmente rimasti nello Storage nella stessa richiesta |
| Backup del database | il Titolare non ne ha di ripristinabili; Supabase può tenere fino a 7 copie giornaliere tecniche anche sul piano Free (FAQ ufficiale): dichiarato nella Privacy §7 e nella pagina di cancellazione dal 6 ottobre, senza indicare un termine (Supabase non ne pubblica; il Titolare ha scelto di non chiederlo, 7 ottobre) |
| Copie su altri dispositivi | alla successiva connessione la sessione risulta revocata e l'app cancella la copia locale (così è scritto il codice; non ancora provato); un dispositivo che non si ricollega la conserva |
| Dati inseriti da altri membri nei conti altrui | appartengono al titolare del conto e restano con lui |
| Gruppi creati da chi elimina l'account | eliminati per tutti i membri (`groups.created_by` in cascata), che conservano i propri dati; verificato il 3 ottobre con una cancellazione simulata e annullata |
| Log tecnici | Supabase: 1 giorno visibile al Titolare, poi secondo il DPA; sito su Cloudflare senza registri attivati (Cloudflare tratta i dati tecnici secondo il suo DPA) |
| Registri di invio delle email (Resend) | fino a 30 giorni + 7 nei backup di Resend |
| Richieste di assistenza | il tempo di gestirle, poi cancellate entro 12 mesi dalla chiusura |
| Segnalazioni | entro 12 mesi dalla gestione (pulizia in `docs/procedure-privacy.md`); l'email con la copia della foto si cancella dalla casella a segnalazione chiusa |
| Accettazione dei Termini | finché c'è l'account |
| Account inattivi | nessun termine: restano finché l'utente non li elimina |
| Dati sul dispositivo | fino all'uscita dall'account (che li cancella) o alla disinstallazione; su iOS possono entrare nei backup iCloud dell'utente, su Android il backup è escluso, su Windows e Mac (app per computer) restano nella cartella dell'utente |

## DSA (nota interna, 6 ottobre 2026)

I gruppi sono chiusi (ingresso solo con codice, persone scelte, numero finito):
secondo il considerando 14 del Regolamento (UE) 2022/2065 non c'è diffusione al
pubblico, quindi BudgetBase **non è una piattaforma online** ai fini del DSA
(parere del revisore, audit finale). Restano le regole degli store (Apple 1.2).
Da rivalutare se diventano pubblici profili, gruppi, ricerche o contenuti.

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
- **Senza account** (dal 6 ottobre): le stesse due caselle in `TermsGate`, prima
  di usare l'app; versione, ora e approvazione delle clausole restano sul
  dispositivo (`familyvault.terms.local`). Il benvenuto non vale più come
  accettazione: dice solo che i Termini verranno chiesti.
- **Chi non accetta** una versione nuova: dalla stessa finestra esporta i dati
  (Excel) ed elimina l'account o i dati del dispositivo, senza scrivere.
- **Versione**: `TERMS_VERSION` (oggi 2026-10-06) è mostrata in cima ai Termini;
  il testo di ogni versione è archiviato in `docs/termini-archivio/` con
  l'impronta SHA-256.
- L'informativa privacy **non si accetta**: si dichiara di averla letta.

---

## Registro delle violazioni (art. 33 par. 5)

Obbligatorio **anche per le violazioni non notificate**: va documentato il fatto,
gli effetti e i provvedimenti presi, così da poter dimostrare la valutazione
fatta. Come si valuta e si notifica: `docs/procedure-privacy.md`.

| Data | Cosa è successo | Dati e interessati coinvolti | Valutazione del rischio | Notificato al Garante? | Azioni |
|---|---|---|---|---|---|
| 12 ago 2026 | Difetto nella funzione che elenca i membri di un gruppo condiviso (`fv_group_members`): mancava il filtro sul gruppo richiesto, quindi restituiva le righe di appartenenza di **tutti** i gruppi. Rilevato dal Titolare grazie alla segnalazione di un tester, il giorno stesso | **Email**, id utente, ruolo e data di adesione degli utenti appartenenti a un gruppo. Interessati coinvolti: **2** (gli unici due utenti con un gruppo attivo; si sono visti reciprocamente l'indirizzo email). **Nessun dato finanziario**: verificato che le funzioni che espongono movimenti, conti, categorie, fornitori e portafogli filtrano correttamente e restituiscono 0 righe a un non-membro, anche disponendo dell'identificativo del gruppo — identificativo che peraltro la funzione difettosa non restituiva | **Rischio improbabile** (art. 33 par. 1): due soli interessati, entrambi in rapporto diretto col Titolare e reciprocamente noti; dato di contatto ordinario, nessuna categoria particolare, nessun dato finanziario, nessuna evidenza di accesso da parte di terzi | **No** — rischio improbabile per i diritti e le libertà. Documentato qui ai sensi dell'art. 33 par. 5 | Correzione applicata in produzione il giorno stesso (`supabase_group_members_scope_fix.sql`) e verificata: un membro riceve solo il proprio gruppo, un estraneo 0 righe. Riesaminate una per una tutte le altre funzioni di gruppo: nessuna presenta lo stesso difetto. Aggiunto un controllo sistematico da rieseguire a ogni modifica |
