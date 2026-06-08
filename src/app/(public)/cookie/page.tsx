import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";

export const metadata: Metadata = {
  title: "Cookie Policy — FamilyVault",
  description:
    "Informativa sull'uso dei cookie e dell'archiviazione locale da parte di FamilyVault.",
};

export default function CookiePage() {
  return (
    <LegalShell
      title="Cookie Policy"
      updated="8 giugno 2026"
      intro="La presente Cookie Policy illustra quali cookie e tecnologie di archiviazione locale vengono utilizzati da FamilyVault e per quali finalità."
    >
      <h2>1. Cosa sono i cookie</h2>
      <p>
        I cookie sono piccoli file di testo che un sito web memorizza sul
        dispositivo dell&apos;utente (computer, smartphone, tablet) tramite il
        browser. Ad ogni successiva visita il browser può restituirli al sito,
        consentendo al sito di riconoscere il dispositivo o di ricordare
        determinate preferenze. I cookie si distinguono in{" "}
        <strong>tecnici o essenziali</strong> (necessari al funzionamento del
        servizio) e <strong>di profilazione</strong> (utilizzati per tracciare
        il comportamento dell&apos;utente a fini commerciali o pubblicitari).
      </p>

      <h2>2. Cookie utilizzati da FamilyVault</h2>
      <p>
        FamilyVault utilizza <strong>esclusivamente cookie tecnici essenziali</strong>,
        necessari per mantenere la sessione autenticata dell&apos;utente. Non
        vengono installati cookie di profilazione, pubblicitari o di tracciamento
        di terze parti.
      </p>

      <table>
        <thead>
          <tr>
            <th>Nome</th>
            <th>Fornitore</th>
            <th>Finalità</th>
            <th>Durata</th>
            <th>Tipo</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <code>sb-…-auth-token</code>
              <br />
              (cookie di autenticazione Supabase, es.{" "}
              <code>sb-access-token</code>,{" "}
              <code>sb-refresh-token</code>)
            </td>
            <td>Supabase (prima parte)</td>
            <td>
              Mantenere l&apos;utente autenticato durante la sessione e
              rinnovare il token di accesso in modo trasparente.
            </td>
            <td>
              Sessione / fino alla scadenza del token di refresh (in genere
              alcuni giorni, rinnovabile automaticamente finché l&apos;utente è
              attivo).
            </td>
            <td>Tecnico essenziale</td>
          </tr>
        </tbody>
      </table>

      <h2>3. Archiviazione locale (localStorage)</h2>
      <p>
        Per completezza e trasparenza, FamilyVault utilizza anche
        l&apos;<strong>archiviazione locale del browser</strong> (Web Storage
        API — <code>localStorage</code>). Questa tecnologia non è
        tecnicamente un cookie e i dati memorizzati{" "}
        <strong>non vengono mai trasmessi al server</strong>: restano
        esclusivamente sul dispositivo dell&apos;utente. Viene utilizzata per:
      </p>
      <ul>
        <li>
          Preferenza del tema grafico (chiaro, scuro o automatico), per
          ricordare la scelta effettuata dall&apos;utente.
        </li>
        <li>
          Stato dell&apos;interfaccia e dei filtri di navigazione (memoria di
          sessione), per migliorare la fluidità dell&apos;esperienza d&apos;uso
          tra una pagina e l&apos;altra.
        </li>
        <li>
          Flag di chiusura dell&apos;invito all&apos;installazione
          dell&apos;app (PWA install prompt), per non ripresentare il messaggio
          una volta che l&apos;utente lo ha congedato.
        </li>
        <li>
          Conto attivo selezionato (<code>familyvault.selectedAccountId</code>),
          per ripristinare l&apos;ultimo conto visualizzato.
        </li>
        <li>
          Solo in caso di utilizzo in modalità locale (senza account cloud
          configurato): i dati dell&apos;app — conti, movimenti, budget — vengono
          salvati sul dispositivo con chiave <code>familyvault.v3</code> e non
          lasciano mai il browser.
        </li>
      </ul>
      <p>
        Tali dati non sono usati per tracciare l&apos;utente né per scopi
        analitici o commerciali.
      </p>

      <h2>4. Cookie non utilizzati</h2>
      <p>FamilyVault <strong>non utilizza</strong>:</p>
      <ul>
        <li>cookie analitici (es. Google Analytics o equivalenti);</li>
        <li>cookie di profilazione;</li>
        <li>cookie pubblicitari;</li>
        <li>cookie di terze parti a fini di marketing.</li>
      </ul>

      <h2>5. Consenso ai cookie</h2>
      <p>
        Poiché FamilyVault utilizza esclusivamente cookie tecnici essenziali,
        esenti dall&apos;obbligo di consenso preventivo ai sensi delle Linee
        guida del Garante per la protezione dei dati personali in materia di
        cookie e della Direttiva ePrivacy 2002/58/CE (recepita in Italia
        nell&apos;art. 122 del Codice in materia di protezione dei dati
        personali, d.lgs. 196/2003 e successive modifiche), non è visualizzato
        un banner di consenso ai cookie.
      </p>
      <p>
        L&apos;utente può comunque gestire, bloccare o eliminare i cookie
        tramite le impostazioni del proprio browser. Si avverte che
        disattivando i cookie tecnici essenziali l&apos;accesso e
        l&apos;autenticazione al servizio potrebbero non funzionare
        correttamente.
      </p>

      <h2>6. Come gestire i cookie</h2>
      <p>
        I principali browser consentono di visualizzare, bloccare ed eliminare
        i cookie dalle proprie impostazioni. Di seguito i link alle relative
        guide ufficiali (aperta in nuova finestra):
      </p>
      <ul>
        <li>
          <strong>Google Chrome</strong>: Impostazioni → Privacy e sicurezza →
          Cookie e altri dati dei siti.
        </li>
        <li>
          <strong>Safari</strong>: Preferenze → Privacy → Gestisci dati
          dei siti web.
        </li>
        <li>
          <strong>Microsoft Edge</strong>: Impostazioni → Cookie e
          autorizzazioni del sito → Cookie e dati del sito.
        </li>
        <li>
          <strong>Mozilla Firefox</strong>: Opzioni → Privacy e sicurezza →
          Cookie e dati dei siti web.
        </li>
      </ul>
      <p>
        Per istruzioni dettagliate si invita a consultare la documentazione
        ufficiale del proprio browser o del produttore del dispositivo.
      </p>

      <h2>7. Aggiornamenti e contatti</h2>
      <p>
        La presente Cookie Policy può essere aggiornata per adeguarsi a
        variazioni tecniche o normative; la data dell&apos;ultimo aggiornamento
        è indicata in cima al documento. Per il trattamento complessivo dei
        dati personali si rimanda alla{" "}
        <a href="/privacy">Privacy Policy</a>. Per qualsiasi richiesta:{" "}
        <a href="mailto:lollofilipetta@gmail.com">lollofilipetta@gmail.com</a>.
      </p>
    </LegalShell>
  );
}
