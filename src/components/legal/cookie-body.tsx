import * as React from "react";
import { LEGAL_EMAIL, type LegalLocale } from "./legal-meta";

// Corpo della Cookie Policy, condiviso tra pagina web pubblica e viewer in-app.
// Il Servizio è solo l'app: il sito pubblico ospita i documenti legali e basta.
export function CookieBody({ locale }: { locale: LegalLocale }) {
  return locale === "en" ? <CookieEn /> : <CookieIt />;
}

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

function CookieIt() {
  return (
    <>
      <h2>1. In sintesi</h2>
      <p>
        L’app BudgetBase <strong>non usa cookie</strong>. Conserva sul
        dispositivo soltanto le informazioni che le servono per funzionare, e
        nessuna di queste serve a tracciare l’utente. Il sito pubblico, che
        ospita le informazioni sull’app e i documenti legali, usa soltanto
        cookie tecnici: uno per ricordare la lingua scelta e, per il solo tempo
        di reimpostare la password o confermare l’email, uno di sessione.
      </p>

      <h2>2. Cosa conserva l’app sul dispositivo</h2>
      <p>
        Queste informazioni non sono cookie e restano{" "}
        <strong>sul dispositivo</strong>; ciò che si sincronizza con il cloud è
        descritto nella Privacy Policy.
      </p>
      <ul>
        <li>
          le preferenze: tema, lingua, valuta, conto attivo, stato
          dell’interfaccia e dei filtri;
        </li>
        <li>
          lo stato del benvenuto e del tutorial, e la data in cui sono stati
          accettati i Termini;
        </li>
        <li>
          con un account: il marcatore di accesso, che permette di aprire l’app
          anche senza rete, e una copia dei dati per il funzionamento offline;
        </li>
        <li>
          senza account: tutti i dati inseriti, che non lasciano mai il
          dispositivo;
        </li>
        <li>
          le chiavi che aprono i dati cifrati, nell’archivio protetto del
          sistema (Portachiavi su iPhone, iPad e Mac, Keystore su Android, Gestione
          credenziali su Windows);
        </li>
        <li>
          le fotografie degli scontrini, come file nell’area dati dell’app;
        </li>
        <li>
          su iPhone e iPad, la sintesi mostrata dai widget (vedi la Privacy
          Policy);
        </li>
        <li>la preferenza del blocco biometrico, se attivato.</li>
      </ul>
      <p>
        Uscendo dall’account si cancellano dal dispositivo i dati, le chiavi, le
        fotografie degli scontrini e la sintesi dei widget; disinstallando l’app
        o cancellandone i dati si cancella tutto.
      </p>

      <h2>3. Il sito pubblico</h2>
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
              <code>fv-locale</code>
            </td>
            <td>BudgetBase (prima parte)</td>
            <td>Ricordare la lingua scelta (italiano / inglese).</td>
            <td>1 anno.</td>
            <td>Tecnico / funzionale</td>
          </tr>
          <tr>
            <td>
              <code>sb-…-auth-token</code>
            </td>
            <td>Supabase, per conto di BudgetBase</td>
            <td>
              Solo se si reimposta la password o si conferma l’email dal sito,
              aprendo il link ricevuto per email: tiene la sessione aperta dal
              link finché l’operazione è completata.
            </td>
            <td>
              Cancellato appena l’operazione è completata; se la si
              interrompe, si cancella dalle impostazioni del browser.
            </td>
            <td>Tecnico / necessario</td>
          </tr>
        </tbody>
      </table>
      <p>
        Il sito salva la stessa scelta, e quella del tema chiaro o scuro, anche
        nella memoria locale del browser (<code>localStorage</code>), che resta
        sul dispositivo e non viene trasmessa.
      </p>

      <h2>4. Cosa non usiamo</h2>
      <p>BudgetBase <strong>non utilizza</strong>, né nell’app né nel sito:</p>
      <ul>
        <li>cookie o strumenti analitici (es. Google Analytics o equivalenti);</li>
        <li>cookie o strumenti di profilazione;</li>
        <li>cookie o strumenti pubblicitari;</li>
        <li>cookie o strumenti di tracciamento di terze parti.</li>
      </ul>

      <h2>5. Consenso</h2>
      <p>
        Poiché BudgetBase utilizza esclusivamente strumenti tecnici necessari al
        funzionamento, esenti dall’obbligo di consenso preventivo ai sensi delle
        Linee guida del Garante e della Direttiva ePrivacy 2002/58/CE (art. 122
        del d.lgs. 196/2003 e successive modifiche), non è mostrato un banner di
        consenso.
      </p>

      <h2>6. Come gestirli</h2>
      <p>
        <strong>Nell’app</strong>: uscendo dall’account, disinstallando l’app o
        cancellandone i dati dalle impostazioni del telefono.{" "}
        <strong>Nel sito</strong>: dalle impostazioni del browser —{" "}
        <strong>Chrome</strong> (Privacy e sicurezza → Cookie e altri dati dei
        siti), <strong>Safari</strong> (Privacy → Gestisci dati dei siti web),{" "}
        <strong>Edge</strong> (Cookie e autorizzazioni del sito),{" "}
        <strong>Firefox</strong> (Privacy e sicurezza → Cookie e dati dei siti
        web). Senza il cookie della lingua, il sito si mostra nella lingua del
        browser.
      </p>

      <h2>7. Aggiornamenti e contatti</h2>
      <p>
        La presente Cookie Policy può essere aggiornata; la data dell’ultimo
        aggiornamento è in cima al documento. Per il trattamento complessivo dei
        dati si rimanda alla Privacy Policy. Per qualsiasi richiesta: {mail}.
      </p>

      <h2>8. Lingua</h2>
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
      <h2>1. In short</h2>
      <p>
        The BudgetBase app <strong>does not use cookies</strong>. It keeps on
        your device only the information it needs to work, and none of it is
        used to track you. The public website, which hosts information about the
        app and the legal documents, uses only technical cookies: one to remember
        the chosen language and, only while you reset your password or confirm
        your email, a session cookie.
      </p>

      <h2>2. What the app keeps on your device</h2>
      <p>
        This information is not a cookie and stays{" "}
        <strong>on your device</strong>; what syncs with the cloud is described
        in the Privacy Policy.
      </p>
      <ul>
        <li>
          preferences: theme, language, currency, active account, interface and
          filter state;
        </li>
        <li>
          the welcome and tutorial state, and the date on which the Terms were
          accepted;
        </li>
        <li>
          with an account: the sign-in marker, which lets the app open without a
          connection, and a copy of your data for offline use;
        </li>
        <li>without an account: all the data you enter, which never leaves the device;</li>
        <li>
          the keys that open your encrypted data, in the system’s protected
          store (Keychain on iPhone, iPad and Mac, Keystore on Android, Credential
          Manager on Windows);
        </li>
        <li>receipt photos, as files in the app’s data area;</li>
        <li>on iPhone and iPad, the summary shown by widgets (see the Privacy Policy);</li>
        <li>the biometric-lock preference, if enabled.</li>
      </ul>
      <p>
        Signing out removes from the device your data, keys, receipt photos and
        the widget summary; uninstalling the app or clearing its data removes
        everything.
      </p>

      <h2>3. The public website</h2>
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
              <code>fv-locale</code>
            </td>
            <td>BudgetBase (first party)</td>
            <td>Remember the chosen language (Italian / English).</td>
            <td>1 year.</td>
            <td>Technical / functional</td>
          </tr>
          <tr>
            <td>
              <code>sb-…-auth-token</code>
            </td>
            <td>Supabase, on behalf of BudgetBase</td>
            <td>
              Only if you reset your password or confirm your email on the
              website, by opening the link received by email: it keeps the
              session opened by the link until the operation is complete.
            </td>
            <td>
              Deleted as soon as the operation is complete; if you stop midway,
              you can delete it from your browser settings.
            </td>
            <td>Technical / strictly necessary</td>
          </tr>
        </tbody>
      </table>
      <p>
        The website also saves the same choice, and the light or dark theme, in
        the browser’s local storage (<code>localStorage</code>), which stays on
        your device and is not transmitted.
      </p>

      <h2>4. What we do not use</h2>
      <p>BudgetBase <strong>does not use</strong>, in the app or on the website:</p>
      <ul>
        <li>analytics cookies or tools (e.g. Google Analytics or equivalents);</li>
        <li>profiling cookies or tools;</li>
        <li>advertising cookies or tools;</li>
        <li>third-party tracking cookies or tools.</li>
      </ul>

      <h2>5. Consent</h2>
      <p>
        Because BudgetBase uses only technical tools needed for it to work —
        exempt from the prior-consent requirement under the Italian DPA’s
        Guidelines and the ePrivacy Directive 2002/58/EC (Art. 122 of Legislative
        Decree 196/2003 as amended) — no consent banner is shown.
      </p>

      <h2>6. How to manage them</h2>
      <p>
        <strong>In the app</strong>: by signing out, uninstalling the app or
        clearing its data from the phone’s settings. <strong>On the website</strong>:
        from your browser settings — <strong>Chrome</strong> (Privacy and security
        → Cookies and other site data), <strong>Safari</strong> (Privacy → Manage
        Website Data), <strong>Edge</strong> (Cookies and site permissions),{" "}
        <strong>Firefox</strong> (Privacy &amp; Security → Cookies and Site Data).
        Without the language cookie, the website is shown in your browser’s
        language.
      </p>

      <h2>7. Updates and contact</h2>
      <p>
        This Cookie Policy may be updated; the date of the last update is shown at
        the top of the document. For the overall processing of personal data, see
        the Privacy Policy. For any request: {mail}.
      </p>

      <h2>8. Language</h2>
      <p>
        This Cookie Policy is published in Italian and English; in case of any
        discrepancy, the Italian version prevails.
      </p>
    </>
  );
}
