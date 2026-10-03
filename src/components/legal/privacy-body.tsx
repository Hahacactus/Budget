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
          distributore sulla scheda dello store.{" "}
          <strong>
            L’intestatario dell’account non è Titolare del trattamento, non
            accede ai dati degli utenti e non ne determina finalità o mezzi
          </strong>
          : ogni richiesta relativa ai dati personali va rivolta al Titolare
          indicato sopra.
        </p>
      )}

      <h2>2. Tipologie di dati trattati</h2>
      <ul>
        <li>
          <strong>Dati di registrazione:</strong> indirizzo email e password. La
          password è conservata in forma cifrata («hashed») dal sistema di
          autenticazione; il Titolare non vi ha mai accesso in chiaro.
        </li>
        <li>
          <strong>Dati inseriti dall’utente nell’app:</strong> conti, categorie,
          fornitori, movimenti (importi, date, descrizioni e note), budget
          pianificati ed eventuali immagini di scontrini caricate o scansionate.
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
          <strong>Cookie tecnici e archiviazione locale:</strong> come descritto
          nella Cookie Policy.
        </li>
      </ul>
      <p>
        <strong>Scansione scontrini (OCR):</strong> il riconoscimento ottico del
        testo avviene <strong>interamente sul dispositivo</strong> dell’utente —
        tramite Apple Vision su iPhone e iPad e ML Kit di Google su Android, che
        funzionano sul dispositivo; se non sono disponibili (come nell’app per
        computer), tramite un motore
        OCR incluso nell’app (Tesseract), i cui file — il motore e i modelli
        delle lingue — sono scaricati come file statici dalla rete pubblica{" "}
        <strong>jsDelivr</strong>, che riceve soltanto i dati tecnici di ogni
        collegamento (come l’indirizzo IP). L’immagine dello scontrino{" "}
        <strong>non</strong> viene trasmessa a server di terzi per
        l’elaborazione del testo. Su Android, <strong>ML Kit invia a
        Google</strong> dati tecnici di diagnostica e d’uso della funzione:
        modello e sistema operativo del dispositivo, nome e versione dell’app,
        un identificativo per installazione (non legato alla persona) e misure
        di prestazione. Lo prevedono le condizioni di Google e non si può
        disattivare; <strong>non</strong> comprende le immagini né il testo
        degli scontrini. Sugli iPhone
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
        membri continua a essere mostrato il tuo indirizzo email, come avviene
        oggi. Le due informazioni sono trattate in modo{" "}
        <strong>diverso</strong>, ed è bene saperlo prima di sceglierle. Il{" "}
        <strong>nome utente è conservato in chiaro</strong> sui server del
        responsabile (Supabase) e il Titolare può quindi leggerlo: è l’unico
        modo di verificare che nessun altro utente stia già usando lo stesso
        nome, che è la garanzia di unicità richiesta dalla funzione. Può essere
        letto anche da altri utenti autenticati che ne conoscano{" "}
        <strong>esattamente</strong> il testo; non esiste invece alcuna funzione
        che permetta di ottenere l’elenco dei nomi utente registrati. La{" "}
        <strong>foto profilo è cifrata end-to-end sul tuo dispositivo</strong>{" "}
        prima di essere trasmessa: possono aprirla soltanto i membri dei gruppi
        di cui fai parte, e <strong>né il Titolare né il responsabile
        dell’hosting sono in grado di visualizzarla</strong>. Puoi rimuovere in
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
          dall’utente): esecuzione del servizio richiesto / misure
          precontrattuali (art. 6, par. 1, lett. b GDPR).
        </li>
        <li>
          <strong>Sicurezza, prevenzione di abusi e frodi</strong> e corretto
          funzionamento tecnico (log di sistema): legittimo interesse del
          Titolare (art. 6, par. 1, lett. f GDPR).
        </li>
        <li>
          <strong>Adempimento di obblighi di legge</strong> eventualmente
          applicabili: art. 6, par. 1, lett. c GDPR.
        </li>
      </ul>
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
        l’impronta intera, né l’indirizzo email. Il servizio riceve anche
        l’indirizzo IP, come ogni collegamento.
      </p>
      <p>
        <strong>Cifratura end-to-end.</strong> Con un account, i contenuti
        vengono cifrati <strong>sul dispositivo</strong> prima di essere
        trasmessi, con chiavi legate alla password dell’utente che il Titolare
        non possiede: nomi di conti, categorie e fornitori, descrizioni e note,
        tutti gli importi e i saldi, i budget, i movimenti ricorrenti, la foto
        profilo e la foto dei gruppi. Restano invece leggibili sui server, perché servono al
        funzionamento del servizio: l’indirizzo email e il nome utente, la data
        e il tipo (entrata o uscita) dei movimenti, i collegamenti fra i dati (a
        quale conto, categoria e fornitore appartiene un movimento), il nome dei
        gruppi, l’appartenenza ai gruppi con i relativi permessi e i log
        tecnici.
      </p>

      <h2>5. Luogo del trattamento e responsabili del trattamento</h2>
      <p>
        I dati sono trattati tramite i seguenti fornitori, che agiscono in
        qualità di responsabili o destinatari ai sensi dell’art. 28 GDPR:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> — database, autenticazione, archiviazione e
          sincronizzazione in tempo reale dei dati dell’app, con server ubicati
          nell’Unione Europea.
        </li>
        <li>
          <strong>Vercel</strong> — hosting del sito pubblico e delle funzioni
          server usate dall’app (eliminazione dell’account), eseguite
          nell’Unione Europea (Francoforte); può
          trattare dati tecnici quali l’indirizzo IP e i log di accesso.
        </li>
        <li>
          <strong>Resend</strong> — invio delle email di servizio (conferma
          dell’account e reimpostazione della password) dall’indirizzo
          noreply@budgetbase.it, tramite server nell’Unione Europea (Irlanda);
          riceve l’indirizzo email del destinatario e il testo del messaggio.
          Tramite Resend partono anche le risposte alle richieste di assistenza.
        </li>
        <li>
          <strong>OVH</strong> — registrazione del dominio budgetbase.it e
          inoltro dei messaggi scritti a {LEGAL_EMAIL}, senza conservarne
          copia.
        </li>
        <li>
          <strong>Google (Gmail)</strong> — casella di posta del Titolare in cui
          arrivano e restano le richieste di assistenza: riceve l’indirizzo
          email del mittente e il contenuto del messaggio.
        </li>
      </ul>
      <p>
        Ricevono inoltre soltanto dati tecnici, nei casi descritti al § 2 e al §
        4: <strong>Have I Been Pwned</strong> (controllo delle password
        violate), <strong>jsDelivr</strong> (file del motore OCR nell’app per
        computer) e <strong>Google</strong> (dati di diagnostica di ML Kit su
        Android).
      </p>

      <h2>6. Trasferimenti di dati extra-UE</h2>
      <p>
        I dati dell’app sono conservati nell’Unione Europea (Supabase,
        Francoforte). Supabase, Vercel, Resend e Google hanno sede negli Stati
        Uniti d’America e possono accedere ai dati, anche tramite i propri
        sub-responsabili, da fuori dall’Unione Europea: in tali casi il
        trasferimento avviene nel rispetto di garanzie adeguate previste dal
        GDPR, in particolare mediante le Clausole Contrattuali Standard (SCC)
        adottate dalla Commissione europea e, per Resend e Google, anche la loro
        adesione al Data Privacy Framework UE-USA. Have I Been Pwned e jsDelivr
        rispondono tramite reti di distribuzione presenti in tutto il mondo.
        Chi usa l’app da fuori dall’Unione Europea sappia che i suoi dati sono
        trasmessi e conservati nell’Unione Europea.
      </p>

      <h2>7. Periodo di conservazione</h2>
      <p>
        I dati sono conservati per il tempo in cui l’account risulta attivo. In
        caso di cancellazione dell’account, i dati associati vengono eliminati
        subito dal database; possono restare nei <strong>backup automatici
        fino a 7 giorni</strong>, dopo i quali vengono sovrascritti, fatto
        salvo il rispetto di eventuali obblighi di legge. I log tecnici
        dell’infrastruttura si cancellano da soli dopo poco tempo (da un’ora a
        un giorno); i registri di invio delle email di servizio, che contengono
        l’indirizzo del destinatario, fino a 30 giorni. Le richieste di
        assistenza sono conservate per il tempo necessario a gestirle e
        cancellate <strong>entro 12 mesi</strong> dalla loro chiusura.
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
        informazioni personali o delicate. I membri di un gruppo vedono
        l’indirizzo email degli altri membri, oltre al nome utente e alla foto
        profilo se scelti.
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
        account</strong>. In questa modalità <strong>nessun dato lascia il
        dispositivo</strong>: non viene raccolto alcun indirizzo email, non
        viene creato alcun account e il Titolare non riceve, non conserva e non
        può vedere nulla di ciò che l’utente inserisce. Non essendoci alcun
        trattamento di dati personali da parte del Titolare, in questa modalità
        le sezioni precedenti relative ai dati dell’app non trovano
        applicazione. Restano validi soltanto i paragrafi su OCR e sblocco
        biometrico.
      </p>
      <p>
        La contropartita è che i dati esistono in una sola copia: non si
        sincronizzano fra dispositivi, non sono condivisibili e{" "}
        <strong>non sono recuperabili</strong> se l’app viene disinstallata o il
        dispositivo viene perso. Si raccomanda l’esportazione periodica.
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
        perde reinstallando l’app; il movimento a cui è associata, invece, si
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
        IP.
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
        Excel e cancellare l’account dalle impostazioni. Per qualsiasi altra
        richiesta scrivere a {mail}.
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
        (Piazza Venezia 11, 00187 Roma), senza pregiudizio per altri ricorsi
        giurisdizionali o amministrativi.
      </p>

      <h2>12. Minori</h2>
      <p>
        Per scaricare e usare l’app occorre avere almeno 14 anni, età del
        consenso digitale in Italia ai sensi dell’art. 2‑quinquies del Codice
        Privacy (d.lgs. 196/2003, come modificato dal d.lgs. 101/2018); negli
        Stati Uniti d’America e in India, almeno 18. Accettando i Termini
        l’utente dichiara di avere l’età richiesta nel Paese in cui si trova. Il
        Titolare non raccoglie consapevolmente dati di minori di tale età;
        qualora ne venisse a conoscenza, procederà alla tempestiva cancellazione.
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
        La presente informativa è pubblicata in italiano e in inglese; in caso
        di discrepanza tra le due versioni, prevale la versione italiana.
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
          distributor on the store listing.{" "}
          <strong>
            The account holder is not the data controller, does not access users’
            data and does not determine the purposes or means of processing
          </strong>
          : any request concerning personal data should be addressed to the
          Controller named above.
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
          vendors, transactions (amounts, dates, descriptions and notes),
          planned budgets and any receipt images.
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
          <strong>Essential technical cookies and local storage:</strong> as
          described in the Cookie Policy.
        </li>
      </ul>
      <p>
        <strong>Receipt scanning (OCR):</strong> optical text recognition
        happens <strong>entirely on your device</strong> — via Apple Vision on
        iPhone and iPad and Google’s ML Kit on Android, both running on the
        device; if they are not available (as in the computer app), via an OCR
        engine included in the app (Tesseract), whose files — the engine and
        the language models — are downloaded as static files from the public{" "}
        <strong>jsDelivr</strong> network, which receives only the technical
        data of each connection (such as the IP address). The receipt image is{" "}
        <strong>not</strong> transmitted to any third-party server for text
        processing. On Android, <strong>ML Kit sends Google</strong> technical
        diagnostic and usage data about the feature: device model and operating
        system, app name and version, a per-installation identifier (not tied
        to the person) and performance measurements. Google’s terms provide for
        it and it cannot be turned off; it does <strong>not</strong> include
        receipt images or text. On iPhones with Apple Intelligence, the shop name and
        the kind of expense are also derived with Apple’s language model that
        runs <strong>on the device</strong>: the receipt text stays on the phone
        too. You can turn this off in Settings › Receipt scanning. To pre-fill
        future scans, the app may store the
        association between a <strong>merchant’s identity</strong> (VAT number
        or name) and the category/account you choose on save: this data stays
        in your account and is synced like your other transactions, and does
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
        without them, other members keep seeing your email address, exactly as
        they do today. The two are handled <strong>differently</strong>, and it
        is worth knowing before you choose them. The{" "}
        <strong>username is stored in the clear</strong> on the processor’s
        servers (Supabase) and the Controller can therefore read it: this is the
        only way to verify that no other user has already taken the same name,
        which is the uniqueness guarantee the feature requires. It can also be
        read by other authenticated users who know its{" "}
        <strong>exact</strong> text; there is however no function that returns a
        list of registered usernames. The{" "}
        <strong>profile photo is end-to-end encrypted on your device</strong>{" "}
        before transmission: only members of the groups you belong to can open
        it, and <strong>neither the Controller nor the hosting processor can
        view it</strong>. You can remove both name and photo at any time from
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
          displaying data, syncing across your devices, and sharing with a group
          when you request it): performance of the service requested /
          pre-contractual measures (Art. 6(1)(b) GDPR).
        </li>
        <li>
          <strong>Security, prevention of abuse and fraud</strong>, and proper
          technical operation (system logs): the Controller’s legitimate
          interest (Art. 6(1)(f) GDPR).
        </li>
        <li>
          <strong>Compliance with any applicable legal obligations:</strong>{" "}
          Art. 6(1)(c) GDPR.
        </li>
      </ul>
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
        email address. Like any connection, the service also receives the IP
        address.
      </p>
      <p>
        <strong>End-to-end encryption.</strong> With an account, your content
        is encrypted <strong>on your device</strong> before it is transmitted,
        with keys tied to your password that the Owner does not hold: names of
        accounts, categories and vendors, descriptions and notes, all amounts
        and balances, budgets, recurring transactions, your profile photo and
        group photos. What
        remains readable on the servers, because the service needs it to work,
        is: your email address and username, the date and type (income or
        expense) of each transaction, the links between records (which account,
        category and vendor a transaction belongs to), group names, group
        membership and permissions, and technical logs.
      </p>

      <h2>5. Place of processing and data processors</h2>
      <p>
        Data is processed through the following providers, acting as processors
        or recipients pursuant to Article 28 GDPR:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> — database, authentication, storage and
          real-time synchronization of the app’s data, with servers located in
          the European Union.
        </li>
        <li>
          <strong>Vercel</strong> — hosting of the public website and of the
          server functions used by the app (account deletion), which run
          in the European Union (Frankfurt); may
          process technical data such as the IP address and access logs.
        </li>
        <li>
          <strong>Resend</strong> — sending of service emails (account
          confirmation and password reset) from the address
          noreply@budgetbase.it, through servers in the European Union
          (Ireland); receives the recipient’s email address and the text of the
          message. Replies to support requests are also sent through Resend.
        </li>
        <li>
          <strong>OVH</strong> — registration of the budgetbase.it domain and
          forwarding of messages written to {LEGAL_EMAIL}, without keeping a
          copy.
        </li>
        <li>
          <strong>Google (Gmail)</strong> — the Controller’s mailbox where
          support requests arrive and are kept: receives the sender’s email
          address and the content of the message.
        </li>
      </ul>
      <p>
        The following receive only technical data, in the cases described in §
        2 and § 4: <strong>Have I Been Pwned</strong> (breached-password
        check), <strong>jsDelivr</strong> (OCR engine files in the computer
        app) and <strong>Google</strong> (ML Kit diagnostic data on Android).
      </p>

      <h2>6. Transfers of data outside the EU</h2>
      <p>
        The app’s data is stored in the European Union (Supabase, Frankfurt).
        Supabase, Vercel, Resend and Google are based in the United States and
        may access data, also through their own sub-processors, from outside
        the European Union: in such cases the transfer takes place under
        appropriate safeguards provided by the GDPR, in particular the Standard
        Contractual Clauses (SCC) and, for Resend and Google, also their
        participation in the EU-U.S. Data Privacy Framework. Have I Been Pwned
        and jsDelivr respond through worldwide delivery networks. If you use
        the app from outside the European Union, your data is transferred to
        and stored in the European Union.
      </p>

      <h2>7. Retention period</h2>
      <p>
        Data is retained for as long as the account is active. If the account is
        deleted, the associated data is removed from the database immediately;
        it may remain in <strong>automatic backups for up to 7 days</strong>,
        after which it is overwritten, subject to any legal obligations. The
        infrastructure’s technical logs delete themselves after a short time
        (from one hour to one day); the delivery records of service emails,
        which contain the recipient’s address, for up to 30 days. Support
        requests are kept for as long as needed to handle them and deleted{" "}
        <strong>within 12 months</strong> of being closed.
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
        information in it. Group members see the other members’ email
        addresses, as well as their username and profile photo if chosen.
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
        In this mode <strong>no data leaves your device</strong>: no email
        address is collected, no account is created, and the Owner does not
        receive, store or have any way of seeing anything you enter. As there is
        no processing of personal data by the Owner, the preceding sections
        about app data do not apply in this mode. Only the paragraphs on OCR and
        biometric unlock remain relevant.
      </p>
      <p>
        The trade-off is that your data exists in a single copy: it does not
        sync across devices, it cannot be shared, and it{" "}
        <strong>cannot be recovered</strong> if you uninstall the app or lose
        the device. Exporting periodically is recommended.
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
        app; the transaction it belongs to syncs normally.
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
        the settings. For any other request, write to {mail}.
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
        , Piazza Venezia 11, 00187 Rome, Italy), without prejudice to any other
        remedy.
      </p>

      <h2>12. Minors</h2>
      <p>
        You must be at least 14 years old to download and use the app, the age
        of digital consent in Italy (Art. 2-quinquies of the Italian Privacy
        Code, Legislative Decree 196/2003 as amended by Legislative Decree
        101/2018); in the United States of America and in India, at least 18. By
        accepting the Terms you declare that you meet the age required where you
        are. The Controller does not knowingly collect data from children below
        that age; should it become aware of any, it will promptly delete the
        data.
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
        This policy is published in Italian and English; in case of any
        discrepancy, the Italian version prevails.
      </p>
    </>
  );
}
