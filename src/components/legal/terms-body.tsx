import * as React from "react";
import {
  LEGAL_EMAIL,
  LEGAL_CONTROLLER,
  LEGAL_PUBLISHER,
  type LegalLocale,
} from "./legal-meta";

// Corpo dei Termini di Servizio, condiviso tra pagina web pubblica e viewer in-app.
//
// ⚠️ Prima di "irrigidire" una clausola: nei contratti con i consumatori una
// clausola vessatoria e' NULLA (artt. 33-36 Codice del Consumo, dir. 93/13/CEE)
// e la nullita' opera solo a favore del consumatore — il resto del contratto
// resta in piedi. Una limitazione piu' aggressiva non protegge di piu': fa
// cadere la clausola e lascia in piedi l'obbligo. Lo stesso vale per l'art. 1229
// c.c., che rende nulla qualunque esclusione di responsabilita' per dolo o
// colpa grave. Revisione legale del 3 ottobre 2026: motivi di sospensione
// elencati, preavviso di cessazione, modifiche sostanziali riaccettate, foro
// neutro. Audit finale del 6 ottobre: accettazione anche senza account, niente
// manleva, ruolo dell'Application Provider, versioni di pari valore.
// 🔴 I numeri del § 16 sono gemelli della frase `legal.clauses` dei
// dizionari (la seconda casella della registrazione): si cambiano insieme.
export function TermsBody({ locale }: { locale: LegalLocale }) {
  return locale === "en" ? <TermsEn /> : <TermsIt />;
}

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

