import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";

export const metadata: Metadata = {
  title: "Termini e Condizioni — FamilyVault",
  description:
    "Termini e condizioni d'uso del servizio FamilyVault, web app gratuita per la gestione del budget familiare.",
};

export default function TerminiPage() {
  return (
    <LegalShell
      title="Termini e Condizioni"
      updated="8 giugno 2026"
      intro="I presenti Termini e Condizioni regolano l'accesso e l'utilizzo di FamilyVault. Leggili attentamente prima di utilizzare il Servizio."
    >
      <h2>1. Oggetto e accettazione</h2>
      <p>
        I presenti Termini e Condizioni («Termini») regolano l&apos;uso di
        FamilyVault («il Servizio»), una web app per la gestione del budget
        familiare personale. Utilizzando il Servizio, l&apos;utente dichiara di
        aver letto, compreso e accettato integralmente i presenti Termini. Se
        l&apos;utente non accetta i Termini, è tenuto a non utilizzare il
        Servizio.
      </p>

      <h2>2. Natura del Servizio</h2>
      <p>
        FamilyVault è un progetto personale, senza scopo di lucro, offerto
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
          <a href="mailto:lollofilipetta@gmail.com">lollofilipetta@gmail.com</a>.
        </li>
      </ul>

      <h2>4. Uso consentito</h2>
      <p>
        L&apos;utente si impegna a utilizzare il Servizio in modo lecito e per
        finalità personali o familiari. In particolare, è vietato:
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
        Nulla di quanto presente in FamilyVault costituisce consulenza
        finanziaria, fiscale, contabile o di investimento, né deve essere
        interpretato come tale. Per decisioni finanziarie rilevanti l&apos;utente
        è invitato a rivolgersi a professionisti qualificati.
      </p>

      <h2>7. Proprietà intellettuale</h2>
      <p>
        Il software, il nome «FamilyVault», il logo e gli elementi grafici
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

      <h2>12. Contatti</h2>
      <p>
        Per qualsiasi comunicazione relativa ai presenti Termini e Condizioni:{" "}
        <a href="mailto:lollofilipetta@gmail.com">lollofilipetta@gmail.com</a>.
      </p>
    </LegalShell>
  );
}
