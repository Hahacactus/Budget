import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import { getPublicLocale } from "@/lib/i18n/server-locale";

const EMAIL = "lollofilipetta@gmail.com";

export function generateMetadata(): Metadata {
  const en = getPublicLocale() === "en";
  return {
    title: en ? "Terms & Conditions — iVault" : "Termini e Condizioni — iVault",
    description: en
      ? "Terms and conditions of use for iVault, a free web app for personal budget management."
      : "Termini e condizioni d'uso del servizio iVault, web app gratuita per la gestione del budget personale.",
  };
}

export default function TerminiPage() {
  return getPublicLocale() === "en" ? <TermsEn /> : <TermsIt />;
}

function TermsEn() {
  return (
    <LegalShell
      title="Terms & Conditions"
      updated="June 8, 2026"
      intro="These Terms and Conditions govern access to and use of iVault. Please read them carefully before using the Service."
    >
      <h2>1. Scope and acceptance</h2>
      <p>
        These Terms and Conditions (the “Terms”) govern the use of iVault (the
        “Service”), a web app for personal budget management. By using the
        Service, you declare that you have read, understood and fully accepted
        these Terms. If you do not accept the Terms, you must not use the
        Service.
      </p>

      <h2>2. Nature of the Service</h2>
      <p>
        iVault is a personal, non-profit project offered free of charge by a
        private individual (the “Owner”). The Service is provided “as is” and
        “as available”. To the extent permitted by applicable law, the Owner
        does not guarantee the continuity of the Service, the absence of errors,
        or its fitness for your specific purposes.
      </p>

      <h2>3. Account and credentials</h2>
      <p>
        Registering for the Service requires creating an account with an email
        address and password. You:
      </p>
      <ul>
        <li>
          are responsible for keeping your login credentials confidential and
          for all activity carried out through your account;
        </li>
        <li>
          agree to provide truthful, accurate and up-to-date information when
          registering;
        </li>
        <li>
          agree to promptly notify the Owner of any unauthorized access to your
          account, by writing to <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
        </li>
      </ul>

      <h2>4. Permitted use</h2>
      <p>
        You agree to use the Service lawfully and for personal purposes. In
        particular, it is prohibited to:
      </p>
      <ul>
        <li>
          abuse the Service or use it in breach of applicable laws or
          regulations;
        </li>
        <li>
          attempt unauthorized access to the systems, servers or data of other
          users;
        </li>
        <li>
          overload, compromise or interfere with the proper functioning of the
          Service's technical infrastructure;
        </li>
        <li>infringe intellectual property rights or other third-party rights;</li>
        <li>
          use the Service for unlawful, fraudulent or harmful purposes.
        </li>
      </ul>

      <h2>5. User data and content</h2>
      <p>
        The data and content you enter in the Service (transactions, categories,
        budgets, etc.) remain your exclusive property. The Owner claims no
        ownership of them and processes them solely to provide the Service, as
        described in the <a href="/privacy">Privacy Policy</a>.
      </p>
      <p>
        You are encouraged to export and back up your data periodically using
        the Excel export feature available in the app.{" "}
        <strong>The Service is not a guaranteed storage system</strong>: the
        Owner is not liable for data loss resulting from technical malfunctions,
        discontinuation of the Service, or other events beyond its control.
      </p>

      <h2>6. No financial advice</h2>
      <p>
        The content, calculations, reports and visualizations provided by the
        Service are for informational and organizational purposes only. Nothing
        in iVault constitutes financial, tax, accounting or investment advice,
        nor should it be interpreted as such. For significant financial
        decisions, you are encouraged to consult qualified professionals.
      </p>

      <h2>7. Intellectual property</h2>
      <p>
        The software, the name “iVault”, the logo and the graphic elements of
        the application are the property of the Owner. Use of the Service
        transfers no intellectual property rights to you: you are granted a
        personal, non-exclusive, non-transferable, non-sublicensable and
        revocable licence, limited to accessing and using the Service for the
        purposes set out in these Terms.
      </p>

      <h2>8. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by applicable law, the Owner is not
        liable for loss of data, loss of profit, business interruption, or
        indirect, incidental or consequential damages arising from the use of,
        or inability to use, the Service.
      </p>
      <p>
        In any case, the mandatory rights granted to consumers under Italian and
        European law remain unaffected: nothing in these Terms excludes or
        limits any liability that cannot lawfully be excluded or limited.
      </p>

      <h2>9. Changes, suspension and termination</h2>
      <p>
        The Owner reserves the right to modify, suspend or discontinue the
        Service, in whole or in part, at any time, endeavouring to give
        reasonable notice to users where reasonably possible. You may stop using
        the Service and delete your account at any time from the app settings.
      </p>

      <h2>10. Changes to the Terms</h2>
      <p>
        The Owner may update these Terms. Changes will be published on this page
        with the new update date shown at the top of the document. Continued use
        of the Service after the changes are published constitutes acceptance of
        the new Terms. In the case of material changes, the Owner will endeavour
        to inform users with a notice in the app.
      </p>

      <h2>11. Governing law and jurisdiction</h2>
      <p>
        These Terms are governed by Italian law. For any dispute relating to the
        interpretation, validity or performance of the Terms, the court of the
        Owner's place of residence or domicile shall have jurisdiction, without
        prejudice to the mandatory venues provided by consumer-protection law in
        force — in particular the court of the consumer's place of residence or
        elected domicile, pursuant to Articles 33 et seq. of the Italian
        Consumer Code (Legislative Decree 206/2005).
      </p>
      <p>
        These Terms are published in Italian and English; in case of any
        discrepancy between the two versions, the Italian version prevails.
      </p>

      <h2>12. Contact</h2>
      <p>
        For any communication relating to these Terms and Conditions:{" "}
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
      </p>
    </LegalShell>
  );
}