function TermsIt() {
  return (
    <>
      <h2>1. Oggetto e accettazione</h2>
      <p>
        I presenti Termini e Condizioni («Termini») regolano l’uso di BudgetBase («il
        Servizio»), un’app per la gestione del budget personale distribuita
        tramite gli store digitali (App Store, Google Play e Microsoft Store) e, per
        i Mac, anche dal sito. Il sito pubblico di BudgetBase ospita soltanto le
        informazioni sull’app, i documenti legali e il file d’installazione per
        Mac: non è una versione del Servizio.
      </p>
      <p>
        <strong>Come si accettano.</strong> Chi crea un account accetta i Termini
        spuntando le apposite caselle del modulo di registrazione: l’accettazione,
        con la versione dei Termini e l’ora, è registrata sui server del
        Servizio. Chi usa l’app senza account li accetta con le stesse due
        caselle, in una schermata che l’app mostra prima di iniziare, e
        l’accettazione, con la versione e l’ora, resta registrata sul
        dispositivo. Chi non accetta i Termini non può utilizzare il Servizio.
      </p>
      <p>
        <strong>Età minima.</strong> Per usare l’app occorre avere almeno{" "}
        <strong>18 anni</strong>, in qualunque Paese. Accettando i Termini
        l’utente dichiara di averli. Negli Stati degli USA in cui la legge obbliga
        le app a verificare l’età, l’app chiede inoltre ad Apple la fascia d’età
        dell’utente e non si apre a chi ha meno di 18 anni.
      </p>

      <h2>2. Chi eroga il Servizio</h2>
      <p>
        Il Servizio è realizzato e gestito da{" "}
        <strong>{LEGAL_CONTROLLER}</strong>, persona fisica residente in Italia
        («il Titolare»), che è autore e titolare dei diritti sul software e
        Titolare del trattamento dei dati personali ai sensi del Regolamento
        (UE) 2016/679. Per il Servizio e per i dati personali il riferimento è
        il Titolare: {mail}.
      </p>
      {LEGAL_PUBLISHER && (
        <p>
          L’app è pubblicata sugli store digitali attraverso l’account
          sviluppatore intestato a <strong>{LEGAL_PUBLISHER}</strong>, sulla
          base di un accordo scritto con il Titolare. Nei rapporti con gli store
          e con l’utente l’intestatario è il fornitore dell’app (per l’App
          Store, l’«Application Provider»): concede la licenza d’uso dell’app
          descritta al § 11 e ne assume le responsabilità che le condizioni
          dello store gli attribuiscono, per esempio per l’assistenza, le
          garanzie e i reclami relativi all’app. Non ha accesso ai dati
          inseriti nell’app. Su incarico scritto del Titolare gestisce inoltre
          le richieste sui dati personali (Privacy Policy, § 10): tutte le
          richieste, a lui o al Titolare, si inviano allo stesso indirizzo,{" "}
          {mail}.
        </p>
      )}

      <h2>3. Natura del Servizio</h2>
      <p>
        BudgetBase è un progetto personale, <strong>gratuito e senza scopo di
        lucro</strong>. Non è un servizio professionale, non è un servizio
        finanziario o di pagamento, non custodisce denaro e non esegue
        operazioni per conto dell’utente: è uno strumento di annotazione e
        organizzazione di dati che l’utente inserisce da sé.
      </p>
      <p>
        Il Servizio è fornito «così com’è» (<em>as is</em>) e «come disponibile» (
        <em>as available</em>). Nei limiti consentiti dalla legge applicabile, il
        Titolare non garantisce la continuità del Servizio, l’assenza di errori o
        l’idoneità a scopi specifici dell’utente. L’app nativa può funzionare
        offline salvando i dati sul dispositivo e sincronizzandoli con il cloud
        quando torna la connessione.
      </p>
      <p>
        <strong>Due modalità d’uso.</strong> L’app nativa può essere usata{" "}
        <strong>senza account</strong>, con i dati esclusivamente sul
        dispositivo, oppure <strong>con un account</strong>, che aggiunge
        sincronizzazione fra dispositivi e condivisione. La scelta è dell’utente
        e si compie al primo avvio.
      </p>
      <p>
        Nella modalità senza account <strong>BudgetBase non sincronizza né
        trasmette i dati</strong>: restano sul dispositivo, il Titolare non ne
        detiene alcuna copia, non può recuperarli in nessun caso e non può
        fornire assistenza in caso di perdita. Possono finire nei backup del
        sistema operativo (per esempio iCloud o il backup sul computer), se
        l’utente li ha attivati: quei backup sono gestiti dall’utente e dal
        fornitore del sistema, non dal Titolare. Disinstallando l’app,
        perdendo il dispositivo o cancellando i dati dell’applicazione i
        contenuti <strong>sono perduti</strong>, salvo un’esportazione o un
        backup di sistema dell’utente. L’esportazione periodica è l’unica
        forma di backup offerta dall’app ed è onere esclusivo dell’utente.
      </p>

      <h2>4. Ambito territoriale</h2>
      <p>
        Il Servizio è erogato dall’Italia ed è disponibile soltanto nei Paesi in
        cui il Titolare lo rende disponibile, sugli store digitali o dal sito. Il
        Titolare può non offrirlo, o ritirarlo, in singoli Paesi, anche per
        rispettare normative locali. La scelta della legge italiana (§ 15) vale
        nei limiti consentiti e non priva l’utente delle tutele inderogabili che
        gli riconosce la legge del Paese in cui risiede.
      </p>

      <h2>5. Account e credenziali</h2>
      <p>
        La registrazione richiede la creazione di un account tramite indirizzo
        email e password. L’utente:
      </p>
      <ul>
        <li>
          è responsabile della riservatezza delle proprie credenziali e delle
          attività svolte tramite il proprio account che gli siano imputabili,
          per esempio per aver comunicato le credenziali o averle custodite con
          negligenza; resta ferma la responsabilità del Titolare per gli accessi
          dovuti a difetti di sicurezza del Servizio, nei limiti del § 12;
        </li>
        <li>
          si impegna a scegliere una password robusta, a non riutilizzarla su
          altri servizi e a non comunicarla a terzi;
        </li>
        <li>
          si impegna a fornire informazioni veritiere, accurate e aggiornate;
        </li>
        <li>
          si impegna a modificare immediatamente la password e a notificarlo
          tempestivamente al Titolare, scrivendo a {mail}, qualora sospetti un
          accesso non autorizzato al proprio account.
        </li>
      </ul>
      <p>
        L’account è personale. L’utente non può cederlo, condividerne le
        credenziali o consentirne l’uso a terzi.
      </p>
      <p>
        <strong>
          La password è la chiave dei dati, e non esiste una copia di riserva.
        </strong>{" "}
        I contenuti sono cifrati end-to-end: si aprono solo con la password
        dell’utente, che il Titolare non conosce e non può ricostruire. Ne
        consegue che, in caso di password dimenticata,{" "}
        <strong>
          né il Titolare né il fornitore dell’infrastruttura possono recuperare
          i dati
        </strong>
        , e nessuna richiesta di assistenza può ovviare a questo limite. Per
        ridurre il rischio l’utente può, dalle impostazioni dell’app:
      </p>
      <ul>
        <li>
          <strong>modificare la password dall’app</strong>, indicando anche
          quella attuale (lo stesso vale se, reimpostandola dal link ricevuto
          via email, indica quella vecchia): è l’unico modo che mantiene i dati
          leggibili su qualunque dispositivo;
        </li>
        <li>
          <strong>generare un codice di recupero</strong> e conservarlo in luogo
          sicuro e separato dal dispositivo. È facoltativo, viene mostrato una
          sola volta e non è recuperabile: custodirlo è responsabilità
          esclusiva dell’utente.
        </li>
      </ul>
      <p>
        La reimpostazione della password tramite email senza indicare quella
        vecchia cambia le credenziali di accesso ma <strong>non</strong> apre i
        contenuti già cifrati: senza il
        codice di recupero, e senza un dispositivo su cui l’app sia ancora
        sbloccata, i dati diventano definitivamente illeggibili. È una
        conseguenza inevitabile della cifratura end-to-end, non un difetto del
        Servizio.
      </p>

      <h2>6. Uso consentito, segnalazioni e sospensione</h2>
      <p>
        L’utente si impegna a utilizzare il Servizio in modo lecito e per
        finalità personali. In particolare, è vietato:
      </p>
      <ul>
        <li>
          abusare del Servizio o utilizzarlo in violazione di norme di legge o
          regolamentari applicabili;
        </li>
        <li>
          tentare accessi non autorizzati ai sistemi, ai server o ai dati di
          altri utenti;
        </li>
        <li>
          sovraccaricare, compromettere o interferire con il corretto
          funzionamento dell’infrastruttura tecnica del Servizio, anche tramite
          strumenti automatizzati;
        </li>
        <li>violare diritti di proprietà intellettuale o altri diritti di terzi;</li>
        <li>
          utilizzare il Servizio per scopi illeciti, fraudolenti o lesivi di
          diritti altrui;
        </li>
        <li>
          inserire nel Servizio dati personali di terzi senza averne titolo, o
          categorie particolari di dati ai sensi dell’art. 9 GDPR;
        </li>
        <li>
          scegliere un <strong>nome utente</strong>, una{" "}
          <strong>foto profilo</strong> o un nome o una foto di un gruppo
          offensivi, ingannevoli sull’identità di chi li usa, o tali da far
          credere a un collegamento con il Titolare o con l’assistenza del
          Servizio.
        </li>
      </ul>
      <p>
        <strong>Segnalazioni.</strong> Nome utente, foto profilo, nome e foto dei
        gruppi sono visibili agli altri membri del gruppo. Chi li ritiene
        contrari ai presenti Termini può segnalarli dall’app (scheda del
        gruppo, «Segnala») o scrivendo a {mail}. Le foto sono cifrate e il
        Titolare non può vederle: segnalandone una, l’app gli invia una copia
        della foto così come la vede chi segnala, che serve solo a esaminare la
        segnalazione (Privacy Policy, § 8). Il Titolare esamina le segnalazioni
        tempestivamente e può rimuovere il nome o la foto; un nome utente rimosso torna disponibile per altri
        utenti. Chi ha creato un gruppo può inoltre rimuoverne un membro, e ogni
        membro può uscire da un gruppo in qualsiasi momento.
      </p>
      <p>
        <strong>Sospensione e chiusura dell’account.</strong> Il Titolare può
        sospendere o chiudere un account soltanto in caso di: a) violazione grave
        o ripetuta dei presenti Termini; b) abuso del Servizio, o pericolo per la
        sua sicurezza o per quella di altri utenti; c) richiesta di un’autorità o
        obbligo di legge. Salvo urgenza o divieto di legge, lo comunica prima
        all’utente indicandone il motivo e, quando il motivo lo consente, gli
        lascia il tempo di esportare i propri dati.
      </p>

      <h2>7. Responsabilità dell’utente</h2>
      <p>
        L’utente risponde, nei limiti consentiti dalla legge applicabile:
      </p>
      <ul>
        <li>
          <strong>dei dati che inserisce</strong> e della loro esattezza: il
          Servizio si limita a registrare, calcolare e rappresentare ciò che
          l’utente immette, e non ne verifica la correttezza;
        </li>
        <li>
          <strong>delle decisioni</strong> — finanziarie, fiscali, patrimoniali o
          di altra natura — che assume sulla base dei dati, dei calcoli o dei
          report prodotti dal Servizio;
        </li>
        <li>
          <strong>dei propri backup</strong>: il Servizio mette a disposizione
          l’esportazione dei dati, ma spetta all’utente utilizzarla con la
          periodicità che ritiene adeguata;
        </li>
        <li>
          <strong>della sicurezza del proprio dispositivo</strong> e delle
          credenziali di accesso, incluse le protezioni di sistema come codice di
          sblocco e riconoscimento biometrico;
        </li>
        <li>
          <strong>di ciò che sceglie di condividere</strong> con altri utenti e
          delle persone che invita in un gruppo (§ 9);
        </li>
        <li>
          <strong>degli adempimenti fiscali e contabili</strong> che lo
          riguardano: il Servizio non li assolve né li sostituisce.
        </li>
      </ul>

      <h2>8. Dati e contenuti dell’utente</h2>
      <p>
        I dati e i contenuti inseriti dall’utente nel Servizio (movimenti,
        categorie, budget, ecc.) restano di esclusiva proprietà
        dell’utente. Il Titolare non ne rivendica alcuna titolarità e li tratta
        esclusivamente per erogare il Servizio, come descritto nella Privacy
        Policy.
      </p>
      <p>
        Si raccomanda all’utente di effettuare esportazioni e backup periodici
        dei propri dati tramite la funzione di export Excel disponibile nell’app.{" "}
        <strong>Il Servizio non costituisce un sistema di archiviazione
        garantita</strong>: nei limiti consentiti dalla legge, e salvo quanto
        previsto al § 12, il Titolare non risponde della perdita di dati
        derivante da malfunzionamenti tecnici, cessazione del Servizio o altri
        eventi al di fuori del suo controllo.
      </p>

      <h2>9. Condivisione tra utenti (funzione «Condivisione»)</h2>
      <p>
        Il Servizio consente di creare o unirsi a un gruppo e di condividere con
        gli altri membri, in modo <strong>selettivo e volontario</strong>,
        determinati conti, con permesso di sola lettura o di
        modifica. L’utente è l’unico responsabile di ciò che sceglie di
        condividere e delle persone che invita nel gruppo, ed è tenuto a
        rispettarne la riservatezza. Concedendo il permesso di modifica, l’utente
        accetta che altri membri possano aggiungere, modificare ed eliminare
        movimenti e movimenti ricorrenti nei conti condivisi, creare categorie e
        fornitori nei suoi dati, e che per farlo vedano i nomi delle sue
        categorie e dei suoi fornitori, tranne quelli esclusi dalla
        condivisione. La condivisione può essere revocata in qualsiasi
        momento.
      </p>
      <p>
        L’ingresso in un gruppo avviene tramite un <strong>codice di invito che
        scade dopo 7 giorni</strong> e che chi ha creato il gruppo può rigenerare
        in qualsiasi momento, invalidando i precedenti. Entrare in un gruppo{" "}
        <strong>non condivide nulla di per sé</strong>: finché l’utente non
        sceglie esplicitamente quali conti condividere, gli altri membri non
        vedono alcun suo dato.
      </p>
      <p>
        Il Titolare non interviene nei rapporti tra i membri di un gruppo e non
        risponde dell’uso che questi facciano delle informazioni ricevute, salvo
        quanto previsto al § 6 per le segnalazioni.
      </p>
      <p>
        Se un membro elimina il proprio account, le sue condivisioni cessano
        per tutti; se quel membro aveva <strong>creato il gruppo</strong>, il
        gruppo viene eliminato per tutti i membri, che conservano comunque i
        propri dati.
      </p>
      <p>
        <strong>La revoca non ha effetto retroattivo.</strong> I contenuti sono
        cifrati end-to-end: condividere significa consegnare a un altro membro
        la chiave con cui aprirli. Revocando la condivisione quel membro smette
        di ricevere aggiornamenti, ma <strong>ciò che ha già consultato o
        salvato sul proprio dispositivo resta in suo possesso</strong> e il
        Titolare non ha alcun modo tecnico di cancellarlo. È una conseguenza
        inevitabile della cifratura end-to-end, non un difetto del Servizio:
        l’utente ne tenga conto <em>prima</em> di condividere.
      </p>

      <h2>10. Nessuna consulenza finanziaria</h2>
      <p>
        I contenuti, i calcoli, i report e le visualizzazioni forniti dal
        Servizio hanno finalità
        esclusivamente informative e organizzative. Nulla di quanto presente in
        BudgetBase costituisce consulenza finanziaria, fiscale, contabile o di
        investimento, né sollecitazione al pubblico risparmio, né deve essere
        interpretato come tale. Il Titolare non è un intermediario finanziario né
        un consulente abilitato.
      </p>
      <p>
        Per decisioni finanziarie rilevanti l’utente è invitato a rivolgersi a
        professionisti qualificati.
      </p>

      <h2>11. Proprietà intellettuale e licenza d’uso</h2>
      <p>
        Il software, il nome «BudgetBase», il logo e gli elementi grafici
        dell’applicazione sono del Titolare. All’utente è concessa una licenza
        d’uso personale, non esclusiva, non trasferibile, non sublicenziabile e
        revocabile, limitata all’uso dell’app e del Servizio per le finalità
        previste dai presenti Termini; nessun altro diritto di proprietà
        intellettuale gli è trasferito.
      </p>
      <p>
        <strong>App scaricata da uno store.</strong> In questo caso la licenza
        d’uso dell’app è concessa da chi la pubblica sullo store (§ 2), per conto
        e su autorizzazione del Titolare, alle condizioni dello store: per l’App
        Store, il contratto di licenza standard di Apple (<em>Licensed
        Application End User License Agreement</em>). Quelle condizioni regolano
        l’app installata; i presenti Termini regolano il Servizio (account,
        sincronizzazione, condivisione), erogato dal Titolare, e le integrano
        dove queste lo consentono. I gestori degli store non sono parte dei
        presenti Termini e non rispondono del Servizio.
      </p>
      <p>
        L’app include componenti di terzi distribuiti con licenze open source
        (per esempio MIT, Apache 2.0, Mozilla Public License 2.0, SIL Open Font
        License), che restano dei rispettivi autori e sono regolati dalle
        proprie licenze. L’elenco completo, con gli avvisi di copyright e
        l’indirizzo da cui ottenere il codice sorgente dei componenti con
        licenza MPL, si trova nell’app in Impostazioni › Info e legale › Licenze
        open source.
      </p>

      <h2>12. Limitazione di responsabilità</h2>
      <p>
        Nei limiti consentiti dalla legge applicabile, il Titolare non risponde
        di perdita di dati, mancato guadagno, interruzione dell’attività o danni
        indiretti, incidentali o consequenziali derivanti dall’uso o
        dall’impossibilità di usare il Servizio.
      </p>
      <p>
        <strong>Cosa significa in concreto.</strong> Alcune responsabilità non
        possono essere escluse per legge: in particolare quelle per dolo o colpa
        grave (art. 1229 c.c.), per danni alla persona e i diritti che la
        normativa italiana ed europea riconosce ai consumatori in via
        inderogabile. Le limitazioni previste da questo articolo valgono quindi
        solo fin dove la legge le consente, e non oltre. Dove la legge non le
        consente, prevale la legge e il resto dei Termini resta valido.
      </p>

      <h2>13. Modifiche, sospensione e cessazione del Servizio</h2>
      <p>
        Il Titolare può modificare le funzioni del Servizio e sospenderlo
        temporaneamente per manutenzione, sicurezza o cause tecniche. Può
        cessarlo, in tutto o in parte, per ragioni tecniche, economiche o di
        legge, o per la chiusura del progetto: in tal caso lo annuncia nell’app o
        sul sito con almeno 30 giorni di preavviso, salvo forza maggiore o
        obblighi di legge che lo impediscano, così che l’utente possa esportare i
        propri dati. L’utente può cessare l’utilizzo del Servizio ed eliminare il
        proprio account in qualsiasi momento dalle impostazioni dell’app.
      </p>

      <h2>14. Modifiche ai Termini</h2>
      <p>
        Il Titolare può aggiornare i presenti Termini per adeguarli a cambi di
        legge, del Servizio o tecnici. La nuova versione è pubblicata con la data
        di aggiornamento e la versione in cima al documento.
      </p>
      <ul>
        <li>
          Valgono dalla pubblicazione soltanto le correzioni puramente
          editoriali (refusi, chiarimenti, aggiornamento di recapiti), senza
          alcun effetto su diritti e obblighi.
        </li>
        <li>
          Ogni altra modifica è presentata nell’app come nuova versione, con le
          stesse due caselle del § 1, e diventa vincolante solo se l’utente la
          accetta, con o senza account. Chi non la accetta non può continuare a
          usare il Servizio, ma dalla stessa schermata può comunque esportare i
          propri dati ed eliminarli (l’account, o i dati sul dispositivo),
          senza bisogno di scrivere all’assistenza.
        </li>
      </ul>

      <h2>15. Legge applicabile e foro competente</h2>
      <p>
        I presenti Termini sono regolati dalla legge italiana, nei limiti
        consentiti: la scelta non priva il consumatore della protezione delle
        norme inderogabili del Paese in cui risiede abitualmente (per chi
        risiede nell’Unione europea, art. 6 del Regolamento (CE) 593/2008,
        «Roma I»), né esclude le norme imperative di altri Paesi quando la legge
        ne prevede l’applicazione.
      </p>
      <p>
        Per le controversie con un consumatore restano fermi i fori che la legge
        gli riserva, in particolare quello del luogo in cui risiede o ha
        domicilio (art. 66‑bis del Codice del Consumo, d.lgs. 206/2005; per chi
        risiede nell’Unione europea, art. 18 del Regolamento (UE) 1215/2012).
        Negli altri casi è competente il giudice individuato dalla legge
        applicabile.
      </p>
      <p>
        I presenti Termini sono pubblicati in italiano e in inglese, e le due
        versioni hanno lo stesso valore; in caso di discrepanza vale
        l’interpretazione più favorevole all’utente. Se una clausola risultasse
        nulla o inefficace, le restanti conservano piena validità.
      </p>

      <h2>16. Approvazione specifica delle clausole</h2>
      <p>
        Ai sensi degli artt. 1341 e 1342 del Codice civile l’utente, con una
        casella apposita e separata da quella di accettazione dei Termini (nel
        modulo di registrazione, nella schermata che precede l’uso senza
        account o nella richiesta di accettare i Termini aggiornati), approva
        specificamente le seguenti
        clausole: § 6 (sospensione e chiusura dell’account), § 8 (limiti alla
        responsabilità per la perdita dei dati), § 12 (limitazione di
        responsabilità), § 13 (modifica, sospensione e cessazione del Servizio)
        e § 14 (modifiche ai Termini). L’approvazione non toglie al consumatore
        nessuna delle tutele che gli spettano per legge.
      </p>

      <h2>17. Contatti</h2>
      <p>
        Per qualsiasi comunicazione relativa ai presenti Termini: {mail}.
      </p>
    </>
  );
}

