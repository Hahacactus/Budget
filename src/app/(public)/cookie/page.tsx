import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import { getPublicLocale } from "@/lib/i18n/server-locale";

const EMAIL = "lollofilipetta@gmail.com";

export function generateMetadata(): Metadata {
  const en = getPublicLocale() === "en";
  return {
    title: "Cookie Policy — iVault",
    description: en
      ? "How iVault uses cookies and local storage."
      : "Informativa sull'uso dei cookie e dell'archiviazione locale da parte di iVault.",
  };
}

export default function CookiePage() {
  return getPublicLocale() === "en" ? <CookieEn /> : <CookieIt />;
}

function CookieEn() {
  return (
    <LegalShell
      title="Cookie Policy"
      updated="June 8, 2026"
      intro="This Cookie Policy explains which cookies and local-storage technologies iVault uses, and for what purposes."
    >
      <h2>1. What cookies are</h2>
      <p>
        Cookies are small text files that a website stores on your device
        (computer, smartphone, tablet) through the browser. On each subsequent
        visit the browser may send them back to the site, allowing it to
        recognize the device or remember certain preferences. Cookies are
        divided into <strong>technical or essential</strong> ones (needed for
        the service to function) and <strong>profiling</strong> ones (used to
        track user behavior for commercial or advertising purposes).
      </p>

      <h2>2. Cookies used by iVault</h2>
      <p>
        iVault uses <strong>only essential technical cookies</strong>, needed to
        keep your authenticated session and remember basic preferences. No
        profiling, advertising or third-party tracking cookies are installed.
      </p>

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Provider</th>
            <th>Purpose</th>
            <th>Duration</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <code>sb-…-auth-token</code>
              <br />
              (Supabase authentication cookie, e.g.{" "}
              <code>sb-access-token</code>, <code>sb-refresh-token</code>)
            </td>
            <td>Supabase (first party)</td>
            <td>
              Keep the user authenticated during the session and transparently
              refresh the access token.
            </td>
            <td>
              Session / until the refresh token expires (typically a few days,
              automatically renewed while the user is active).
            </td>
            <td>Essential technical</td>
          </tr>
          <tr>
            <td>
              <code>fv-locale</code>
            </td>
            <td>iVault (first party)</td>
            <td>Remember the chosen interface language (Italian / English).</td>
            <td>1 year.</td>
            <td>Technical / functional</td>
          </tr>
        </tbody>
      </table>

      <h2>3. Local storage (localStorage)</h2>
      <p>
        For completeness and transparency, iVault also uses the browser's{" "}
        <strong>local storage</strong> (Web Storage API —{" "}
        <code>localStorage</code>). This technology is not technically a cookie
        and the stored data is <strong>never sent to the server</strong>: it
        stays solely on your device. It is used for:
      </p>
      <ul>
        <li>The theme preference (light, dark or automatic).</li>
        <li>The interface language and currency preference.</li>
        <li>
          Interface state and navigation filters (session memory), to make
          moving between pages smoother.
        </li>
        <li>
          A flag for dismissing the app install prompt (PWA), so the message
          isn't shown again once dismissed.
        </li>
        <li>
          The selected active account (
          <code>familyvault.selectedAccountId</code>), to restore the last
          account you viewed.
        </li>
        <li>
          Only when used in local mode (without a cloud account configured): the
          app's data — accounts, transactions, budgets — is saved on the device
          under the key <code>familyvault.v3</code> and never leaves the
          browser.
        </li>
      </ul>
      <p>
        This data is not used to track you or for analytics or commercial
        purposes.
      </p>

      <h2>4. Cookies not used</h2>
      <p>iVault <strong>does not use</strong>:</p>
      <ul>
        <li>analytics cookies (e.g. Google Analytics or equivalents);</li>
        <li>profiling cookies;</li>
        <li>advertising cookies;</li>
        <li>third-party cookies for marketing.</li>
      </ul>

      <h2>5. Cookie consent</h2>
      <p>
        Because iVault uses only essential technical cookies — exempt from the
        prior-consent requirement under the cookie Guidelines of the Italian
        Data Protection Authority and the ePrivacy Directive 2002/58/EC
        (transposed in Italy in Article 122 of the Personal Data Protection
        Code, Legislative Decree 196/2003 as amended) — no cookie consent banner
        is shown.
      </p>
      <p>
        You can still manage, block or delete cookies through your browser
        settings. Note that disabling essential technical cookies may prevent
        sign-in and authentication from working correctly.
      </p>

      <h2>6. How to manage cookies</h2>
      <p>
        The main browsers let you view, block and delete cookies from their
        settings. Below are the relevant paths in each browser's settings:
      </p>
      <ul>
        <li>
          <strong>Google Chrome</strong>: Settings → Privacy and security →
          Cookies and other site data.
        </li>
        <li>
          <strong>Safari</strong>: Settings → Privacy → Manage Website Data.
        </li>
        <li>
          <strong>Microsoft Edge</strong>: Settings → Cookies and site
          permissions → Cookies and site data.
        </li>
        <li>
          <strong>Mozilla Firefox</strong>: Options → Privacy &amp; Security →
          Cookies and Site Data.
        </li>
      </ul>
      <p>
        For detailed instructions, please refer to the official documentation of
        your browser or device manufacturer.
      </p>

      <h2>7. Updates and contact</h2>
      <p>
        This Cookie Policy may be updated to reflect technical or regulatory
        changes; the date of the last update is shown at the top of the
        document. For the overall processing of personal data, please see the{" "}
        <a href="/privacy">Privacy Policy</a>. For any request:{" "}
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
      </p>

      <h2>8. Language</h2>
      <p>
        This Cookie Policy is published in Italian and English; in case of any
        discrepancy between the two versions, the Italian version prevails.
      </p>
    </LegalShell>
  );
}

