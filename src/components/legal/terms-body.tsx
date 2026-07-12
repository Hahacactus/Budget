import * as React from "react";
import { LEGAL_EMAIL, LEGAL_CONTROLLER, type LegalLocale } from "./legal-meta";

// Corpo dei Termini di Servizio, condiviso tra pagina web pubblica e viewer in-app.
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
        Servizio»), un’app per la gestione del budget personale disponibile via
        web e come app nativa. Utilizzando il Servizio, l’utente dichiara di aver
        letto, compreso e accettato integralmente i presenti Termini. Se l’utente
        non accetta i Termini, è tenuto a non utilizzare il Servizio.
      </p>

      <h2>2. Natura del Servizio</h2>
      <p>
        BudgetBase è un progetto personale, senza scopo di lucro, offerto
        gratuitamente da <strong>{LEGAL_CONTROLLER}</strong> («il Titolare»). Il
        Servizio è fornito «così com’è» (<em>as is</em>) e «come disponibile» (
        <em>as available</em>). Nei limiti consentiti dalla legge applicabile, il
        Titolare non garantisce la continuità del Servizio, l’assenza di errori o
        l’idoneità a scopi specifici dell’utente. L’app nativa può funzionare
        offline salvando i dati sul dispositivo e sincronizzandoli con il cloud
        quando torna la connessione.
      </p>

      <h2>3. Account e credenziali</h2>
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
          si impegna a fornire informazioni veritiere, accurate e aggiornate;
        </li>
        <li>
          si impegna a notificare tempestivamente al Titolare qualsiasi accesso
          non autorizzato al proprio account, scrivendo a {mail}.
        </li>
      </ul>

      <h2>4. Uso consentito</h2>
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
          funzionamento dell’infrastruttura tecnica del Servizio;
        </li>
        <li>violare diritti di proprietà intellettuale o altri diritti di terzi;</li>
        <li>
          utilizzare il Servizio per scopi illeciti, fraudolenti o lesivi di
          diritti altrui.
        </li>
      </ul>

      <h2>5. Dati e contenuti dell’utente</h2>
      <p>
        I dati e i contenuti inseriti dall’utente nel Servizio (movimenti,
        categorie, budget, investimenti, ecc.) restano di esclusiva proprietà
        dell’utente. Il Titolare non ne rivendica alcuna titolarità e li tratta
        esclusivamente per erogare il Servizio, come descritto nella Privacy
        Policy.
      </p>
      <p>
        Si raccomanda all’utente di effettuare esportazioni e backup periodici
        dei propri dati tramite la funzione di export Excel disponibile nell’app.{" "}
        <strong>Il Servizio non costituisce un sistema di archiviazione
        garantita</strong>: il Titolare non risponde della perdita di dati
        derivante da malfunzionamenti tecnici, cessazione del Servizio o altri
        eventi al di fuori del suo controllo.
      </p>

      <h2>6. Condivisione tra utenti (funzione «Condivisione»)</h2>
      <p>
        Il Servizio consente di creare o unirsi a un gruppo e di condividere con
        gli altri membri, in modo <strong>selettivo e volontario</strong>,
        determinati conti e portafogli, con permesso di sola lettura o di
        modifica. L’utente è l’unico responsabile di ciò che sceglie di
        condividere e delle persone che invita nel gruppo, ed è tenuto a rispettarne
        la riservatezza. Concedendo il permesso di modifica, l’utente accetta che
        altri membri possano aggiungere o eliminare movimenti nei conti condivisi.
        La condivisione può essere revocata in qualsiasi momento.
      </p>

      <h2>7. Nessuna consulenza finanziaria — dati di mercato</h2>
      <p>
        I contenuti, i calcoli, i report e le visualizzazioni forniti dal
        Servizio, inclusa la sezione <strong>Investimenti</strong>, hanno finalità
        esclusivamente informative e organizzative. Nulla di quanto presente in
        BudgetBase costituisce consulenza finanziaria, fiscale, contabile o di
        investimento, né deve essere interpretato come tale. Le quotazioni e i
        grafici provengono da <strong>fornitori terzi</strong> e possono essere
        ritardati, incompleti o inesatti; il Titolare non ne garantisce
        l’accuratezza né la continua disponibilità. Per decisioni finanziarie
        rilevanti l’utente è invitato a rivolgersi a professionisti qualificati.
      </p>

      <h2>8. Proprietà intellettuale</h2>
      <p>
        Il software, il nome «BudgetBase», il logo e gli elementi grafici
        dell’applicazione sono di proprietà del Titolare. L’uso del Servizio non
        trasferisce all’utente alcun diritto di proprietà intellettuale: è
        concessa una licenza d’uso personale, non esclusiva, non trasferibile,
        non sublicenziabile e revocabile, limitata all’accesso e all’utilizzo del
        Servizio per le finalità previste dai presenti Termini.
      </p>

      <h2>9. Limitazione di responsabilità</h2>
      <p>
        Nei limiti massimi consentiti dalla legge applicabile, il Titolare non è
        responsabile per perdita di dati, mancato guadagno, interruzione
        dell’attività o danni indiretti, incidentali o consequenziali derivanti
        dall’uso o dall’impossibilità di usare il Servizio.
      </p>
      <p>
        Restano in ogni caso impregiudicati i diritti inderogabili riconosciuti
        ai consumatori dalla normativa italiana ed europea: nessuna disposizione
        dei presenti Termini esclude o limita una responsabilità che non può
        essere legalmente esclusa o limitata.
      </p>

      <h2>10. Modifiche, sospensione e cessazione</h2>
      <p>
        Il Titolare si riserva il diritto di modificare, sospendere o cessare il
        Servizio, in tutto o in parte, in qualsiasi momento, adoperandosi per
        fornire un ragionevole preavviso quando ciò sia ragionevolmente
        possibile. L’utente può cessare l’utilizzo del Servizio ed eliminare il
        proprio account in qualsiasi momento dalle impostazioni dell’app.
      </p>

      <h2>11. Modifiche ai Termini</h2>
      <p>
        Il Titolare può aggiornare i presenti Termini. Le modifiche saranno
        pubblicate con la nuova data di aggiornamento indicata in cima al
        documento. L’uso continuato del Servizio dopo la pubblicazione delle
        modifiche costituisce accettazione dei nuovi Termini. In caso di modifiche
        sostanziali, il Titolare si adopererà per informare gli utenti con un
        avviso nell’app.
      </p>

      <h2>12. Legge applicabile e foro competente</h2>
      <p>
        I presenti Termini sono regolati dalla legge italiana. Per qualsiasi
        controversia sarà competente il Tribunale del luogo di residenza o
        domicilio del Titolare, fatti salvi i fori inderogabili previsti a tutela
        dei consumatori — in particolare il foro del luogo di residenza o
        domicilio elettivo del consumatore, ai sensi degli artt. 33 e ss. del
        Codice del Consumo (d.lgs. 206/2005). I presenti Termini sono pubblicati
        in italiano e in inglese; in caso di discrepanza prevale la versione
        italiana.
      </p>

      <h2>13. Contatti</h2>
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
        “Service”), an app for personal budget management available on the web and
        as a native app. By using the Service, you declare that you have read,
        understood and fully accepted these Terms. If you do not accept the Terms,
        you must not use the Service.
      </p>

      <h2>2. Nature of the Service</h2>
      <p>
        BudgetBase is a personal, non-profit project offered free of charge by{" "}
        <strong>{LEGAL_CONTROLLER}</strong> (the “Owner”). The Service is provided
        “as is” and “as available”. To the extent permitted by applicable law, the
        Owner does not guarantee the continuity of the Service, the absence of
        errors, or its fitness for your specific purposes. The native app can work
        offline by storing data on the device and syncing it with the cloud when a
        connection is available.
      </p>

      <h2>3. Account and credentials</h2>
      <p>
        Registering requires creating an account with an email address and
        password. You:
      </p>
      <ul>
        <li>
          are responsible for keeping your credentials confidential and for all
          activity carried out through your account;
        </li>
        <li>agree to provide truthful, accurate and up-to-date information;</li>
        <li>
          agree to promptly notify the Owner of any unauthorized access to your
          account, by writing to {mail}.
        </li>
      </ul>

      <h2>4. Permitted use</h2>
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
          Service’s technical infrastructure;
        </li>
        <li>infringe intellectual property rights or other third-party rights;</li>
        <li>use the Service for unlawful, fraudulent or harmful purposes.</li>
      </ul>

      <h2>5. User data and content</h2>
      <p>
        The data and content you enter in the Service (transactions, categories,
        budgets, investments, etc.) remain your exclusive property. The Owner
        claims no ownership of them and processes them solely to provide the
        Service, as described in the Privacy Policy.
      </p>
      <p>
        You are encouraged to export and back up your data periodically using the
        Excel export feature.{" "}
        <strong>The Service is not a guaranteed storage system</strong>: the Owner
        is not liable for data loss resulting from technical malfunctions,
        discontinuation of the Service, or other events beyond its control.
      </p>

      <h2>6. Sharing between users (the “Sharing” feature)</h2>
      <p>
        The Service lets you create or join a group and share, in a{" "}
        <strong>selective and voluntary</strong> way, specific accounts and
        portfolios with other members, with read-only or edit permission. You are
        solely responsible for what you choose to share and for the people you
        invite to the group, and must respect their privacy. By granting edit
        permission, you agree that other members may add or delete transactions in
        the shared accounts. Sharing can be revoked at any time.
      </p>

      <h2>7. No financial advice — market data</h2>
      <p>
        The content, calculations, reports and visualizations provided by the
        Service, including the <strong>Investments</strong> section, are for
        informational and organizational purposes only. Nothing in BudgetBase
        constitutes financial, tax, accounting or investment advice, nor should it
        be interpreted as such. Prices and charts are provided by{" "}
        <strong>third-party providers</strong> and may be delayed, incomplete or
        inaccurate; the Owner does not guarantee their accuracy or continued
        availability. For significant financial decisions, consult qualified
        professionals.
      </p>

      <h2>8. Intellectual property</h2>
      <p>
        The software, the name “BudgetBase”, the logo and the graphic elements of the
        application are the property of the Owner. Use of the Service transfers no
        intellectual property rights to you: you are granted a personal,
        non-exclusive, non-transferable, non-sublicensable and revocable licence,
        limited to accessing and using the Service for the purposes set out in
        these Terms.
      </p>

      <h2>9. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by applicable law, the Owner is not liable
        for loss of data, loss of profit, business interruption, or indirect,
        incidental or consequential damages arising from the use of, or inability
        to use, the Service.
      </p>
      <p>
        In any case, the mandatory rights granted to consumers under Italian and
        European law remain unaffected: nothing in these Terms excludes or limits
        any liability that cannot lawfully be excluded or limited.
      </p>

      <h2>10. Changes, suspension and termination</h2>
      <p>
        The Owner reserves the right to modify, suspend or discontinue the
        Service, in whole or in part, at any time, endeavouring to give reasonable
        notice where reasonably possible. You may stop using the Service and delete
        your account at any time from the app settings.
      </p>

      <h2>11. Changes to the Terms</h2>
      <p>
        The Owner may update these Terms. Changes will be published with the new
        update date shown at the top of the document. Continued use of the Service
        after the changes are published constitutes acceptance of the new Terms.
        For material changes, the Owner will endeavour to inform users with a
        notice in the app.
      </p>

      <h2>12. Governing law and jurisdiction</h2>
      <p>
        These Terms are governed by Italian law. Any dispute shall be subject to
        the jurisdiction of the court of the Owner’s place of residence or
        domicile, without prejudice to the mandatory venues provided by
        consumer-protection law — in particular the court of the consumer’s place
        of residence or elected domicile (Articles 33 et seq. of the Italian
        Consumer Code, Legislative Decree 206/2005). These Terms are published in
        Italian and English; in case of any discrepancy, the Italian version
        prevails.
      </p>

      <h2>13. Contact</h2>
      <p>For any communication relating to these Terms: {mail}.</p>
    </>
  );
}
