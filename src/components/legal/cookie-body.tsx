import * as React from "react";
import { LEGAL_EMAIL, type LegalLocale } from "./legal-meta";

// Corpo della Cookie Policy, condiviso tra pagina web pubblica e viewer in-app.
export function CookieBody({ locale }: { locale: LegalLocale }) {
  return locale === "en" ? <CookieEn /> : <CookieIt />;
}

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

function CookieIt() {
  return (
    <>
      <h2>1. Cosa sono i cookie</h2>
      <p>
        I cookie sono piccoli file di testo che un sito web memorizza sul
        dispositivo dell’utente tramite il browser. I cookie si distinguono in{" "}
        <strong>tecnici o essenziali</strong> (necessari al funzionamento del
        servizio) e <strong>di profilazione</strong> (utilizzati per tracciare il
        comportamento dell’utente a fini commerciali o pubblicitari).
      </p>

      <h2>2. Cookie utilizzati da BudgetBase</h2>
      <p>
        BudgetBase utilizza{" "}
        <strong>esclusivamente cookie tecnici essenziali</strong>, necessari per
        mantenere la sessione autenticata dell’utente e ricordare preferenze di
        base. Non vengono installati cookie di profilazione, pubblicitari o di
        tracciamento di terze parti.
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
              <code>sb-…-auth-token</code> (cookie di autenticazione Supabase)
            </td>
            <td>Supabase (prima parte)</td>
            <td>
              Mantenere l’utente autenticato e rinnovare il token di accesso in
              modo trasparente.
            </td>
            <td>Sessione / fino alla scadenza del token di refresh.</td>
            <td>Tecnico essenziale</td>
          </tr>
          <tr>
            <td>
              <code>fv-locale</code>
            </td>
            <td>BudgetBase (prima parte)</td>
            <td>Ricordare la lingua scelta (italiano / inglese).</td>
            <td>1 anno.</td>
            <td>Tecnico / funzionale</td>
          </tr>
        </tbody>
      </table>

      <h2>3. Archiviazione locale (localStorage)</h2>
      <p>
        BudgetBase utilizza anche l’<strong>archiviazione locale del browser</strong>{" "}
        (<code>localStorage</code>). Questa tecnologia non è un cookie e i dati{" "}
        <strong>non vengono mai trasmessi al server</strong>: restano sul
        dispositivo. Viene utilizzata per:
      </p>
      <ul>
        <li>preferenza del tema grafico (chiaro, scuro o automatico);</li>
        <li>preferenza della lingua e della valuta;</li>
        <li>
          stato dell’interfaccia e dei filtri di navigazione (memoria di
          sessione);
        </li>
        <li>flag di chiusura dell’invito all’installazione (PWA install prompt);</li>
        <li>
          conto attivo selezionato (<code>familyvault.selectedAccountId</code>);
        </li>
        <li>
          stato dell’onboarding e del tutorial: benvenuto già visto, avanzamento
          del tutorial, suggerimenti delle pagine già mostrati e pagine già
          visitate;
        </li>
        <li>
          solo in modalità locale (senza account cloud): i dati dell’app — conti,
          movimenti, budget — salvati con chiave <code>familyvault.v3</code>, che
          non lasciano mai il browser.
        </li>
        <li>
          le <strong>immagini degli scontrini</strong> sono salvate in{" "}
          <code>IndexedDB</code> (archiviazione locale del browser, senza i
          limiti di spazio del localStorage), sempre sul solo dispositivo.
        </li>
      </ul>

      <h2>4. Archiviazione nell’app nativa</h2>
      <p>
        Nell’app nativa (iOS), al posto dei cookie e del localStorage del
        browser, alcune informazioni durevoli sono salvate tramite
        l’archiviazione del sistema operativo (Capacitor Preferences), sempre{" "}
        <strong>sul solo dispositivo</strong>. Vi rientrano: il marcatore di
        accesso per l’avvio offline, la preferenza di blocco biometrico (Face ID
        / Touch ID), lo stato di onboarding/tutorial e una copia locale dei dati
        per il funzionamento offline; le immagini degli scontrini sono salvate
        come <strong>file nell’area dati dell’app</strong>. Questi dati non sono
        usati per tracciare l’utente e vengono rimossi disinstallando l’app o
        cancellandone i dati.
      </p>

      <h2>5. Cookie non utilizzati</h2>
      <p>BudgetBase <strong>non utilizza</strong>:</p>
      <ul>
        <li>cookie analitici (es. Google Analytics o equivalenti);</li>
        <li>cookie di profilazione;</li>
        <li>cookie pubblicitari;</li>
        <li>cookie di terze parti a fini di marketing.</li>
      </ul>

      <h2>6. Consenso ai cookie</h2>
      <p>
        Poiché BudgetBase utilizza esclusivamente cookie tecnici essenziali, esenti
        dall’obbligo di consenso preventivo ai sensi delle Linee guida del
        Garante e della Direttiva ePrivacy 2002/58/CE (art. 122 del d.lgs.
        196/2003 e successive modifiche), non è visualizzato un banner di
        consenso. L’utente può comunque gestire, bloccare o eliminare i cookie
        dalle impostazioni del browser; disattivando i cookie tecnici essenziali,
        l’accesso e l’autenticazione potrebbero non funzionare correttamente.
      </p>

      <h2>7. Come gestire i cookie</h2>
      <p>
        I principali browser consentono di visualizzare, bloccare ed eliminare i
        cookie dalle impostazioni: <strong>Chrome</strong> (Privacy e sicurezza →
        Cookie e altri dati dei siti), <strong>Safari</strong> (Privacy →
        Gestisci dati dei siti web), <strong>Edge</strong> (Cookie e
        autorizzazioni del sito), <strong>Firefox</strong> (Privacy e sicurezza →
        Cookie e dati dei siti web).
      </p>

      <h2>8. Aggiornamenti e contatti</h2>
      <p>
        La presente Cookie Policy può essere aggiornata; la data dell’ultimo
        aggiornamento è in cima al documento. Per il trattamento complessivo dei
        dati si rimanda alla Privacy Policy. Per qualsiasi richiesta: {mail}.
      </p>

      <h2>9. Lingua</h2>
      <p>
        La presente Cookie Policy è pubblicata in italiano e in inglese; in caso
        di discrepanza prevale la versione italiana.
      </p>
    </>
  );
}