function CookieIt() {
  return (
    <LegalShell
      title="Cookie Policy"
      updated="8 giugno 2026"
      intro="La presente Cookie Policy illustra quali cookie e tecnologie di archiviazione locale vengono utilizzati da iVault e per quali finalità."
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

      <h2>2. Cookie utilizzati da iVault</h2>
      <p>
        iVault utilizza{" "}
        <strong>esclusivamente cookie tecnici essenziali</strong>, necessari per
        mantenere la sessione autenticata dell&apos;utente e ricordare
        preferenze di base. Non vengono installati cookie di profilazione,
        pubblicitari o di tracciamento di terze parti.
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
          <tr>
            <td>
              <code>fv-locale</code>
            </td>
            <td>iVault (prima parte)</td>
            <td>
              Ricordare la lingua scelta dell&apos;interfaccia (italiano /
              inglese).
            </td>
            <td>1 anno.</td>
            <td>Tecnico / funzionale</td>
          </tr>
        </tbody>
      </table>

      <h2>3. Archiviazione locale (localStorage)</h2>
      <p>
        Per completezza e trasparenza, iVault utilizza anche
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
        <li>Preferenza della lingua e della valuta dell&apos;interfaccia.</li>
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
      <p>iVault <strong>non utilizza</strong>:</p>
      <ul>
        <li>cookie analitici (es. Google Analytics o equivalenti);</li>
        <li>cookie di profilazione;</li>
        <li>cookie pubblicitari;</li>
        <li>cookie di terze parti a fini di marketing.</li>
      </ul>

      <h2>5. Consenso ai cookie</h2>
      <p>
        Poiché iVault utilizza esclusivamente cookie tecnici essenziali,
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
        i cookie dalle proprie impostazioni. Di seguito i percorsi nelle
        impostazioni dei principali browser:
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
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
      </p>

      <h2>8. Lingua</h2>
      <p>
        La presente Cookie Policy è pubblicata in italiano e in inglese; in caso
        di discrepanza tra le due versioni, prevale la versione italiana.
      </p>
    </LegalShell>
  );
}