function TermsIt() {
  return (
    <LegalShell
      title="Termini e Condizioni"
      updated="8 giugno 2026"
      intro="I presenti Termini e Condizioni regolano l'accesso e l'utilizzo di iVault. Leggili attentamente prima di utilizzare il Servizio."
    >
      <h2>1. Oggetto e accettazione</h2>
      <p>
        I presenti Termini e Condizioni («Termini») regolano l&apos;uso di
        iVault («il Servizio»), una web app per la gestione del budget
        personale. Utilizzando il Servizio, l&apos;utente dichiara di
        aver letto, compreso e accettato integralmente i presenti Termini. Se
        l&apos;utente non accetta i Termini, è tenuto a non utilizzare il
        Servizio.
      </p>

      <h2>2. Natura del Servizio</h2>
      <p>
        iVault è un progetto personale, senza scopo di lucro, offerto
        gratuitamente da un privato («il Titolare»). Il Servizio è fornito
        «così com&apos;è» (<em>as is</em>) e «come disponibile» (<em>as
        available</em>). Nei limiti consentiti dalla legge applicabile, il
        Titolare non garantisce la continuità del Servizio, l&apos;assenza di
        errori o l&apos;idoneità a scopi specifici dell&apos;utente.
      </p>

      <h2>3. Account e credenziali</h2>
      <p>
        La registrazione al Servizio richiede la creazione di un account tramite
        indirizzo email e password. L&apos;utente:
      </p>
      <ul>
        <li>
          è responsabile della riservatezza delle proprie credenziali di accesso
          e di tutte le attività svolte tramite il proprio account;
        </li>
        <li>
          si impegna a fornire informazioni veritiere, accurate e aggiornate in
          fase di registrazione;
        </li>
        <li>
          si impegna a notificare tempestivamente al Titolare qualsiasi accesso
          non autorizzato al proprio account, scrivendo a{" "}
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
        </li>
      </ul>

      <h2>4. Uso consentito</h2>
      <p>
        L&apos;utente si impegna a utilizzare il Servizio in modo lecito e per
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
          funzionamento dell&apos;infrastruttura tecnica del Servizio;
        </li>
        <li>
          violare diritti di proprietà intellettuale o altri diritti di terzi;
        </li>
        <li>
          utilizzare il Servizio per scopi illeciti, fraudolenti o lesivi di
          diritti altrui.
        </li>
      </ul>

      <h2>5. Dati e contenuti dell&apos;utente</h2>
      <p>
        I dati e i contenuti inseriti dall&apos;utente nel Servizio (movimenti,
        categorie, budget, ecc.) restano di esclusiva proprietà
        dell&apos;utente. Il Titolare non ne rivendica alcuna titolarità e li
        tratta esclusivamente per erogare il Servizio, come descritto nella{" "}
        <a href="/privacy">Privacy Policy</a>.
      </p>
      <p>
        Si raccomanda all&apos;utente di effettuare esportazioni e backup
        periodici dei propri dati tramite la funzione di export Excel
        disponibile nell&apos;app. <strong>Il Servizio non costituisce un
        sistema di archiviazione garantita</strong>: il Titolare non risponde
        della perdita di dati derivante da malfunzionamenti tecnici, cessazione
        del Servizio o altri eventi al di fuori del suo controllo.
      </p>

      <h2>6. Nessuna consulenza finanziaria</h2>
      <p>
        I contenuti, i calcoli, i report e le visualizzazioni forniti dal
        Servizio hanno finalità esclusivamente informative e organizzative.
        Nulla di quanto presente in iVault costituisce consulenza
        finanziaria, fiscale, contabile o di investimento, né deve essere
        interpretato come tale. Per decisioni finanziarie rilevanti l&apos;utente
        è invitato a rivolgersi a professionisti qualificati.
      </p>

      <h2>7. Proprietà intellettuale</h2>
      <p>
        Il software, il nome «iVault», il logo e gli elementi grafici
        dell&apos;applicazione sono di proprietà del Titolare. L&apos;uso del
        Servizio non trasferisce all&apos;utente alcun diritto di proprietà
        intellettuale: è concessa una licenza d&apos;uso personale, non
        esclusiva, non trasferibile, non sublicenziabile e revocabile, limitata
        all&apos;accesso e all&apos;utilizzo del Servizio per le finalità
        previste dai presenti Termini.
      </p>

      <h2>8. Limitazione di responsabilità</h2>
      <p>
        Nei limiti massimi consentiti dalla legge applicabile, il Titolare non
        è responsabile per perdita di dati, mancato guadagno, interruzione
        dell&apos;attività o danni indiretti, incidentali o consequenziali
        derivanti dall&apos;uso o dall&apos;impossibilità di usare il Servizio.
      </p>
      <p>
        Restano in ogni caso impregiudicati i diritti inderogabili riconosciuti
        ai consumatori dalla normativa italiana ed europea: nessuna disposizione
        dei presenti Termini esclude o limita una responsabilità che non può
        essere legalmente esclusa o limitata.
      </p>

      <h2>9. Modifiche, sospensione e cessazione</h2>
      <p>
        Il Titolare si riserva il diritto di modificare, sospendere o cessare
        il Servizio, in tutto o in parte, in qualsiasi momento, adoperandosi
        per fornire un ragionevole preavviso all&apos;utente quando
        ciò sia ragionevolmente possibile. L&apos;utente può cessare
        l&apos;utilizzo del Servizio ed eliminare il proprio account in
        qualsiasi momento dalle impostazioni dell&apos;app.
      </p>

      <h2>10. Modifiche ai Termini</h2>
      <p>
        Il Titolare può aggiornare i presenti Termini. Le modifiche saranno
        pubblicate su questa pagina con la nuova data di aggiornamento indicata
        in cima al documento. L&apos;uso continuato del Servizio successivamente
        alla pubblicazione delle modifiche costituisce accettazione dei nuovi
        Termini. In caso di modifiche sostanziali, il Titolare si adopererà per
        informare gli utenti con un avviso nell&apos;app.
      </p>

      <h2>11. Legge applicabile e foro competente</h2>
      <p>
        I presenti Termini sono regolati dalla legge italiana. Per qualsiasi
        controversia relativa all&apos;interpretazione, validità o esecuzione
        dei Termini, sarà competente il Tribunale del luogo di residenza o
        domicilio del Titolare, fatti salvi i fori inderogabili previsti dalla
        normativa vigente a tutela dei consumatori — in particolare il foro del
        luogo di residenza o domicilio elettivo del consumatore, ai sensi degli
        artt. 33 e ss. del Codice del Consumo (d.lgs. 206/2005).
      </p>
      <p>
        I presenti Termini sono pubblicati in italiano e in inglese; in caso di
        discrepanza tra le due versioni, prevale la versione italiana.
      </p>

      <h2>12. Contatti</h2>
      <p>
        Per qualsiasi comunicazione relativa ai presenti Termini e Condizioni:{" "}
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
      </p>
    </LegalShell>
  );
}