function CookieEn() {
  return (
    <>
      <h2>1. What cookies are</h2>
      <p>
        Cookies are small text files that a website stores on your device through
        the browser. Cookies are divided into <strong>technical or essential</strong>{" "}
        ones (needed for the service to function) and <strong>profiling</strong>{" "}
        ones (used to track user behavior for commercial or advertising purposes).
      </p>

      <h2>2. Cookies used by BudgetBase</h2>
      <p>
        BudgetBase uses <strong>only essential technical cookies</strong>, needed to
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
              <code>sb-…-auth-token</code> (Supabase authentication cookie)
            </td>
            <td>Supabase (first party)</td>
            <td>
              Keep the user authenticated and transparently refresh the access
              token.
            </td>
            <td>Session / until the refresh token expires.</td>
            <td>Essential technical</td>
          </tr>
          <tr>
            <td>
              <code>fv-locale</code>
            </td>
            <td>BudgetBase (first party)</td>
            <td>Remember the chosen language (Italian / English).</td>
            <td>1 year.</td>
            <td>Technical / functional</td>
          </tr>
        </tbody>
      </table>

      <h2>3. Local storage (localStorage)</h2>
      <p>
        BudgetBase also uses the browser’s <strong>local storage</strong> (
        <code>localStorage</code>). This is not a cookie and the stored data is{" "}
        <strong>never sent to the server</strong>: it stays on your device. It is
        used for:
      </p>
      <ul>
        <li>the theme preference (light, dark or automatic);</li>
        <li>the language and currency preference;</li>
        <li>interface state and navigation filters (session memory);</li>
        <li>a flag for dismissing the app install prompt (PWA);</li>
        <li>
          the selected active account (<code>familyvault.selectedAccountId</code>
          );
        </li>
        <li>
          onboarding and tutorial state: welcome already seen, tutorial progress,
          per-page tips already shown, and pages already visited;
        </li>
        <li>
          only in local mode (without a cloud account): the app’s data — accounts,
          transactions, budgets — saved under <code>familyvault.v3</code>, which
          never leaves the browser.
        </li>
        <li>
          <strong>receipt images</strong> are stored in <code>IndexedDB</code>{" "}
          (browser local storage without localStorage’s size limits), always on
          your device only.
        </li>
      </ul>

      <h2>4. Storage in the native app</h2>
      <p>
        In the native (iOS) app, instead of browser cookies and localStorage,
        certain durable information is stored via the operating system’s storage
        (Capacitor Preferences), always <strong>on the device only</strong>: the
        login marker for offline startup, the biometric-lock preference (Face ID /
        Touch ID), the onboarding/tutorial state, and a local copy of the data for
        offline use; receipt images are stored as <strong>files in the app’s data
        area</strong>. This data is not used to track you and is removed when the
        app is uninstalled or its data is cleared.
      </p>

      <h2>5. Cookies not used</h2>
      <p>BudgetBase <strong>does not use</strong>:</p>
      <ul>
        <li>analytics cookies (e.g. Google Analytics or equivalents);</li>
        <li>profiling cookies;</li>
        <li>advertising cookies;</li>
        <li>third-party cookies for marketing.</li>
      </ul>

      <h2>6. Cookie consent</h2>
      <p>
        Because BudgetBase uses only essential technical cookies — exempt from the
        prior-consent requirement under the Italian DPA’s cookie Guidelines and the
        ePrivacy Directive 2002/58/EC (Art. 122 of Legislative Decree 196/2003 as
        amended) — no cookie consent banner is shown. You can still manage, block
        or delete cookies through your browser settings; disabling essential
        technical cookies may prevent sign-in and authentication from working.
      </p>

      <h2>7. How to manage cookies</h2>
      <p>
        The main browsers let you view, block and delete cookies from their
        settings: <strong>Chrome</strong> (Privacy and security → Cookies and other
        site data), <strong>Safari</strong> (Privacy → Manage Website Data),{" "}
        <strong>Edge</strong> (Cookies and site permissions), <strong>Firefox</strong>{" "}
        (Privacy &amp; Security → Cookies and Site Data).
      </p>

      <h2>8. Updates and contact</h2>
      <p>
        This Cookie Policy may be updated; the date of the last update is shown at
        the top of the document. For the overall processing of personal data, see
        the Privacy Policy. For any request: {mail}.
      </p>

      <h2>9. Language</h2>
      <p>
        This Cookie Policy is published in Italian and English; in case of any
        discrepancy, the Italian version prevails.
      </p>
    </>
  );
}