function TermsEn() {
  return (
    <>
      <h2>1. Scope and acceptance</h2>
      <p>
        These Terms and Conditions (the “Terms”) govern the use of BudgetBase (the
        “Service”), an app for personal budget management distributed through
        digital stores (App Store, Google Play and Microsoft Store) and, for Macs, also
        from the website. The BudgetBase public website only hosts information about
        the app, the legal documents and the Mac installer: it is not a
        version of the Service.
      </p>
      <p>
        <strong>How they are accepted.</strong> If you create an account, you
        accept the Terms by ticking the boxes in the sign-up form: your
        acceptance, with the version of the Terms and the time, is recorded on
        the Service’s servers. If you use the app without an account, you accept
        them with the same two boxes, on a screen the app shows before you
        start, and your acceptance, with the version and the time, is recorded
        on the device. If you do not accept the Terms, you may not use
        the Service.
      </p>
      <p>
        <strong>Minimum age.</strong> You must be at least{" "}
        <strong>18 years old</strong> to use the app, in every country. By
        accepting the Terms you declare that you are. In U.S. states whose laws
        require apps to verify age, the app also asks Apple for your age range
        and does not open for anyone under 18.
      </p>

      <h2>2. Who provides the Service</h2>
      <p>
        The Service is built and operated by <strong>{LEGAL_CONTROLLER}</strong>,
        a natural person resident in Italy (the “Owner”), who is the author and
        rights holder of the software and the data controller under Regulation
        (EU) 2016/679. For the Service and for personal data, the point of
        contact is the Owner: {mail}.
      </p>
      {LEGAL_PUBLISHER && (
        <p>
          The app is published on digital stores through the developer account
          held by <strong>{LEGAL_PUBLISHER}</strong>, under a written
          agreement with the Owner. Towards the stores and towards you, the
          account holder is the provider of the app (for the App Store, the
          “Application Provider”): they grant the app licence described in § 11
          and take on the responsibilities that the store’s terms assign to
          them, for example for support, warranties and claims relating to the
          app. They have no access to the data entered in the app. Under a
          written assignment from the Owner, they also handle requests about
          personal data (Privacy Policy, § 10): all requests, to them or to the
          Owner, are sent to the same address, {mail}.
        </p>
      )}

      <h2>3. Nature of the Service</h2>
      <p>
        BudgetBase is a personal project, <strong>free of charge and
        non-profit</strong>. It is not a professional service, not a financial or
        payment service; it holds no money and carries out no transactions on your
        behalf. It is a tool for recording and organising data that you enter
        yourself.
      </p>
      <p>
        The Service is provided “as is” and “as available”. To the extent
        permitted by applicable law, the Owner does not guarantee the continuity
        of the Service, the absence of errors, or its fitness for your specific
        purposes. The native app can work offline by storing data on the device
        and syncing it with the cloud when a connection is available.
      </p>
      <p>
        <strong>Two ways to use it.</strong> The native app can be used{" "}
        <strong>without an account</strong>, with your data staying on your
        device only, or <strong>with an account</strong>, which adds syncing
        across devices and sharing. The choice is yours and is made on first
        launch.
      </p>
      <p>
        In the no-account mode <strong>BudgetBase neither syncs nor transmits
        your data</strong>: it stays on your device, the Owner holds no copy of
        it, cannot recover it under any circumstances, and cannot provide any
        assistance if it is lost. It may end up in your operating system’s
        backups (for example iCloud or a backup on your computer), if you have
        turned them on: those backups are managed by you and by the system
        provider, not by the Owner. Uninstalling the app, losing the device or
        clearing the app’s data means the content is <strong>lost</strong>,
        unless you have an export or a system backup. Exporting periodically is
        the only backup the app offers and is solely your responsibility.
      </p>

      <h2>4. Territorial scope</h2>
      <p>
        The Service is operated from Italy and is available only in the
        countries where the Owner makes it available, on digital stores or from
        the website. The Owner may decide not to offer it, or to withdraw it, in
        individual countries, including to comply with local regulations. The
        choice of Italian law (§ 15) applies to the extent permitted and does not
        deprive you of the mandatory protections granted by the law of the
        country where you live.
      </p>

      <h2>5. Account and credentials</h2>
      <p>
        Registering requires creating an account with an email address and
        password. You:
      </p>
      <ul>
        <li>
          are responsible for keeping your credentials confidential and for the
          activity carried out through your account that is attributable to you,
          for example because you disclosed your credentials or kept them
          carelessly; the Owner remains liable for access caused by security
          flaws of the Service, within the limits of § 12;
        </li>
        <li>
          agree to choose a strong password, not to reuse it on other services and
          not to disclose it to third parties;
        </li>
        <li>agree to provide truthful, accurate and up-to-date information;</li>
        <li>
          agree to change your password immediately and to promptly notify the
          Owner at {mail} if you suspect unauthorized access to your account.
        </li>
      </ul>
      <p>
        The account is personal. You may not transfer it, share its credentials or
        allow third parties to use it.
      </p>
      <p>
        <strong>
          Your password is the key to your data, and no spare copy exists.
        </strong>{" "}
        Content is end-to-end encrypted: it opens only with your password, which
        the Owner neither knows nor can reconstruct. It follows that, if you
        forget it,{" "}
        <strong>
          neither the Owner nor the infrastructure provider can recover your data
        </strong>
        , and no support request can work around this limit. To reduce the risk
        you can, from the app’s settings:
      </p>
      <ul>
        <li>
          <strong>change your password from inside the app</strong>, providing
          your current one as well (the same applies if, when resetting it from
          the link received by email, you provide the old one): this is the only
          route that keeps your data readable on any device;
        </li>
        <li>
          <strong>generate a recovery code</strong> and keep it somewhere safe,
          separate from your device. It is optional, shown only once and cannot
          be retrieved again: keeping it is your responsibility alone.
        </li>
      </ul>
      <p>
        Resetting your password by email without providing the old one changes
        your sign-in credentials but does <strong>not</strong> open content that is already encrypted: without the
        recovery code, and without a device where the app is still unlocked, your
        data becomes permanently unreadable. This is an unavoidable consequence
        of end-to-end encryption, not a defect of the Service.
      </p>

      <h2>6. Permitted use, reports and suspension</h2>
      <p>
        You agree to use the Service lawfully and for personal purposes. In
        particular, it is prohibited to:
      </p>
      <ul>
        <li>abuse the Service or use it in breach of applicable laws;</li>
        <li>
          attempt unauthorized access to the systems, servers or data of other
          users;
        </li>
        <li>
          overload, compromise or interfere with the proper functioning of the
          Service’s technical infrastructure, including by automated means;
        </li>
        <li>infringe intellectual property rights or other third-party rights;</li>
        <li>use the Service for unlawful, fraudulent or harmful purposes;</li>
        <li>
          enter third parties’ personal data without being entitled to do so, or
          special categories of data within the meaning of Article 9 GDPR;
        </li>
        <li>
          choose a <strong>username</strong>, a <strong>profile photo</strong>{" "}
          or a group name or photo that is offensive, misleading as to who is
          using it, or liable to suggest a connection with the Owner or with the
          Service’s support.
        </li>
      </ul>
      <p>
        <strong>Reports.</strong> Usernames, profile photos and group names and
        photos are visible to the other members of the group. If you believe
        they breach these Terms, you can report them from the app (group page,
        “Report”) or by writing to {mail}. Photos are encrypted and the Owner
        cannot see them: when you report one, the app sends the Owner a copy of
        the photo as you see it, used only to review the report (Privacy
        Policy, § 8). The Owner reviews reports promptly and may remove the
        name or photo; a removed
        username becomes available to other users again. Whoever created a
        group can also remove a member from it, and every member can leave a
        group at any time.
      </p>
      <p>
        <strong>Suspension and closure of the account.</strong> The Owner may
        suspend or close an account only in case of: a) serious or repeated
        breach of these Terms; b) abuse of the Service, or a threat to its
        security or that of other users; c) a request from an authority or a
        legal obligation. Unless urgent or prohibited by law, the Owner notifies
        you in advance with the reason and, where the reason allows, gives you
        time to export your data.
      </p>

      <h2>7. Your responsibilities</h2>
      <p>To the extent permitted by applicable law, you are responsible:</p>
      <ul>
        <li>
          <strong>for the data you enter</strong> and its accuracy: the Service
          merely records, calculates and displays what you input, and does not
          verify it;
        </li>
        <li>
          <strong>for the decisions</strong> — financial, tax, asset-related or
          otherwise — that you make on the basis of the data, calculations or
          reports produced by the Service;
        </li>
        <li>
          <strong>for your own backups</strong>: the Service provides a data
          export feature, but it is up to you to use it as often as you consider
          appropriate;
        </li>
        <li>
          <strong>for the security of your device</strong> and access
          credentials, including system protections such as passcode and
          biometric unlock;
        </li>
        <li>
          <strong>for what you choose to share</strong> with other users and for
          the people you invite to a group (§ 9);
        </li>
        <li>
          <strong>for your tax and accounting obligations</strong>: the Service
          neither discharges nor replaces them.
        </li>
      </ul>

      <h2>8. User data and content</h2>
      <p>
        The data and content you enter in the Service (transactions, categories,
        budgets, etc.) remain your exclusive property. The Owner
        claims no ownership of them and processes them solely to provide the
        Service, as described in the Privacy Policy.
      </p>
      <p>
        You are encouraged to export and back up your data periodically using the
        Excel export feature.{" "}
        <strong>The Service is not a guaranteed storage system</strong>: to the
        extent permitted by law, and subject to § 12, the Owner is not liable for
        data loss resulting from technical malfunctions, discontinuation of the
        Service, or other events beyond its control.
      </p>

      <h2>9. Sharing between users (the “Sharing” feature)</h2>
      <p>
        The Service lets you create or join a group and share, in a{" "}
        <strong>selective and voluntary</strong> way, specific accounts with
        other members, with read-only or edit permission. You are
        solely responsible for what you choose to share and for the people you
        invite to the group, and must respect their privacy. By granting edit
        permission, you agree that other members may add, edit and delete
        transactions and recurring transactions in the shared accounts, create
        categories and vendors in your data, and that to do so they see the names
        of your categories and vendors, except those excluded from the share.
        Sharing can be revoked at any time.
      </p>
      <p>
        You join a group with an <strong>invite code that expires after 7
        days</strong>, and whoever created the group can regenerate it at any
        time, invalidating previous ones. Joining a group{" "}
        <strong>does not share anything by itself</strong>: until you explicitly
        choose which accounts to share, other members see none of your data.
      </p>
      <p>
        The Owner does not intervene in the relationships between group members
        and is not liable for the use they make of the information they receive,
        except as provided in § 6 for reports.
      </p>
      <p>
        If a member deletes their account, their shares end for everyone; if
        that member had <strong>created the group</strong>, the group is deleted
        for all members, who nonetheless keep their own data.
      </p>
      <p>
        <strong>Revoking access is not retroactive.</strong> Content is
        end-to-end encrypted: sharing means handing another member the key that
        opens it. Revoking a share stops that member from receiving further
        updates, but{" "}
        <strong>whatever they have already viewed or saved on their own device
        remains in their possession</strong>, and the Owner has no technical
        means of deleting it. This is an unavoidable consequence of end-to-end
        encryption, not a defect of the Service: please take it into account{" "}
        <em>before</em> sharing.
      </p>

      <h2>10. No financial advice</h2>
      <p>
        The content, calculations, reports and visualizations provided by the
        Service are for
        informational and organizational purposes only. Nothing in BudgetBase
        constitutes financial, tax, accounting or investment advice, nor an offer
        of securities to the public, nor should it be interpreted as such. The
        Owner is neither a financial intermediary nor a licensed adviser.
      </p>
      <p>
        For significant financial decisions, consult qualified professionals.
      </p>

      <h2>11. Intellectual property and licence</h2>
      <p>
        The software, the name “BudgetBase”, the logo and the graphic elements of
        the application belong to the Owner. You are granted a personal,
        non-exclusive, non-transferable, non-sublicensable and revocable
        licence, limited to using the app and the Service for the purposes set
        out in these Terms; no other intellectual property right is transferred
        to you.
      </p>
      <p>
        <strong>App downloaded from a store.</strong> In this case the licence
        to use the app is granted by whoever publishes it on the store (§ 2), on
        the Owner’s behalf and with the Owner’s authorisation, under the store’s
        terms: for the App Store, Apple’s standard Licensed Application End User
        License Agreement. Those terms govern the installed app; these Terms
        govern the Service (account, sync, sharing), which the Owner provides,
        and supplement the store’s terms where these allow it. Store operators
        are not parties to these Terms and are not responsible for the Service.
      </p>
      <p>
        The app includes third-party components distributed under open-source
        licences (for example MIT, Apache 2.0, Mozilla Public License 2.0, SIL
        Open Font License), which remain the property of their respective
        authors and are governed by their own licences. The full list, with the
        copyright notices and where to obtain the source code of the
        MPL-licensed components, is available in the app under Settings › Info
        and legal › Open-source licences.
      </p>

      <h2>12. Limitation of liability</h2>
      <p>
        To the extent permitted by applicable law, the Owner is not liable for
        loss of data, loss of profit, business interruption, or indirect,
        incidental or consequential damages arising from the use of, or
        inability to use, the Service.
      </p>
      <p>
        <strong>What this means in practice.</strong> Some liabilities cannot be
        excluded by law: in particular liability for wilful misconduct or gross
        negligence (Article 1229 of the Italian Civil Code), liability for
        personal injury, and the rights that Italian and European law grant to
        consumers on a mandatory basis. The limitations in this section therefore
        apply only as far as the law allows, and no further. Where the law does
        not allow them, the law prevails and the remainder of these Terms stays in
        force.
      </p>

      <h2>13. Changes, suspension and discontinuation of the Service</h2>
      <p>
        The Owner may change the features of the Service and suspend it
        temporarily for maintenance, security or technical reasons. The Owner
        may discontinue it, in whole or in part, for technical, economic or legal
        reasons, or because the project ends: in that case the Owner announces it
        in the app or on the website at least 30 days in advance, unless force
        majeure or legal obligations prevent it, so that you can export your
        data. You may stop using the Service and delete your account at any time
        from the app settings.
      </p>

      <h2>14. Changes to the Terms</h2>
      <p>
        The Owner may update these Terms to reflect changes in the law, in the
        Service or in technology. The new version is published with the update
        date and the version shown at the top of the document.
      </p>
      <ul>
        <li>
          Only purely editorial corrections (typos, clarifications, updated
          contact details), with no effect on rights and obligations, apply
          from publication.
        </li>
        <li>
          Any other change is presented in the app as a new version, with the
          same two boxes as in § 1, and becomes binding only if you accept it,
          with or without an account. If you do not accept it you cannot keep
          using the Service, but from the same screen you can still export your
          data and delete it (your account, or the data on your device),
          without having to write to support.
        </li>
      </ul>

      <h2>15. Governing law and jurisdiction</h2>
      <p>
        These Terms are governed by Italian law, to the extent permitted: this
        choice does not deprive consumers of the protection of the mandatory
        rules of their country of habitual residence (for residents of the
        European Union, Article 6 of Regulation (EC) 593/2008, “Rome I”), nor
        does it exclude the overriding mandatory rules of other countries where
        the law provides for their application.
      </p>
      <p>
        For disputes with a consumer, the courts that the law reserves to the
        consumer remain available, in particular those of the place where the
        consumer lives or is domiciled (Article 66-bis of the Italian Consumer
        Code, Legislative Decree 206/2005; for residents of the European Union,
        Article 18 of Regulation (EU) 1215/2012). In all other cases, the court
        designated by the applicable law has jurisdiction.
      </p>
      <p>
        These Terms are published in Italian and English, and both versions
        have the same value; in case of any discrepancy, the interpretation
        most favourable to you applies. If any provision is held void
        or unenforceable, the remaining provisions stay in full force and
        effect.
      </p>

      <h2>16. Specific approval of clauses</h2>
      <p>
        Under Articles 1341 and 1342 of the Italian Civil Code, by ticking a
        dedicated box, separate from the one accepting the Terms (in the
        sign-up form, on the screen before using the app without an account, or
        in the request to accept updated Terms), you specifically approve the following clauses: § 6 (suspension
        and closure of the account), § 8 (limits on liability for data loss),
        § 12 (limitation of liability), § 13 (changes, suspension and
        discontinuation of the Service) and § 14 (changes to the Terms). This
        approval does not take away any protection that consumers enjoy by law.
      </p>

      <h2>17. Contact</h2>
      <p>For any communication relating to these Terms: {mail}.</p>
    </>
  );
}
