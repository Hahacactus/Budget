import * as React from "react";
import {
  LEGAL_EMAIL,
  LEGAL_CONTROLLER,
  LEGAL_PUBLISHER,
  type LegalLocale,
} from "./legal-meta";

// Corpo della Privacy Policy (contenuto `.legal-prose`), condiviso tra la pagina
// web pubblica e il viewer legale in-app. Riceve solo la lingua; il wrapper
// (titolo/data/intro) è fornito da chi lo renderizza.
export function PrivacyBody({ locale }: { locale: LegalLocale }) {
  return locale === "en" ? <PrivacyEn /> : <PrivacyIt />;
}

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

function PrivacyIt() {
  return (
    <>
      <h2>1. Titolare del trattamento</h2>
      <p>
        BudgetBase è un progetto personale, senza scopo di lucro, gestito da{" "}
        <strong>{LEGAL_CONTROLLER}</strong>, persona fisica residente in Italia
        («il Titolare»). Per qualsiasi questione relativa ai dati personali è
        possibile contattare il Titolare all’indirizzo {mail}.
      </p>
      {LEGAL_PUBLISHER && (
        <p>
          L’app è pubblicata sugli store digitali tramite l’account sviluppatore
          intestato a <strong>{LEGAL_PUBLISHER}</strong>, che compare come
          fornitore sulla scheda dello store e, sulla base di un accordo scritto
          con il Titolare, concede la licenza d’uso dell’app (Termini, §§ 2 e
          11).{" "}
          <strong>
            L’intestatario dell’account non è Titolare del trattamento, non
            accede ai dati inseriti nell’app e non ne determina finalità o
            mezzi
          </strong>
          . Gestisce però, come responsabile del trattamento per conto del
          Titolare (art. 28 GDPR, con un accordo scritto), le richieste sui
          dati personali che il Titolare gli inoltra (§ 10); il Titolare resta
          responsabile della risposta.
        </p>
      )}

      <h2>2. Tipologie di dati trattati</h2>
      <ul>
        <li>
          <strong>Dati di registrazione:</strong> indirizzo email e password. La
          password è conservata come impronta crittografica (hash) dal sistema
          di autenticazione; il Titolare non vi ha mai accesso in chiaro.
        </li>
        <li>
          <strong>Dati inseriti dall’utente nell’app:</strong> conti, categorie,
          fornitori, movimenti (importi, date, descrizioni e note) e budget
          pianificati. Le immagini degli scontrini restano sul dispositivo (§ 9).
        </li>
        <li>
          <strong>Dati di condivisione (funzione «Condivisione»):</strong> se
          l’utente crea o si unisce a un gruppo, i dati dei conti che
          <strong> sceglie espressamente</strong> di condividere diventano
          visibili agli altri membri del gruppo (vedi § 8).
        </li>
        <li>
          <strong>Dati tecnici e di navigazione:</strong> indirizzo IP, data e
          ora di accesso, tipo di dispositivo e sistema operativo, e log tecnici generati
          automaticamente dall’infrastruttura, per finalità di sicurezza e
          funzionamento del servizio.
        </li>
        <li>
          <strong>Richieste di assistenza e segnalazioni:</strong> se scrivi a{" "}
          {mail}, l’indirizzo da cui scrivi e il contenuto del messaggio; se
          segnali un nome o una foto in un gruppo, chi segnala, chi è segnalato,
          il gruppo, l’ora e, per una foto, una copia della foto (§ 8).
        </li>
        <li>
          <strong>Accettazione dei Termini:</strong> per chi ha un account, la
          versione dei Termini accettata, l’ora e se l’accettazione è avvenuta
          alla registrazione o dopo un aggiornamento; senza account, la stessa
          informazione resta soltanto sul dispositivo.
        </li>
        <li>
          <strong>Cookie tecnici e archiviazione locale:</strong> come descritto
          nella Cookie Policy.
        </li>
      </ul>
      <p>
        <strong>Scansione scontrini (OCR):</strong> il riconoscimento ottico del
        testo avviene <strong>interamente sul dispositivo</strong> dell’utente —
        tramite Apple Vision su iPhone e iPad e, su Android, ML Kit di Google se
        l’utente lo accetta; altrimenti (e sempre nell’app per computer) tramite
        un motore OCR incluso nell’app (Tesseract), i cui file — il motore e i
        modelli delle lingue — sono scaricati come file statici dalla rete
        pubblica <strong>jsDelivr</strong>, che riceve i dati tecnici della
        richiesta (per esempio indirizzo IP, browser o sistema, file richiesto e
        ora) e li tratta secondo la propria informativa (§ 5). L’immagine dello
        scontrino <strong>non</strong> viene trasmessa a server di terzi per
        l’elaborazione del testo.
      </p>
      <p>
        <strong>ML Kit su Android, solo con il consenso.</strong> Alla prima
        scansione l’app chiede se usare ML Kit; la scelta si cambia in
        Impostazioni › Scansione scontrini. Se l’utente accetta, ML Kit salva sul
        telefono un identificativo per installazione e{" "}
        <strong>invia a Google</strong> dati tecnici di diagnostica e d’uso
        della funzione: produttore, modello e sistema operativo del dispositivo,
        nome e versione dell’app, l’identificativo per installazione (non
        pensato per riconoscere la persona o il dispositivo), configurazione e
        misure di prestazione. <strong>Non</strong> comprende le immagini né il
        testo degli scontrini. Google li tratta come titolare autonomo, per
        misurare, mantenere e migliorare ML Kit e prevenirne gli abusi, secondo
        le proprie condizioni. Senza consenso ML Kit non si avvia e la lettura
        la fa Tesseract. La scelta, con la data e la versione del testo
        mostrato, resta registrata sul telefono.
      </p>
      <p>
        <strong>Apple Intelligence.</strong> Sugli iPhone
        con Apple Intelligence, il nome del negozio e il tipo di spesa si
        ricavano anche con il modello linguistico di Apple che funziona{" "}
        <strong>sul dispositivo</strong>: anche il testo dello scontrino resta
        sul telefono. Si può disattivare in Impostazioni › Scansione scontrini.
        Per pre-compilare le scansioni successive, l’app può memorizzare
        l’associazione tra l’<strong>identità dell’esercente</strong> (partita
        IVA o nome) e la categoria/conto scelti al salvataggio: questi dati
        restano nel tuo account e sono sincronizzati come gli altri movimenti,
        e <strong>non</strong> includono l’immagine dello scontrino.
      </p>
      <p>
        <strong>Sblocco biometrico (Face ID / Touch ID):</strong> se attivato,
        la verifica biometrica è gestita <strong>dal sistema operativo</strong>{" "}
        del dispositivo. L’app riceve unicamente l’esito (riuscito/non
        riuscito) e <strong>non tratta né conserva</strong> alcun dato
        biometrico.
      </p>
      <p>
        <strong>Widget e scorciatoia Siri (iOS):</strong> se aggiungi un widget
        alla schermata Home o di blocco, l’app deposita sul{" "}
        <strong>solo dispositivo</strong>, in un’area condivisa con il widget,
        una piccola sintesi <strong>già calcolata</strong> di ciò che il widget
        mostra: spesa e budget del mese, saldo dei conti e gli ultimi movimenti.
        Contiene soltanto importi e nomi visibili nel widget — nessun
        identificativo, nessuna nota, nessun documento — e{" "}
        <strong>non viene trasmessa a nessun server</strong>. Si aggiorna
        all’apertura dell’app e viene <strong>cancellata all’uscita</strong>{" "}
        dall’account. Se scegli un widget della schermata di blocco, i dati che
        mostra sono per loro natura visibili senza sbloccare il telefono.
        La scorciatoia Siri «aggiungi una spesa» non registra nulla da sola:
        apre l’app con il modulo precompilato. Il riconoscimento vocale è
        gestito dal sistema operativo secondo le regole di Apple.
      </p>
      <p>
        <strong>Nome utente e foto profilo (facoltativi):</strong> puoi
        scegliere un <strong>nome utente</strong> e una{" "}
        <strong>foto profilo</strong> per farti riconoscere dagli altri membri
        di un gruppo condiviso. Sono entrambi facoltativi: senza, agli altri
        membri compare un’etichetta neutra (per esempio «#a1b2c3»), mai il tuo
        indirizzo email. Le due informazioni sono trattate in modo{" "}
        <strong>diverso</strong>, ed è bene saperlo prima di sceglierle. Il{" "}
        <strong>nome utente è conservato in chiaro</strong> sui server del
        responsabile (Supabase) e il Titolare può quindi leggerlo: è il modo in
        cui l’app verifica oggi che nessun altro utente stia già usando lo
        stesso nome. Non esiste una ricerca dei profili né un elenco dei nomi
        utente, e la tua email non compare agli altri utenti. L’unica verifica possibile è quella usata mentre si
        sceglie il nome: dice se un nome è libero o occupato, non a chi
        appartiene né altro, ed è limitata a 30 prove l’ora; chi conosce già un
        nome può quindi sapere soltanto che è in uso. La{" "}
        <strong>foto profilo è cifrata end-to-end sul tuo dispositivo</strong>{" "}
        prima di essere trasmessa: possono aprirla soltanto i membri dei gruppi
        di cui fai parte, e <strong>né il Titolare né il responsabile
        dell’hosting sono in grado di visualizzarla</strong>, salvo la copia
        che un membro invia segnalandola (§ 8). Puoi rimuovere in
        qualunque momento nome e foto dalle impostazioni del profilo.
      </p>
      <p>
        <strong>Password e gestore password di sistema:</strong> nell’app
        nativa le credenziali di accesso possono essere salvate — previa
        conferma dell’utente — nel <strong>gestore password del sistema
        operativo</strong> (app Password / Portachiavi iCloud), associate al
        dominio dell’app, esattamente come per qualunque sito o app. La
        gestione, la sincronizzazione e la protezione di tali credenziali sono
        interamente a carico del sistema operativo e dell’account Apple
        dell’utente; il Titolare non vi ha accesso.
      </p>

      <h2>3. Finalità del trattamento e basi giuridiche</h2>
      <p>
        I dati sono trattati esclusivamente per le finalità di seguito indicate,
        ai sensi dell’art. 6 del GDPR:
      </p>
      <ul>
        <li>
          <strong>Erogazione del servizio</strong> (creazione account,
          salvataggio e visualizzazione dei dati, sincronizzazione tra i
          dispositivi dell’utente, condivisione con un gruppo quando richiesta
          dall’utente, email di servizio): esecuzione del servizio richiesto /
          misure precontrattuali (art. 6, par. 1, lett. b GDPR).
        </li>
        <li>
          <strong>Assistenza</strong> (risposta alle richieste scritte a{" "}
          {mail}): esecuzione del servizio (lett. b) e, per le richieste
          sull’esercizio dei diritti, obbligo di legge (lett. c).
        </li>
        <li>
          <strong>Sicurezza e prevenzione degli abusi</strong> (log di sistema,
          controllo delle password violate, limiti alle richieste): legittimo
          interesse del Titolare (lett. f) a proteggere gli account e i dati
          degli utenti, a impedire accessi illeciti e abusi e a mantenere il
          Servizio funzionante.
        </li>
        <li>
          <strong>Gestione delle segnalazioni</strong> nei gruppi: legittimo
          interesse (lett. f) a tenere il Servizio libero da contenuti offensivi
          o ingannevoli e a rispettare le regole degli store.
        </li>
        <li>
          <strong>Prova dell’accettazione dei Termini:</strong> legittimo
          interesse (lett. f) a poter dimostrare la conclusione del contratto e
          la versione accettata.
        </li>
        <li>
          <strong>Telemetria di ML Kit su Android:</strong> consenso
          dell’utente (lett. a, e art. 122 del Codice Privacy), revocabile in
          qualsiasi momento dalle Impostazioni.
        </li>
        <li>
          <strong>Adempimento di obblighi di legge</strong> eventualmente
          applicabili: art. 6, par. 1, lett. c GDPR.
        </li>
      </ul>
      <p>
        Ci si può opporre in ogni momento ai trattamenti basati sul legittimo
        interesse, scrivendo a {mail} (§ 10).
      </p>
      <p>
        <strong>Dati necessari e facoltativi.</strong> Nessuna legge obbliga a
        fornire dati. Email e password servono a creare un account: senza, si
        può usare l’app soltanto nella modalità senza account (§ 9). I dati
        inseriti nell’app li sceglie l’utente e servono alle funzioni che li
        usano. Nome utente, foto profilo, condivisione, foto degli scontrini e
        consenso a ML Kit sono facoltativi: senza, la funzione corrispondente
        non è disponibile o funziona in modo ridotto, e il resto dell’app
        funziona normalmente.
      </p>
      <p>
        <strong>
          Nessun dato viene trattato per finalità di marketing, pubblicità o
          profilazione commerciale.
        </strong>
      </p>

      <h2>4. Modalità del trattamento e sicurezza</h2>
      <p>
        I dati sono trattati con strumenti informatici, adottando misure di
        sicurezza adeguate al rischio, tra cui: connessione cifrata (HTTPS/TLS),
        isolamento dei dati per singolo utente tramite regole a livello di
        database (Row Level Security — RLS), protezione delle password tramite
        hashing crittografico, intestazioni di sicurezza HTTP (security headers)
        e accessi limitati ai soli sistemi necessari. L’app nativa consente
        inoltre un <strong>blocco biometrico opzionale</strong> come ulteriore
        protezione locale dell’accesso.
      </p>
      <p>
        <strong>Controllo delle password violate.</strong> Quando l’utente crea,
        cambia o reimposta la password, l’app verifica che non compaia tra
        quelle già finite in violazioni note, tramite il servizio{" "}
        <strong>Have I Been Pwned</strong> (Pwned Passwords). Al servizio
        vengono inviati soltanto i <strong>primi 5 caratteri
        dell’impronta</strong> (hash SHA-1) della password: mai la password, né
        l’impronta intera, né l’indirizzo email. La richiesta passa dal sito di
        BudgetBase (Cloudflare, § 5), che la rifà a nome proprio: il servizio,
        gestito da Superlative Enterprises Pty Ltd (Australia), vede arrivare
        la richiesta dalla rete di Cloudflare, con l’indicazione che viene dal
        sito di BudgetBase, e{" "}
        <strong>non riceve l’indirizzo IP, il browser né altre informazioni
        del dispositivo dell’utente</strong>, che il sito non inoltra e non
        registra. Quei 5 caratteri, comuni a centinaia di password diverse,
        non permettono di risalire né alla password né alla persona.
      </p>
      <p>
        <strong>Cifratura end-to-end.</strong> Con un account, i contenuti
        vengono cifrati <strong>sul dispositivo</strong> prima di essere
        trasmessi, con chiavi legate alla password dell’utente che il Titolare
        non possiede: nomi di conti, categorie e fornitori, descrizioni e note,
        tutti gli importi e i saldi, i budget, i movimenti ricorrenti, la foto
        profilo e la foto dei gruppi (con l’eccezione della copia inviata con
        una segnalazione, § 8). Restano invece leggibili sui server, perché servono al
        funzionamento del servizio: l’indirizzo email e il nome utente, la data
        e il tipo (entrata o uscita) dei movimenti, i collegamenti fra i dati (a
        quale conto, categoria e fornitore appartiene un movimento), il nome dei
        gruppi, l’appartenenza ai gruppi con i relativi permessi e i log
        tecnici.
      </p>

      <h2>5. Fornitori e destinatari dei dati</h2>
      <p>
        <strong>Responsabili del trattamento.</strong> Trattano i dati per conto
        del Titolare, sulla base di un accordo ai sensi dell’art. 28 GDPR:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> (Supabase Pte. Ltd., Singapore) — database,
          autenticazione, archiviazione e sincronizzazione in tempo reale dei
          dati dell’app; il progetto è ospitato nell’Unione Europea
          (Francoforte).
        </li>
        <li>
          <strong>Resend</strong> (Plus Five Five, Inc., USA) — invio, da
          noreply@budgetbase.it e tramite server nell’Unione Europea (Irlanda),
          delle email di servizio (conferma dell’account e reimpostazione della
          password), delle risposte alle richieste di assistenza e degli avvisi
          di segnalazione al Titolare; riceve l’indirizzo del destinatario, il
          testo del messaggio e gli eventuali allegati (la copia di una foto
          segnalata, § 8). L’invio parte dall’Irlanda, ma Resend{" "}
          <strong>conserva negli USA</strong> il contenuto dei messaggi e i
          registri di invio, per i tempi del § 7.
        </li>
        <li>
          <strong>Cloudflare</strong> (Cloudflare, Inc., USA) — ospita il sito
          budgetbase.it (pagine pubbliche, pagine dove arrivano i link delle
          email, aggiornamenti dell’app per Mac, inoltro del controllo delle
          password violate) e ne gestisce i DNS; tratta l’indirizzo IP e i dati
          tecnici delle richieste. Il Titolare non attiva registri delle
          richieste.
        </li>
        <li>
          <strong>OVH</strong> (OVH SAS, Francia) — registrazione del dominio
          budgetbase.it e inoltro dei messaggi scritti a {LEGAL_EMAIL}, senza
          conservarne copia.
        </li>
      </ul>
      <p>
        <strong>Casella dell’assistenza.</strong> I messaggi scritti a{" "}
        {LEGAL_EMAIL} arrivano in una casella <strong>Gmail</strong> del
        Titolare, dove restano per i tempi del § 7.{" "}
        {LEGAL_PUBLISHER
          ? `Il Titolare inoltra le richieste sui dati personali ad ${LEGAL_PUBLISHER}, che le gestisce come responsabile del trattamento (§ 1) e le conserva nella propria casella, anch’essa Gmail, per gli stessi tempi. `
          : null}
        Gmail è un servizio per
        privati, senza un accordo ai sensi dell’art. 28 GDPR: per entrambe le
        caselle Google non è un responsabile, ma tratta i messaggi come
        titolare autonomo,
        secondo le condizioni e l’informativa di Gmail (per esempio per la
        sicurezza e i filtri antispam).
      </p>
      <p>
        <strong>Titolari autonomi.</strong> Ricevono dati tecnici per finalità
        proprie, secondo le rispettive informative:{" "}
        <strong>jsDelivr</strong> (Volentio JSD Limited, Regno Unito, file del
        motore OCR, § 2; distribuisce i file tramite reti di terzi),{" "}
        <strong>Google</strong> per ML Kit su Android, solo con il consenso (§
        2), e <strong>Apple, Google e Microsoft</strong> come gestori degli
        store, per lo scaricamento dell’app e i dati del loro account.
      </p>

      <h2>6. Trasferimenti di dati extra-UE</h2>
      <p>
        I dati dell’app sono conservati nell’Unione Europea (Supabase,
        Francoforte), ma alcuni fornitori hanno sede fuori dall’Unione e possono
        accedervi, anche tramite i propri sub-responsabili:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> (Singapore) e i suoi sub-responsabili:
          Clausole Contrattuali Standard (SCC) della Commissione europea,
          incluse nel suo accordo sul trattamento dei dati;
        </li>
        <li>
          <strong>Resend</strong> (USA, dove conserva messaggi e registri):
          Clausole Contrattuali Standard e adesione al Data Privacy Framework
          UE-USA;
        </li>
        <li>
          <strong>Cloudflare</strong> (USA): il sito è servito dalla sua rete
          mondiale; Clausole Contrattuali Standard incluse nel suo accordo sul
          trattamento dei dati e Data Privacy Framework UE-USA;
        </li>
        <li>
          <strong>Google</strong> (Gmail; ML Kit su Android): le garanzie
          indicate nelle condizioni di Google, che aderisce al Data Privacy
          Framework UE-USA;
        </li>
        <li>
          <strong>jsDelivr</strong> (Regno Unito, rete mondiale): riceve i dati
          tecnici delle richieste come titolare autonomo; il Regno Unito
          beneficia di una decisione di adeguatezza della Commissione europea.
          Have I Been Pwned (Australia) non riceve dati personali (§ 4).
        </li>
      </ul>
      <p>
        Una copia delle garanzie si può chiedere a {mail}. Chi usa l’app da
        fuori dall’Unione Europea sappia che il database dell’app, con i suoi
        dati, si trova nell’Unione Europea; le email inviate dal Servizio sono
        invece conservate da Resend negli USA (§ 5).
      </p>

      <h2>7. Periodo di conservazione</h2>
      <p>
        I dati dell’account sono conservati finché l’account esiste.
        Eliminandolo, i dati vengono cancellati <strong>subito</strong> dal
        database. Supabase, però, può conservare fino a{" "}
        <strong>sette copie giornaliere</strong> del database, che possono
        quindi contenere ancora i dati eliminati finché non vengono sostituite;
        Supabase non indica un termine preciso. Con il piano attuale il Titolare non può consultarle né
        usarle per ripristinare dati (lo potrebbe fare solo passando a un piano
        a pagamento). Restano inoltre per un tempo limitato:
      </p>
      <ul>
        <li>
          i <strong>log tecnici</strong> dell’infrastruttura (Supabase), che il
          Titolare consulta per un giorno e che Supabase conserva e cancella
          secondo il proprio accordo sul trattamento dei dati;
        </li>
        <li>
          le <strong>email inviate e i loro registri</strong> (destinatario,
          testo, allegati ed esito): fino a 30 giorni, più fino a 7 giorni
          nelle copie di sicurezza, presso Resend negli USA;
        </li>
        <li>
          i <strong>dati tecnici delle richieste al sito</strong> (Cloudflare):
          il Titolare non attiva registri; Cloudflare li tratta per il tempo
          previsto dal proprio accordo sul trattamento dei dati, per la
          sicurezza e il funzionamento della rete;
        </li>
        <li>
          le <strong>richieste di assistenza</strong>: il tempo necessario a
          gestirle, poi cancellate entro 12 mesi dalla chiusura, anche dalla
          casella di chi le ha gestite per conto del Titolare (§ 5);
        </li>
        <li>
          le <strong>segnalazioni</strong>: cancellate entro 12 mesi dalla loro
          gestione, e subito se chi segnala o chi è segnalato elimina l’account;
          l’email con la copia di una foto segnalata è cancellata dalla casella
          dell’assistenza alla chiusura della segnalazione;
        </li>
        <li>
          la <strong>registrazione dell’accettazione dei Termini</strong>:
          finché esiste l’account.
        </li>
      </ul>
      <p>
        Questi sono i tempi che il Titolare imposta o conosce. I fornitori che
        trattano dati come titolari autonomi (§ 5) li conservano secondo le
        proprie politiche. Restano salvi eventuali obblighi di legge.
      </p>

      <h2>8. Condivisione tra utenti (funzione «Condivisione»)</h2>
      <p>
        L’utente può creare un gruppo o unirsi a uno tramite un codice di invito
        e decidere, in autonomia, quali <strong>conti</strong>{" "}
        rendere visibili agli altri membri, con permesso di sola lettura o di
        modifica, potendo inoltre escludere singole categorie e singoli
        fornitori (insieme ai relativi movimenti). Solo i dati
        <strong> espressamente condivisi</strong> diventano visibili agli altri
        membri; tutto il resto rimane privato. Con il permesso di modifica gli
        altri membri vedono anche i nomi delle categorie e dei fornitori che
        possono assegnare ai movimenti di quel conto, tranne quelli esclusi;
        possono aggiungere, modificare ed eliminare movimenti e movimenti
        ricorrenti di quel conto, e creare nuove categorie e nuovi fornitori,
        che entrano nei dati del titolare del conto. Le occorrenze dei movimenti
        ricorrenti di un conto condiviso possono essere registrate
        dall’app di qualunque membro con permesso di modifica, anche quando il
        titolare non la apre. La condivisione è{" "}
        <strong>revocabile in qualsiasi momento</strong> e ciascun utente resta
        titolare dei propri dati. Invitando altre persone in un gruppo, l’utente
        è responsabile di farlo nel rispetto della loro riservatezza.
      </p>
      <p>
        <strong>Il nome del gruppo non è cifrato</strong>: lo vedono tutti i
        membri ed è leggibile sui server. Si consiglia di non inserirvi
        informazioni personali o delicate. I membri di un gruppo{" "}
        <strong>non vedono l’indirizzo email</strong> degli altri membri: ne
        vedono il nome utente e la foto profilo, se scelti, altrimenti
        un’etichetta neutra.
      </p>
      <p>
        <strong>Segnalazioni.</strong> Ogni membro può segnalare dall’app il
        nome utente o la foto di un altro membro, o il nome o la foto del
        gruppo (Termini, § 6). La segnalazione registra chi segnala, chi è
        segnalato, il gruppo e l’ora; il Titolare ne riceve avviso per email,
        con il nome utente e il nome del gruppo, che sono già leggibili sui
        server. Chi viene segnalato non è informato di chi l’ha segnalato.
      </p>
      <p>
        <strong>Copia della foto segnalata.</strong> Le foto sono cifrate e il
        Titolare non può vederle. Per questo, quando si segnala una foto,
        l’app di chi segnala, che la vede già, ne invia una copia insieme alla
        segnalazione, come chiarisce il messaggio di conferma. La copia
        viaggia come allegato dell’email al Titolare: non viene salvata nel
        database di BudgetBase e la legge solo il Titolare, che cancella
        l’email dalla propria casella alla chiusura della segnalazione. Come
        ogni email, resta però per un tempo limitato presso Resend (§§ 5 e 7:
        fino a 30 giorni più 7 nei backup, negli USA). Base giuridica:
        il legittimo interesse a gestire le segnalazioni (§ 3).
      </p>
      <p>
        <strong>Se un membro elimina il proprio account</strong>, le sue
        condivisioni cessano per tutti. Se quel membro aveva{" "}
        <strong>creato il gruppo</strong>, il gruppo viene eliminato per tutti i
        membri: ciascuno conserva i propri dati, ma le condivisioni fatte in
        quel gruppo terminano. I dati condivisi da altri non vengono salvati in
        modo permanente nell’app dei membri; resta soltanto ciò che un membro
        abbia esportato o copiato per conto suo.
      </p>

      <h2>9. App nativa, archiviazione locale e sincronizzazione</h2>
      <p>
        <strong>Modalità «solo su questo dispositivo».</strong> All’avvio l’app
        nativa permette di scegliere di usarla <strong>senza creare un
        account</strong>. In questa modalità <strong>BudgetBase non trasmette i
        dati che l’utente inserisce</strong>: non viene raccolto alcun
        indirizzo email, non viene creato alcun account e il Titolare non
        riceve, non conserva e non può vedere nulla di ciò che l’utente
        inserisce. Restano soltanto le comunicazioni tecniche descritte negli
        altri paragrafi, che non contengono quei dati: lo scaricamento dei file
        di Tesseract da jsDelivr, la telemetria di ML Kit su Android se
        accettata e, nell’app per Mac scaricata dal sito, la richiesta degli
        aggiornamenti. Per i dati dell’app le sezioni precedenti non trovano
        applicazione; restano validi i paragrafi su OCR, sblocco biometrico e
        comunicazioni tecniche.
      </p>
      <p>
        La contropartita è che BudgetBase non ne fa copie: i dati non si
        sincronizzano fra dispositivi, non sono condivisibili e il Titolare{" "}
        <strong>non può recuperarli</strong> se l’app viene disinstallata o il
        dispositivo viene perso; restano soltanto le esportazioni e gli
        eventuali backup del sistema operativo (vedi sotto). Si raccomanda
        l’esportazione periodica.
      </p>
      <p>
        <strong>Modalità con account.</strong> I dati sono salvati{" "}
        <strong>localmente sul dispositivo</strong> (per il funzionamento
        offline) e sincronizzati con il cloud (Supabase) quando il dispositivo è
        online, con aggiornamento in tempo reale tra i dispositivi dell’utente.
        Alcune preferenze operative (ad es. conto attivo, lingua, impostazioni
        dell’interfaccia e stato del tutorial) sono salvate sul dispositivo.
        Disinstallando l’app o cancellando i dati dell’applicazione, la copia
        locale viene rimossa dal dispositivo.
      </p>
      <p>
        <strong>Immagini degli scontrini: restano sempre sul dispositivo.</strong>{" "}
        Anche usando un account, le fotografie degli scontrini{" "}
        <strong>non vengono caricate sui nostri server</strong> — né in modalità
        locale né in modalità sincronizzata. Sono la categoria di dati più
        rivelatrice trattata dall’app e non sono necessarie al funzionamento dei
        report: il Titolare ha scelto di non riceverle affatto. Ne consegue che
        una fotografia scattata su un dispositivo non compare sugli altri e si
        perde reinstallando l’app, salvo il ripristino da un backup di sistema; il movimento a cui è associata, invece, si
        sincronizza normalmente.
      </p>
      <p>
        <strong>Backup del dispositivo.</strong> Su iPhone e iPad ciò che l’app
        conserva sul dispositivo — le fotografie degli scontrini, le chiavi che
        aprono i dati cifrati e, nella modalità senza account, tutti i dati
        inseriti — può essere incluso nei backup del sistema (iCloud o
        computer), secondo le impostazioni che l’utente sceglie sul proprio
        dispositivo. Questi backup sono gestiti da Apple e dall’account
        dell’utente; il Titolare non vi ha accesso. Su Android l’app è esclusa
        dal backup del sistema. Nell’app per computer (Windows e Mac) questi dati restano nella cartella
        dell’utente sul computer e le chiavi nella Gestione credenziali di
        Windows o nel Portachiavi del Mac, e possono finire nei backup che
        l’utente configura sul computer. L’app per Mac scaricata dal sito, all’avvio,
        chiede al sito di BudgetBase se esiste una versione nuova: la richiesta
        non contiene dati dell’utente, solo, come ogni collegamento, l’indirizzo
        IP. Eliminare l’app o i suoi dati non cancella i backup già fatti dal
        sistema: per toglierli si eliminano quei backup dalle impostazioni del
        dispositivo o del computer.
      </p>

      <h2>10. Diritti dell’interessato</h2>
      <p>Ai sensi degli artt. 15–22 del GDPR, l’utente ha il diritto di:</p>
      <ul>
        <li>
          <strong>Accesso</strong> — ottenere conferma del trattamento e una
          copia dei dati che lo riguardano.
        </li>
        <li>
          <strong>Rettifica</strong> — richiedere la correzione di dati inesatti
          o incompleti.
        </li>
        <li>
          <strong>Cancellazione («diritto all’oblio»)</strong> — richiedere
          l’eliminazione dei dati al verificarsi di determinate condizioni.
        </li>
        <li>
          <strong>Limitazione</strong> e <strong>Opposizione</strong> — nei casi
          previsti, anche rispetto ai trattamenti basati sul legittimo
          interesse.
        </li>
        <li>
          <strong>Portabilità</strong> — ricevere i propri dati in formato
          strutturato e machine-readable.
        </li>
        <li>
          <strong>Revoca del consenso</strong> — ove il trattamento si fondi sul
          consenso, revocarlo in qualsiasi momento senza pregiudizio per la
          liceità del trattamento precedente.
        </li>
      </ul>
      <p>
        Molti di questi diritti sono esercitabili direttamente nell’app: è
        possibile modificare ed eliminare i propri dati, esportarli in formato
        Excel e cancellare l’account dalle impostazioni; il consenso a ML Kit
        si revoca in Impostazioni › Scansione scontrini. Per qualsiasi altra
        richiesta scrivere a {mail}
        {LEGAL_PUBLISHER
          ? `: la gestisce ${LEGAL_PUBLISHER} per conto del Titolare (§ 1), mentre le operazioni sui sistemi, come la cancellazione di un account, le esegue il Titolare. Per verificare l’identità`
          : ": per verificare l’identità"}{" "}
        può essere chiesto di scrivere dall’indirizzo associato all’account. La risposta
        arriva entro un mese, prorogabile nei casi previsti dall’art. 12 GDPR.
      </p>
      <p>
        <strong>Utenti fuori dall’Unione Europea.</strong> Il GDPR si applica a
        tutti gli utenti, ovunque risiedano, perché il Titolare è stabilito in
        Italia. Se la legge del tuo Paese ti riconosce diritti ulteriori sui tuoi
        dati, puoi esercitarli allo stesso indirizzo.
      </p>

      <h2>11. Reclamo all’Autorità di controllo</h2>
      <p>
        L’interessato ha il diritto di proporre reclamo al{" "}
        <a
          href="https://www.garanteprivacy.it"
          target="_blank"
          rel="noopener noreferrer"
        >
          Garante per la protezione dei dati personali
        </a>{" "}
        (Piazza Venezia 11, 00187 Roma) oppure all’autorità di controllo dello
        Stato dell’Unione europea in cui risiede abitualmente, lavora o in cui
        è avvenuta la presunta violazione (art. 77 GDPR), senza pregiudizio per
        altri ricorsi giurisdizionali o amministrativi.
      </p>

      <h2>12. Minori</h2>
      <p>
        Per usare l’app occorre avere almeno <strong>18 anni</strong>, in
        qualunque Paese (Termini, § 1): l’utente lo dichiara accettando i
        Termini. Il Titolare non raccoglie consapevolmente dati di minori; se
        viene a sapere che un account appartiene a un minore, lo elimina con i
        relativi dati.
      </p>
      <p>
        <strong>Verifica dell’età tramite Apple.</strong> Negli Stati degli USA
        in cui la legge obbliga le app a verificare l’età, l’app chiede ad Apple
        la fascia d’età dell’utente (per esempio «18 anni o più»), che Apple
        condivide solo con il consenso dell’utente. La fascia arriva al
        telefono, serve solo a non aprire l’app a chi ha meno di 18 anni e non
        viene inviata al Titolare né conservata. Altrove questa richiesta non
        avviene.
      </p>

      <h2>13. Modifiche alla presente informativa</h2>
      <p>
        Il Titolare si riserva di aggiornare la presente informativa per
        adeguarla a modifiche normative o tecniche. Le modifiche saranno
        pubblicate con indicazione della nuova data di aggiornamento, in cima al
        documento.
      </p>

      <h2>14. Contatti</h2>
      <p>
        Per qualsiasi richiesta relativa al trattamento dei dati personali:{" "}
        {mail}.
      </p>

      <h2>15. Lingua</h2>
      <p>
        La presente informativa è pubblicata in italiano e in inglese, e le due
        versioni hanno lo stesso valore. In caso di discrepanza vale la
        lettura più chiara e più favorevole all’interessato.
      </p>
    </>
  );
}

function PrivacyEn() {
  return (
    <>
      <h2>1. Data Controller</h2>
      <p>
        BudgetBase is a personal, non-profit project run by{" "}
        <strong>{LEGAL_CONTROLLER}</strong>, a natural person resident in Italy
        (the “Controller”). For any matter relating to personal data you can
        contact the Controller at {mail}.
      </p>
      {LEGAL_PUBLISHER && (
        <p>
          The app is published on digital stores through the developer account
          held by <strong>{LEGAL_PUBLISHER}</strong>, who appears as the
          provider on the store listing and, under a written agreement with the
          Controller, grants the licence to use the app (Terms, §§ 2 and
          11).{" "}
          <strong>
            The account holder is not the data controller, does not access the
            data entered in the app and does not determine the purposes or
            means of processing
          </strong>
          . However, as a processor acting on the Controller’s behalf (Article
          28 GDPR, under a written agreement), they handle the requests about
          personal data that the Controller forwards to them (§ 10); the
          Controller remains responsible for the answer.
        </p>
      )}

      <h2>2. Types of data processed</h2>
      <ul>
        <li>
          <strong>Registration data:</strong> email address and password. The
          password is stored in hashed form by the authentication system; the
          Controller never has access to it in plain text.
        </li>
        <li>
          <strong>Data you enter in the app:</strong> accounts, categories,
          vendors, transactions (amounts, dates, descriptions and notes) and
          planned budgets. Receipt images stay on the device (§ 9).
        </li>
        <li>
          <strong>Sharing data (“Sharing” feature):</strong> if you create or
          join a group, the accounts you <strong>explicitly choose</strong>{" "}
          to share become visible to the other group members (see § 8).
        </li>
        <li>
          <strong>Technical and usage data:</strong> IP address, date and time
          of access, device and operating-system type, and technical logs automatically
          generated by the infrastructure, for security and service-operation
          purposes.
        </li>
        <li>
          <strong>Support requests and reports:</strong> if you write to{" "}
          {mail}, the address you write from and the content of the message;
          if you report a name or photo in a group, who reports, who is
          reported, the group, the time and, for a photo, a copy of the photo
          (§ 8).
        </li>
        <li>
          <strong>Acceptance of the Terms:</strong> for account holders, the
          version of the Terms accepted, the time, and whether it happened at
          sign-up or after an update; without an account, the same information
          stays only on the device.
        </li>
        <li>
          <strong>Essential technical cookies and local storage:</strong> as
          described in the Cookie Policy.
        </li>
      </ul>
      <p>
        <strong>Receipt scanning (OCR):</strong> optical text recognition
        happens <strong>entirely on your device</strong> — via Apple Vision on
        iPhone and iPad and, on Android, Google’s ML Kit if you accept it;
        otherwise (and always in the computer app) via an OCR engine included
        in the app (Tesseract), whose files — the engine and the language
        models — are downloaded as static files from the public{" "}
        <strong>jsDelivr</strong> network, which receives the technical data of
        the request (for example IP address, browser or system, requested file
        and time) and processes it under its own privacy policy (§ 5). The receipt
        image is <strong>not</strong> transmitted to any third-party server for
        text processing.
      </p>
      <p>
        <strong>ML Kit on Android, only with your consent.</strong> On your
        first scan the app asks whether to use ML Kit; you can change your
        choice in Settings › Receipt scanning. If you accept, ML Kit stores a
        per-installation identifier on the phone and{" "}
        <strong>sends Google</strong> technical diagnostic and usage data about
        the feature: device manufacturer, model and operating system, app name
        and version, the per-installation identifier (not intended to identify
        the person or the device), configuration and performance measurements.
        It does <strong>not</strong> include receipt images or text. Google
        processes this data as an independent controller, to measure, maintain
        and improve ML Kit and to prevent abuse, under its own terms. Without
        consent ML Kit does not start and Tesseract reads the receipt. Your
        choice, with the date and the version of the text shown, is recorded on
        the phone.
      </p>
      <p>
        <strong>Apple Intelligence.</strong> On iPhones with Apple Intelligence, the shop name and
        the kind of expense are also derived with Apple’s language model that
        runs <strong>on the device</strong>: the receipt text stays on the phone
        too. You can turn this off in Settings › Receipt scanning. To pre-fill
        future scans, the app may store the
        association between a <strong>merchant’s identity</strong> (VAT number
        or name) and the category/account you choose on save: this data stays
        in your account and is synced like your other transactions, and does{" "}
        <strong>not</strong> include the receipt image.
      </p>
      <p>
        <strong>Biometric unlock (Face ID / Touch ID):</strong> if enabled, the
        biometric check is handled <strong>by the device operating system</strong>.
        The app only receives the result (success/failure) and{" "}
        <strong>does not process or store</strong> any biometric data.
      </p>
      <p>
        <strong>Widgets and the Siri shortcut (iOS):</strong> if you add a
        widget to your Home or Lock Screen, the app stores{" "}
        <strong>on the device only</strong>, in an area shared with the widget,
        a small <strong>pre-computed</strong> summary of what the widget shows:
        this month’s spending and budget, account balances and your most recent
        transactions. It contains only the amounts and names visible in the
        widget — no identifiers, no notes, no documents — and is{" "}
        <strong>never sent to any server</strong>. It refreshes when you open
        the app and is <strong>deleted when you sign out</strong>. If you choose
        a Lock Screen widget, the data it shows is by its nature visible without
        unlocking the phone. The “add an expense” Siri shortcut does not record
        anything on its own: it opens the app with the form pre-filled. Speech
        recognition is handled by the operating system under Apple’s rules.
      </p>
      <p>
        <strong>Username and profile photo (optional):</strong> you may pick a{" "}
        <strong>username</strong> and a <strong>profile photo</strong> so that
        other members of a shared group can recognise you. Both are optional:
        without them, other members see a neutral label (for example
        “#a1b2c3”), never your email address. The two are handled <strong>differently</strong>, and it
        is worth knowing before you choose them. The{" "}
        <strong>username is stored in the clear</strong> on the processor’s
        servers (Supabase) and the Controller can therefore read it: this is how
        the app currently checks that no other user has already taken the same
        name. There is no profile search and no list of usernames, and your
        email is not shown to other users. The only possible check is the one used while choosing a name:
        it says whether a name is free or taken, not whose it is or anything
        else, and is limited to 30 attempts an hour; someone who already knows
        a name can therefore only learn that it is in use. The{" "}
        <strong>profile photo is end-to-end encrypted on your device</strong>{" "}
        before transmission: only members of the groups you belong to can open
        it, and <strong>neither the Controller nor the hosting processor can
        view it</strong>, except for the copy a member sends when reporting it
        (§ 8). You can remove both name and photo at any time from
        the profile settings.
      </p>
      <p>
        <strong>Passwords and the system password manager:</strong> in the
        native app, your login credentials can be saved — with your
        confirmation — in the <strong>operating system’s password manager</strong>{" "}
        (Passwords app / iCloud Keychain), associated with the app’s domain,
        exactly as for any website or app. Management, synchronization and
        protection of those credentials are entirely handled by the operating
        system and your Apple account; the Controller has no access to them.
      </p>

      <h2>3. Purposes of processing and legal bases</h2>
      <p>Data is processed solely for the following purposes (Art. 6 GDPR):</p>
      <ul>
        <li>
          <strong>Providing the service</strong> (account creation, saving and
          displaying data, syncing across your devices, sharing with a group
          when you request it, service emails): performance of the service
          requested / pre-contractual measures (Art. 6(1)(b) GDPR).
        </li>
        <li>
          <strong>Support</strong> (answering requests sent to {mail}):
          performance of the service (Art. 6(1)(b)) and, for requests to
          exercise your rights, legal obligation (Art. 6(1)(c)).
        </li>
        <li>
          <strong>Security and abuse prevention</strong> (system logs,
          breached-password check, request limits): the Controller’s legitimate
          interest (Art. 6(1)(f)) in protecting users’ accounts and data,
          preventing unlawful access and abuse, and keeping the Service working.
        </li>
        <li>
          <strong>Handling reports</strong> in groups: legitimate interest
          (Art. 6(1)(f)) in keeping the Service free of offensive or misleading
          content and complying with store rules.
        </li>
        <li>
          <strong>Proof of acceptance of the Terms:</strong> legitimate
          interest (Art. 6(1)(f)) in being able to prove that the contract was
          concluded and which version was accepted.
        </li>
        <li>
          <strong>ML Kit telemetry on Android:</strong> your consent (Art.
          6(1)(a), and Art. 122 of the Italian Privacy Code), which you can
          withdraw at any time in Settings.
        </li>
        <li>
          <strong>Compliance with any applicable legal obligations:</strong>{" "}
          Art. 6(1)(c) GDPR.
        </li>
      </ul>
      <p>
        You can object at any time to processing based on legitimate interest
        by writing to {mail} (§ 10).
      </p>
      <p>
        <strong>Required and optional data.</strong> No law requires you to
        provide any data. Email and password are needed to create an account:
        without them you can use the app only in the no-account mode (§ 9). The
        data you enter in the app is your choice and serves the features that
        use it. Username, profile photo, sharing, receipt photos and consent to
        ML Kit are optional: without them the corresponding feature is not
        available or works in a reduced way, and the rest of the app works
        normally.
      </p>
      <p>
        <strong>
          No data is processed for marketing, advertising or commercial
          profiling purposes.
        </strong>
      </p>

      <h2>4. Processing methods and security</h2>
      <p>
        Data is processed with IT tools, adopting security measures appropriate
        to the risk, including: an encrypted connection (HTTPS/TLS), per-user
        data isolation via database-level rules (Row Level Security — RLS),
        password protection through cryptographic hashing, HTTP security
        headers, and access limited to the systems strictly needed. The native
        app additionally offers an <strong>optional biometric lock</strong> as a
        further local access protection.
      </p>
      <p>
        <strong>Breached-password check.</strong> When you create, change or
        reset your password, the app checks that it does not appear among
        passwords exposed in known breaches, using the{" "}
        <strong>Have I Been Pwned</strong> service (Pwned Passwords). Only the{" "}
        <strong>first 5 characters of the password’s fingerprint</strong>{" "}
        (SHA-1 hash) are sent: never the password, the full fingerprint or your
        email address. The request goes through the BudgetBase website
        (Cloudflare, § 5), which makes it again in its own name: the service,
        run by Superlative Enterprises Pty Ltd (Australia), sees the request
        coming from Cloudflare’s network, marked as coming from the BudgetBase
        website, and{" "}
        <strong>does not receive your IP address, browser or any other
        information about your device</strong>, which the website neither
        forwards nor logs. Those 5 characters, shared by hundreds of different
        passwords, cannot lead back to the password or to you.
      </p>
      <p>
        <strong>End-to-end encryption.</strong> With an account, your content
        is encrypted <strong>on your device</strong> before it is transmitted,
        with keys tied to your password that the Owner does not hold: names of
        accounts, categories and vendors, descriptions and notes, all amounts
        and balances, budgets, recurring transactions, your profile photo and
        group photos (except for the copy sent with a report, § 8). What
        remains readable on the servers, because the service needs it to work,
        is: your email address and username, the date and type (income or
        expense) of each transaction, the links between records (which account,
        category and vendor a transaction belongs to), group names, group
        membership and permissions, and technical logs.
      </p>

      <h2>5. Providers and recipients of data</h2>
      <p>
        <strong>Processors.</strong> They process data on the Controller’s
        behalf, under an agreement pursuant to Article 28 GDPR:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> (Supabase Pte. Ltd., Singapore) — database,
          authentication, storage and real-time synchronization of the app’s
          data; the project is hosted in the European Union (Frankfurt).
        </li>
        <li>
          <strong>Resend</strong> (Plus Five Five, Inc., USA) — sending, from
          noreply@budgetbase.it and through servers in the European Union
          (Ireland), of service emails (account confirmation and password
          reset), replies to support requests and report notices to the
          Controller; receives the recipient’s address, the text of the message
          and any attachments (the copy of a reported photo, § 8). Emails are
          sent from Ireland, but Resend{" "}
          <strong>stores message content and delivery logs in the USA</strong>,
          for the periods in § 7.
        </li>
        <li>
          <strong>Cloudflare</strong> (Cloudflare, Inc., USA) — hosts the
          budgetbase.it website (public pages, the pages where email links
          land, updates of the Mac app, forwarding of the breached-password
          check) and runs its DNS; processes the IP
          address and the technical data of requests. The Controller does not
          enable request logs.
        </li>
        <li>
          <strong>OVH</strong> (OVH SAS, France) — registration of the
          budgetbase.it domain and forwarding of messages written to{" "}
          {LEGAL_EMAIL}, without keeping a copy.
        </li>
      </ul>
      <p>
        <strong>Support mailbox.</strong> Messages written to {LEGAL_EMAIL}{" "}
        arrive in a <strong>Gmail</strong> mailbox of the Controller, where they
        are kept for the periods in § 7.{" "}
        {LEGAL_PUBLISHER
          ? `The Controller forwards requests about personal data to ${LEGAL_PUBLISHER}, who handles them as a processor (§ 1) and keeps them in their own mailbox, also on Gmail, for the same periods. `
          : null}
        Gmail is a consumer service, without an
        agreement under Article 28 GDPR: for both mailboxes Google is not a
        processor but processes the messages as an independent controller,
        under the Gmail terms and privacy policy (for example for security and
        spam filtering).
      </p>
      <p>
        <strong>Independent controllers.</strong> They receive technical data
        for their own purposes, under their own privacy policies:{" "}
        <strong>jsDelivr</strong> (Volentio JSD Limited, United Kingdom, OCR
        engine files, § 2; it delivers files through third-party networks),{" "}
        <strong>Google</strong> for ML Kit on Android, only with your consent
        (§ 2), and <strong>Apple, Google and Microsoft</strong> as store
        operators, for downloading the app and their own account data.
      </p>

      <h2>6. Transfers of data outside the EU</h2>
      <p>
        The app’s data is stored in the European Union (Supabase, Frankfurt),
        but some providers are based outside the Union and may access it, also
        through their own sub-processors:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> (Singapore) and its sub-processors: the
          European Commission’s Standard Contractual Clauses (SCC), included in
          its data processing agreement;
        </li>
        <li>
          <strong>Resend</strong> (USA, where it stores messages and logs):
          Standard Contractual Clauses and participation in the EU-U.S. Data
          Privacy Framework;
        </li>
        <li>
          <strong>Cloudflare</strong> (USA): the website is served from its
          worldwide network; Standard Contractual Clauses included in its data
          processing agreement and the EU-U.S. Data Privacy Framework;
        </li>
        <li>
          <strong>Google</strong> (Gmail; ML Kit on Android): the safeguards set
          out in Google’s terms; Google participates in the EU-U.S. Data
          Privacy Framework;
        </li>
        <li>
          <strong>jsDelivr</strong> (United Kingdom, worldwide network): it
          receives the technical data of requests as an independent controller;
          the United Kingdom benefits from a European Commission adequacy
          decision. Have I Been Pwned (Australia) receives no personal data
          (§ 4).
        </li>
      </ul>
      <p>
        A copy of the safeguards can be requested at {mail}. If you use the app
        from outside the European Union, the app’s database, with your data, is
        in the European Union; emails sent by the Service are instead stored
        by Resend in the USA (§ 5).
      </p>

      <h2>7. Retention period</h2>
      <p>
        Account data is kept for as long as the account exists. When you delete
        it, the data is removed from the database <strong>immediately</strong>.
        Supabase, however, may keep up to <strong>seven daily copies</strong>{" "}
        of the database, which may therefore still contain deleted data until
        they are replaced; Supabase does not state a precise period. On the
        current plan the
        Controller cannot view them or use them to restore data (it could only
        do so by moving to a paid plan). The following also remain for a
        limited time:
      </p>
      <ul>
        <li>
          the infrastructure’s <strong>technical logs</strong> (Supabase),
          which the Controller can view for one day and which Supabase keeps
          and deletes under its data processing agreement;
        </li>
        <li>
          <strong>sent emails and their logs</strong> (recipient, text,
          attachments and outcome): up to 30 days, plus up to 7 days in
          backups, at Resend in the USA;
        </li>
        <li>
          the <strong>technical data of requests to the website</strong>{" "}
          (Cloudflare): the Controller does not enable logs; Cloudflare
          processes it for the time set out in its data processing agreement,
          for the security and operation of its network;
        </li>
        <li>
          <strong>support requests</strong>: as long as needed to handle them,
          then deleted within 12 months of being closed, also from the mailbox
          of whoever handled them on the Controller’s behalf (§ 5);
        </li>
        <li>
          <strong>reports</strong>: deleted within 12 months of being handled,
          and immediately if the reporter or the reported member deletes their
          account; the email carrying the copy of a reported photo is deleted
          from the support mailbox when the report is closed;
        </li>
        <li>
          the <strong>record of acceptance of the Terms</strong>: as long as the
          account exists.
        </li>
      </ul>
      <p>
        These are the periods the Controller sets or knows. Providers acting as
        independent controllers (§ 5) keep data under their own policies. Any
        legal obligations remain unaffected.
      </p>

      <h2>8. Sharing between users (the “Sharing” feature)</h2>
      <p>
        You can create a group or join one via an invite code and decide, on
        your own, which <strong>accounts</strong> to make visible
        to other members, with read-only or edit permission, and you may also
        exclude specific categories and vendors (together with their
        transactions). Only the data you{" "}
        <strong>explicitly share</strong> becomes visible to other members;
        everything else stays private. With edit permission, other members also
        see the names of the categories and vendors they can assign to that
        account’s transactions, except the excluded ones; they can add, edit and
        delete that account’s transactions and recurring transactions, and create
        new categories and vendors, which become part of the account owner’s
        data. Occurrences of a shared account’s recurring transactions may be
        recorded by the app of any member with edit permission, even when the
        owner does not open it. Sharing can be{" "}
        <strong>revoked at any time</strong> and each user remains the controller
        of their own data. When inviting others to a group, you are responsible
        for doing so respecting their privacy.
      </p>
      <p>
        <strong>The group name is not encrypted</strong>: all members see it
        and it is readable on the servers. Avoid putting personal or sensitive
        information in it. Group members{" "}
        <strong>do not see the other members’ email addresses</strong>: they
        see their username and profile photo, if chosen, or otherwise a
        neutral label.
      </p>
      <p>
        <strong>Reports.</strong> Any member can report from the app another
        member’s username or photo, or the group’s name or photo (Terms, § 6).
        The report records who reports, who is reported, the group and the
        time; the Controller is notified by email, with the username and the
        group name, which are already readable on the servers. The reported
        member is not told who reported them.
      </p>
      <p>
        <strong>Copy of a reported photo.</strong> Photos are encrypted and the
        Controller cannot see them. So when you report a photo, your app,
        which already shows it to you, sends a copy along with the report, as
        the confirmation message explains. The copy travels as an attachment to
        the email to the Controller: it is not saved in BudgetBase’s database,
        only the Controller reads it, and the Controller deletes the email
        from their mailbox when the report is closed. Like any email, however,
        it remains for a limited time at Resend (§§ 5 and 7: up to 30 days
        plus 7 in backups, in the USA). Legal basis: the legitimate
        interest in handling reports (§ 3).
      </p>
      <p>
        <strong>If a member deletes their account</strong>, their shares end
        for everyone. If that member had <strong>created the group</strong>,
        the group is deleted for all members: everyone keeps their own data,
        but the shares made in that group end. Data shared by others is not
        stored permanently in members’ apps; only what a member has exported or
        copied on their own remains.
      </p>

      <h2>9. Native app, local storage and synchronization</h2>
      <p>
        <strong>“This device only” mode.</strong> On first launch the native app
        lets you choose to use it <strong>without creating an account</strong>.
        In this mode <strong>BudgetBase does not transmit the data you
        enter</strong>: no email address is collected, no account is created,
        and the Owner does not receive, store or have any way of seeing anything
        you enter. Only the technical communications described elsewhere remain,
        and they do not contain that data: downloading the Tesseract files from
        jsDelivr, ML Kit telemetry on Android if you accepted it and, in the
        Mac app downloaded from the website, the update check. For app data the
        preceding sections do not apply; the paragraphs on OCR, biometric
        unlock and technical communications remain relevant.
      </p>
      <p>
        The trade-off is that BudgetBase keeps no copies: your data does not
        sync across devices, it cannot be shared, and the Owner{" "}
        <strong>cannot recover it</strong> if you uninstall the app or lose the
        device; only your exports and any operating-system backups remain (see
        below). Exporting periodically is recommended.
      </p>
      <p>
        <strong>Account mode.</strong> Data is stored{" "}
        <strong>locally on the device</strong> (for offline use) and synced with
        the cloud (Supabase) when online, with real-time updates across your
        devices. Some operational preferences (e.g. active account, language,
        interface settings and tutorial state) are stored on the device.
        Uninstalling the app or clearing its data removes the local copy from
        the device.
      </p>
      <p>
        <strong>Receipt images always stay on your device.</strong> Even when
        you use an account, photographs of receipts{" "}
        <strong>are never uploaded to our servers</strong> — neither in local
        mode nor in synced mode. They are the most revealing category of data
        the app handles and they are not needed for reports to work: the Owner
        has chosen not to receive them at all. As a result, a photo taken on one
        device does not appear on the others and is lost if you reinstall the
        app, unless you restore a system backup; the transaction it belongs to syncs normally.
      </p>
      <p>
        <strong>Device backups.</strong> On iPhone and iPad, what the app keeps
        on the device — receipt photos, the keys that open your encrypted data
        and, in the no-account mode, all the data you enter — may be included
        in system backups (iCloud or a computer), according to the settings you
        choose on your device. These backups are managed by Apple and your
        account; the Owner has no access to them. On Android the app is
        excluded from system backup. In the computer app (Windows and Mac) this data stays in the user’s
        folder on the computer and the keys in Windows Credential Manager or the
        Mac Keychain, and it may end up in backups you set up on the computer. The Mac app downloaded from the website, at
        launch, asks the BudgetBase website whether a new version exists: the
        request contains no user data, only, like any connection, the IP address.
        Deleting the app or its data does not delete backups the system has
        already made: to remove them, delete those backups from the device’s or
        the computer’s settings.
      </p>

      <h2>10. Your rights as a data subject</h2>
      <p>Pursuant to Articles 15–22 of the GDPR, you have the right to:</p>
      <ul>
        <li>
          <strong>Access</strong> — obtain confirmation of processing and a copy
          of the data concerning you.
        </li>
        <li>
          <strong>Rectification</strong> — request the correction of inaccurate
          or incomplete data.
        </li>
        <li>
          <strong>Erasure (“right to be forgotten”)</strong> — request deletion
          where certain conditions apply.
        </li>
        <li>
          <strong>Restriction</strong> and <strong>Objection</strong> — in the
          cases provided, including processing based on legitimate interest.
        </li>
        <li>
          <strong>Portability</strong> — receive your data in a structured,
          machine-readable format.
        </li>
        <li>
          <strong>Withdrawal of consent</strong> — where processing is based on
          consent, withdraw it at any time without affecting prior lawfulness.
        </li>
      </ul>
      <p>
        Many of these rights can be exercised directly in the app: you can edit
        and delete your data, export it to Excel, and delete your account from
        the settings; consent to ML Kit is withdrawn in Settings › Receipt
        scanning. For any other request, write to {mail}
        {LEGAL_PUBLISHER
          ? `: ${LEGAL_PUBLISHER} handles it on the Controller’s behalf (§ 1), while operations on the systems, such as deleting an account, are carried out by the Controller. To verify your identity,`
          : ": to verify your identity,"}{" "}
        you may be asked to write from the address linked to your account. You will get an answer within one month, extendable in the
        cases provided by Article 12 GDPR.
      </p>
      <p>
        <strong>Users outside the European Union.</strong> The GDPR applies to
        all users, wherever they live, because the Controller is established in
        Italy. If the law of your country grants you additional rights over your
        data, you can exercise them at the same address.
      </p>

      <h2>11. Complaint to the supervisory authority</h2>
      <p>
        You have the right to lodge a complaint with the Italian Data Protection
        Authority (
        <a
          href="https://www.garanteprivacy.it"
          target="_blank"
          rel="noopener noreferrer"
        >
          Garante per la protezione dei dati personali
        </a>
        , Piazza Venezia 11, 00187 Rome, Italy) or with the supervisory
        authority of the EU Member State where you habitually live, work or
        where the alleged infringement took place (Article 77 GDPR), without
        prejudice to any other remedy.
      </p>

      <h2>12. Minors</h2>
      <p>
        You must be at least <strong>18 years old</strong> to use the app, in
        every country (Terms, § 1): you declare it by accepting the Terms. The
        Controller does not knowingly collect data from minors; on learning that
        an account belongs to a minor, it deletes the account and its data.
      </p>
      <p>
        <strong>Age check through Apple.</strong> In U.S. states whose laws
        require apps to verify age, the app asks Apple for your age range (for
        example “18 or over”), which Apple shares only with your consent. The
        range reaches your phone, is used only to keep the app closed to anyone
        under 18, and is neither sent to the Controller nor stored. Elsewhere,
        this request does not happen.
      </p>

      <h2>13. Changes to this policy</h2>
      <p>
        The Controller may update this policy to reflect legal or technical
        changes. Changes will be published with the new update date shown at the
        top of the document.
      </p>

      <h2>14. Contact</h2>
      <p>
        For any request relating to the processing of personal data: {mail}.
      </p>

      <h2>15. Language</h2>
      <p>
        This policy is published in Italian and English, and both versions have
        the same value. In case of any discrepancy, the clearer reading and the
        one more favourable to you applies.
      </p>
    </>
  );
}
