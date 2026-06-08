import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";

export const metadata: Metadata = {
  title: "Privacy Policy — FamilyVault",
  description:
    "Informativa sul trattamento dei dati personali degli utenti di FamilyVault, ai sensi del GDPR (Reg. UE 2016/679).",
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      updated="8 giugno 2026"
      intro="La presente informativa descrive come FamilyVault tratta i tuoi dati personali, ai sensi degli artt. 13 e 14 del Regolamento (UE) 2016/679 (GDPR)."
    >
      <h2>1. Titolare del trattamento</h2>
      <p>
        FamilyVault è un progetto personale, senza scopo di lucro, gestito da
        una persona fisica residente in Italia («il Titolare»). Per qualsiasi questione relativa ai dati
        personali è possibile contattare il Titolare all&apos;indirizzo{" "}
        <a href="mailto:lollofilipetta@gmail.com">lollofilipetta@gmail.com</a>.
        L&apos;utente può richiedere ulteriori dati identificativi del Titolare
        scrivendo a tale indirizzo.
      </p>

      <h2>2. Tipologie di dati trattati</h2>
      <ul>
        <li>
          <strong>Dati di registrazione:</strong> indirizzo email e password. La
          password è conservata in forma cifrata («hashed») dal sistema di
          autenticazione; il Titolare non vi ha mai accesso in chiaro.
        </li>
        <li>
          <strong>Dati inseriti dall&apos;utente nell&apos;app:</strong> conti,
          categorie, fornitori, movimenti (importi, date, descrizioni e note),
          budget pianificati ed eventuali immagini di scontrini caricate o
          scansionate tramite la funzione OCR.
        </li>
        <li>
          <strong>Dati tecnici e di navigazione:</strong> indirizzo IP, data e
          ora di accesso, tipo di browser e dispositivo, e log tecnici generati
          automaticamente dall&apos;infrastruttura, per finalità di sicurezza e
          funzionamento del servizio.
        </li>
        <li>
          <strong>Cookie tecnici essenziali:</strong> come descritto nella{" "}
          <a href="/cookie">Cookie Policy</a>.
        </li>
      </ul>
      <p>
        <strong>Nota sulla scansione scontrini (OCR):</strong> il riconoscimento
        ottico del testo avviene interamente sul dispositivo dell&apos;utente
        (lato client). L&apos;immagine dello scontrino <strong>non</strong>{" "}
        viene trasmessa a server di terzi per l&apos;elaborazione del testo.
      </p>
      <p>
        <strong>Archiviazione locale sul dispositivo:</strong> alcune
        informazioni di funzionamento (ad esempio il conto attivo selezionato e
        le preferenze dell&apos;interfaccia) sono salvate
        nell&apos;archiviazione locale del browser, sul dispositivo
        dell&apos;utente. Qualora l&apos;app venga utilizzata in una
        configurazione locale senza account cloud, anche i dati inseriti
        resterebbero esclusivamente sul dispositivo. Maggiori dettagli nella{" "}
        <a href="/cookie">Cookie Policy</a>.
      </p>

      <h2>3. Finalità del trattamento e basi giuridiche</h2>
      <p>
        I dati sono trattati esclusivamente per le finalità di seguito indicate,
        ai sensi dell&apos;art. 6 del GDPR:
      </p>
      <ul>
        <li>
          <strong>Erogazione del servizio</strong> (creazione account,
          salvataggio e visualizzazione dei dati dell&apos;utente): base
          giuridica — esecuzione del servizio richiesto dall&apos;interessato /
          misure precontrattuali (art. 6, par. 1, lett. b GDPR).
        </li>
        <li>
          <strong>Sicurezza, prevenzione di abusi e frodi</strong>, corretto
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
        e accessi limitati ai soli sistemi necessari all&apos;erogazione del
        servizio.
      </p>

      <h2>5. Luogo del trattamento e responsabili del trattamento</h2>
      <p>
        I dati sono trattati tramite i seguenti fornitori, che agiscono in
        qualità di responsabili del trattamento ai sensi dell&apos;art. 28
        GDPR:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> — database, autenticazione e archiviazione
          dei dati dell&apos;app, con server ubicati nell&apos;Unione Europea.
        </li>
        <li>
          <strong>Vercel</strong> — hosting e distribuzione (CDN)
          dell&apos;applicazione; può trattare dati tecnici quali
          l&apos;indirizzo IP e i log di accesso.
        </li>
      </ul>
      <p>
        I modelli per il riconoscimento OCR sono scaricati da CDN pubbliche come
        asset statici; tale operazione non comporta l&apos;invio di dati
        personali a terzi.
      </p>

      <h2>6. Trasferimenti di dati extra-UE</h2>
      <p>
        I dati dell&apos;app risiedono nell&apos;Unione Europea (Supabase).
        Alcuni fornitori, come Vercel, possono avere sede negli Stati Uniti
        d&apos;America: in tali casi il trasferimento avviene nel rispetto di
        garanzie adeguate previste dal GDPR, in particolare mediante le
        Clausole Contrattuali Standard (Standard Contractual Clauses — SCC)
        adottate dalla Commissione europea.
      </p>

      <h2>7. Periodo di conservazione</h2>
      <p>
        I dati sono conservati per il tempo in cui l&apos;account risulta
        attivo. In caso di cancellazione dell&apos;account, i dati associati
        vengono eliminati, fatto salvo il breve periodo tecnico di conservazione
        nei backup automatici e fatto salvo il rispetto di eventuali obblighi di
        legge.
      </p>

      <h2>8. Diritti dell&apos;interessato</h2>
      <p>
        Ai sensi degli artt. 15–22 del GDPR, l&apos;utente ha il diritto di:
      </p>
      <ul>
        <li>
          <strong>Accesso</strong> — ottenere conferma del trattamento e una
          copia dei dati che lo riguardano.
        </li>
        <li>
          <strong>Rettifica</strong> — richiedere la correzione di dati
          inesatti o incompleti.
        </li>
        <li>
          <strong>Cancellazione («diritto all&apos;oblio»)</strong> —
          richiedere l&apos;eliminazione dei dati al verificarsi di determinate
          condizioni.
        </li>
        <li>
          <strong>Limitazione del trattamento</strong> — ottenere la
          limitazione in determinati casi.
        </li>
        <li>
          <strong>Portabilità</strong> — ricevere i propri dati in formato
          strutturato e machine-readable.
        </li>
        <li>
          <strong>Opposizione</strong> — opporsi al trattamento basato sul
          legittimo interesse.
        </li>
        <li>
          <strong>Revoca del consenso</strong> — ove il trattamento si fondi
          sul consenso, revocarlo in qualsiasi momento senza pregiudizio per la
          liceità del trattamento precedente.
        </li>
      </ul>
      <p>
        Molti di questi diritti sono esercitabili direttamente nell&apos;app:
        è possibile modificare ed eliminare i propri dati, esportarli in formato
        Excel e cancellare l&apos;account dalle impostazioni. Per qualsiasi
        altra richiesta scrivere a{" "}
        <a href="mailto:lollofilipetta@gmail.com">lollofilipetta@gmail.com</a>.
      </p>

      <h2>9. Reclamo all&apos;Autorità di controllo</h2>
      <p>
        L&apos;interessato ha il diritto di proporre reclamo al{" "}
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

      <h2>10. Minori</h2>
      <p>
        Il servizio non è destinato a minori di 14 anni, che rappresenta
        l&apos;età del consenso digitale in Italia ai sensi dell&apos;art. 2‑quinquies
        del Codice Privacy (d.lgs. 196/2003, come modificato dal d.lgs. 101/2018).
        Il Titolare non raccoglie consapevolmente dati personali relativi a
        minori di tale età; qualora ne venisse a conoscenza, procederà alla
        tempestiva cancellazione dei dati.
      </p>

      <h2>11. Modifiche alla presente informativa</h2>
      <p>
        Il Titolare si riserva di aggiornare la presente informativa per
        adeguarla a eventuali modifiche normative o tecniche. Le modifiche
        saranno pubblicate su questa pagina con indicazione della nuova data di
        aggiornamento, visibile in cima al documento.
      </p>

      <h2>12. Contatti</h2>
      <p>
        Per qualsiasi richiesta relativa al trattamento dei dati personali:{" "}
        <a href="mailto:lollofilipetta@gmail.com">lollofilipetta@gmail.com</a>.
      </p>
    </LegalShell>
  );
}
