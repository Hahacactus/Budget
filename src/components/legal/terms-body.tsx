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
// colpa grave. Il testo qui sotto sta gia' vicino al massimo opponibile.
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
        informazioni sull’app, i documenti legali e il file d’installazione per Mac: non è una versione del Servizio. Utilizzando il
        Servizio, l’utente dichiara di aver
        letto, compreso e accettato integralmente i presenti Termini. Se l’utente
        non accetta i Termini, è tenuto a non utilizzare il Servizio.
      </p>
      <p>
        <strong>Età minima.</strong> Per scaricare e usare l’app occorre avere
        almeno 14 anni; negli Stati Uniti d’America e in India, almeno 18.
        Accettando i presenti Termini l’utente dichiara di avere l’età richiesta
        nel Paese in cui si trova. Negli Stati degli USA in cui la legge obbliga
        le app a verificare l’età, l’app chiede ad Apple la fascia d’età
        dell’utente e non si apre a chi ha meno di 18 anni.
      </p>

      <h2>2. Chi eroga il Servizio</h2>
      <p>
        Il Servizio è realizzato e gestito da{" "}
        <strong>{LEGAL_CONTROLLER}</strong>, persona fisica residente in Italia
        («il Titolare»), che è anche Titolare del trattamento dei dati personali
        ai sensi del Regolamento (UE) 2016/679. Il Titolare è il solo referente
        per qualsiasi questione relativa al Servizio e ai dati: {mail}.
      </p>
      {LEGAL_PUBLISHER && (
        <p>
          L’app è distribuita sugli store digitali attraverso l’account
          sviluppatore intestato a <strong>{LEGAL_PUBLISHER}</strong>, che ne è
          l’intestatario ai soli fini della pubblicazione e del rapporto
          contrattuale con il gestore dello store.{" "}
          <strong>
            L’intestatario dell’account non partecipa allo sviluppo né alla
            gestione del Servizio e non tratta i dati personali degli utenti
          </strong>
          : ogni comunicazione va indirizzata al Titolare.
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
        quando torna la connessione. Trattandosi di una prestazione gratuita, il
        grado di diligenza esigibile è valutato con minor rigore, nei limiti
        dell’art. 1229 c.c.
      </p>
      <p>
        <strong>Due modalità d’uso.</strong> L’app nativa può essere usata{" "}
        <strong>senza account</strong>, con i dati esclusivamente sul
        dispositivo, oppure <strong>con un account</strong>, che aggiunge
        sincronizzazione fra dispositivi e condivisione. La scelta è dell’utente
        e si compie al primo avvio.
      </p>
      <p>
        Nella modalità senza account l’utente è consapevole che i propri dati
        esistono in <strong>una sola copia, sul suo dispositivo</strong>: il
        Titolare non ne detiene alcuna copia, non può recuperarli in nessun caso
        e non può fornire assistenza in caso di perdita. Disinstallando l’app,
        perdendo il dispositivo o cancellando i dati dell’applicazione i
        contenuti <strong>sono perduti in modo definitivo</strong>.
        L’esportazione periodica è l’unica forma di backup disponibile ed è
        onere esclusivo dell’utente.
      </p>

      <h2>4. Ambito territoriale</h2>
      <p>
        Il Servizio è erogato dall’Italia ed è distribuito, tramite gli store
        digitali, nei Paesi in cui il Titolare sceglie di renderlo disponibile.
        Il Titolare può non offrirlo, o ritirarlo, in singoli Paesi, anche per
        rispettare normative locali. Chi usa il Servizio fuori dall’Italia è
        responsabile del rispetto delle norme locali che riguardano il proprio
        utilizzo; restano in ogni caso salve le tutele inderogabili che la legge
        del Paese di residenza riconosce al consumatore (vedi § 15).
      </p>

      <h2>5. Account e credenziali</h2>
      <p>
        La registrazione richiede la creazione di un account tramite indirizzo
        email e password. L’utente:
      </p>
      <ul>
        <li>
          è responsabile della riservatezza delle proprie credenziali e di tutte
          le attività svolte tramite il proprio account;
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

      <h2>6. Uso consentito</h2>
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
          scegliere un <strong>nome utente</strong> o una{" "}
          <strong>foto profilo</strong> offensivi, ingannevoli sull’identità di
          chi li usa, o tali da far credere a un collegamento con il Titolare o
          con l’assistenza del Servizio. Il Titolare può rimuovere un nome
          utente o una foto che violino questa regola; il nome torna così
          disponibile per altri utenti.
        </li>
      </ul>
      <p>
        In caso di violazione, il Titolare può sospendere o chiudere l’account,
        dandone comunicazione all’utente quando ciò sia possibile e non
        pregiudichi la sicurezza del Servizio o di altri utenti.
      </p>

      <h2>7. Responsabilità dell’utente</h2>
      <p>
        L’utente è l’unico responsabile, nei limiti consentiti dalla legge
        applicabile:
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
      <p>
        L’utente tiene indenne il Titolare da pretese di terzi derivanti da un
        proprio uso del Servizio in violazione dei presenti Termini o della
        legge, nei limiti in cui tale manleva sia validamente opponibile.
      </p>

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
        garantita</strong>: nei limiti consentiti dalla legge, il Titolare non
        risponde della perdita di dati derivante da malfunzionamenti tecnici,
        cessazione del Servizio o altri eventi al di fuori del suo controllo.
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
        risponde dell’uso che questi facciano delle informazioni ricevute.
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

      <h2>11. Proprietà intellettuale</h2>
      <p>
        Il software, il nome «BudgetBase», il logo e gli elementi grafici
        dell’applicazione sono di proprietà del Titolare. L’uso del Servizio non
        trasferisce all’utente alcun diritto di proprietà intellettuale: è
        concessa una licenza d’uso personale, non esclusiva, non trasferibile,
        non sublicenziabile e revocabile, limitata all’accesso e all’utilizzo del
        Servizio per le finalità previste dai presenti Termini.
      </p>
      <p>
        L’app include componenti di terzi distribuiti con licenze open source
        (per esempio MIT, Apache 2.0, SIL Open Font License), che restano dei
        rispettivi autori e sono regolati dalle proprie licenze. L’elenco
        completo, con i relativi avvisi di copyright, si trova nell’app in
        Impostazioni › Info e legale › Licenze open source.
      </p>

      <h2>12. Limitazione di responsabilità</h2>
      <p>
        Nei limiti massimi consentiti dalla legge applicabile, il Titolare non è
        responsabile per perdita di dati, mancato guadagno, interruzione
        dell’attività o danni indiretti, incidentali o consequenziali derivanti
        dall’uso o dall’impossibilità di usare il Servizio.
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

      <h2>13. Modifiche, sospensione e cessazione</h2>
      <p>
        Il Titolare si riserva il diritto di modificare, sospendere o cessare il
        Servizio, in tutto o in parte, in qualsiasi momento, adoperandosi per
        fornire un ragionevole preavviso quando ciò sia ragionevolmente
        possibile, così da consentire all’utente di esportare i propri dati.
        L’utente può cessare l’utilizzo del Servizio ed eliminare il proprio
        account in qualsiasi momento dalle impostazioni dell’app.
      </p>

      <h2>14. Modifiche ai Termini</h2>
      <p>
        Il Titolare può aggiornare i presenti Termini. Le modifiche saranno
        pubblicate con la nuova data di aggiornamento indicata in cima al
        documento. In caso di modifiche sostanziali, il Titolare si adopererà per
        informare gli utenti, per esempio con un avviso nell’app o sul sito. L’uso continuato del
        Servizio dopo la pubblicazione delle modifiche costituisce accettazione
        dei nuovi Termini; l’utente che non intenda accettarle può cessare
        l’utilizzo ed eliminare il proprio account.
      </p>

      <h2>15. Legge applicabile e foro competente</h2>
      <p>
        I presenti Termini sono regolati dalla legge italiana. Per qualsiasi
        controversia sarà competente il Tribunale del luogo di residenza o
        domicilio del Titolare, fatti salvi i fori inderogabili previsti a tutela
        dei consumatori — in particolare il foro del luogo di residenza o
        domicilio elettivo del consumatore, ai sensi degli artt. 33 e ss. del
        Codice del Consumo (d.lgs. 206/2005).
      </p>
      <p>
        Il consumatore residente in un altro Stato conserva in ogni caso la
        protezione delle disposizioni inderogabili del proprio Paese di residenza
        abituale, ai sensi dell’art. 6 del Regolamento (CE) 593/2008 («Roma I»).
        I presenti Termini sono pubblicati in italiano e in inglese; in caso di
        discrepanza prevale la versione italiana.
      </p>
      <p>
        Se una clausola dei presenti Termini risultasse nulla o inefficace, le
        restanti clausole conservano piena validità.
      </p>

      <h2>16. Contatti</h2>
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
        version of the Service. By using the Service, you declare that you have read,
        understood and fully accepted these Terms. If you do not accept the Terms,
        you must not use the Service.
      </p>
      <p>
        <strong>Minimum age.</strong> You must be at least 14 years old to
        download and use the app; in the United States of America and in India,
        at least 18. By accepting these Terms you declare that you meet the age
        required where you are. In U.S. states whose laws require apps to verify
        age, the app asks Apple for your age range and does not open for anyone
        under 18.
      </p>

      <h2>2. Who provides the Service</h2>
      <p>
        The Service is built and operated by <strong>{LEGAL_CONTROLLER}</strong>,
        a natural person resident in Italy (the “Owner”), who is also the data
        controller under Regulation (EU) 2016/679. The Owner is the sole point of
        contact for any matter concerning the Service and your data: {mail}.
      </p>
      {LEGAL_PUBLISHER && (
        <p>
          The app is distributed on digital stores through the developer account
          held by <strong>{LEGAL_PUBLISHER}</strong>, who holds it solely for the
          purposes of publication and of the contractual relationship with the
          store operator.{" "}
          <strong>
            The account holder takes no part in the development or operation of
            the Service and does not process users’ personal data
          </strong>
          : all communications should be addressed to the Owner.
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
        and syncing it with the cloud when a connection is available. As the
        Service is provided free of charge, the standard of diligence required of
        the Owner is assessed less strictly, within the limits of Article 1229 of
        the Italian Civil Code.
      </p>
      <p>
        <strong>Two ways to use it.</strong> The native app can be used{" "}
        <strong>without an account</strong>, with your data staying on your
        device only, or <strong>with an account</strong>, which adds syncing
        across devices and sharing. The choice is yours and is made on first
        launch.
      </p>
      <p>
        In the no-account mode you acknowledge that your data exists in{" "}
        <strong>a single copy, on your device</strong>: the Owner holds no copy
        of it, cannot recover it under any circumstances, and cannot provide any
        assistance if it is lost. Uninstalling the app, losing the device or
        clearing the app’s data means the content is{" "}
        <strong>permanently lost</strong>. Exporting periodically is the only
        backup available and is solely your responsibility.
      </p>

      <h2>4. Territorial scope</h2>
      <p>
        The Service is operated from Italy and is distributed, through digital
        stores, in the countries where the Owner chooses to make it available.
        The Owner may decide not to offer it, or to withdraw it, in individual
        countries, including to comply with local regulations. If you use the
        Service outside Italy, you are responsible for complying with the local
        rules that apply to your use; in any case, the mandatory protections
        granted to consumers by the law of your country of residence remain
        unaffected (see § 15).
      </p>

      <h2>5. Account and credentials</h2>
      <p>
        Registering requires creating an account with an email address and
        password. You:
      </p>
      <ul>
        <li>
          are responsible for keeping your credentials confidential and for all
          activity carried out through your account;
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

      <h2>6. Permitted use</h2>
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
          choose a <strong>username</strong> or a{" "}
          <strong>profile photo</strong> that is offensive, misleading as to who
          is using it, or liable to suggest a connection with the Owner or with
          the Service’s support. The Owner may remove a username or photo that
          breaches this rule; the name then becomes available to other users
          again.
        </li>
      </ul>
      <p>
        In the event of a breach, the Owner may suspend or close your account,
        notifying you where this is possible and does not prejudice the security
        of the Service or of other users.
      </p>

      <h2>7. Your responsibilities</h2>
      <p>
        To the extent permitted by applicable law, you are solely responsible:
      </p>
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
      <p>
        You will hold the Owner harmless from third-party claims arising from your
        use of the Service in breach of these Terms or of the law, to the extent
        such an indemnity is validly enforceable.
      </p>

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
        extent permitted by law, the Owner is not liable for data loss resulting
        from technical malfunctions, discontinuation of the Service, or other
        events beyond its control.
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
        and is not liable for the use they make of the information they receive.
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

      <h2>11. Intellectual property</h2>
      <p>
        The software, the name “BudgetBase”, the logo and the graphic elements of the
        application are the property of the Owner. Use of the Service transfers no
        intellectual property rights to you: you are granted a personal,
        non-exclusive, non-transferable, non-sublicensable and revocable licence,
        limited to accessing and using the Service for the purposes set out in
        these Terms.
      </p>
      <p>
        The app includes third-party components distributed under open-source
        licences (for example MIT, Apache 2.0, SIL Open Font License), which
        remain the property of their respective authors and are governed by
        their own licences. The full list, with the related copyright notices,
        is available in the app under Settings › Info and legal › Open-source licences.
      </p>

      <h2>12. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by applicable law, the Owner is not liable
        for loss of data, loss of profit, business interruption, or indirect,
        incidental or consequential damages arising from the use of, or inability
        to use, the Service.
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

      <h2>13. Changes, suspension and termination</h2>
      <p>
        The Owner reserves the right to modify, suspend or discontinue the
        Service, in whole or in part, at any time, endeavouring to give reasonable
        notice where reasonably possible, so that you can export your data. You
        may stop using the Service and delete your account at any time from the
        app settings.
      </p>

      <h2>14. Changes to the Terms</h2>
      <p>
        The Owner may update these Terms. Changes will be published with the new
        update date shown at the top of the document. For material changes, the
        Owner will endeavour to inform users, for example with a notice in the
        app or on the website. Continued
        use of the Service after the changes are published constitutes acceptance
        of the new Terms; if you do not wish to accept them, you may stop using
        the Service and delete your account.
      </p>

      <h2>15. Governing law and jurisdiction</h2>
      <p>
        These Terms are governed by Italian law. Any dispute shall be subject to
        the jurisdiction of the court of the Owner’s place of residence or
        domicile, without prejudice to the mandatory venues provided by
        consumer-protection law — in particular the court of the consumer’s place
        of residence or elected domicile (Articles 33 et seq. of the Italian
        Consumer Code, Legislative Decree 206/2005).
      </p>
      <p>
        Consumers resident in another State retain in any case the protection of
        the mandatory provisions of their country of habitual residence, pursuant
        to Article 6 of Regulation (EC) 593/2008 (“Rome I”). These Terms are
        published in Italian and English; in case of any discrepancy, the Italian
        version prevails.
      </p>
      <p>
        If any provision of these Terms is held void or unenforceable, the
        remaining provisions shall remain in full force and effect.
      </p>

      <h2>16. Contact</h2>
      <p>For any communication relating to these Terms: {mail}.</p>
    </>
  );
}
