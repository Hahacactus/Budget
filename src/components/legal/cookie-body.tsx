import * as React from "react";
import { LEGAL_EMAIL, type LegalLocale } from "./legal-meta";

// Corpo della Cookie Policy, condiviso tra pagina web pubblica e viewer in-app.
// Il Servizio è solo l'app: il sito pubblico ospita i documenti legali e basta.
// Sito e app stanno in sezioni separate (revisione legale del 3 ottobre 2026):
// l'eccezione dell'art. 122 per gli strumenti tecnici vale per il sito; nell'app
// ML Kit su Android NON è tecnico (statistiche di Google) e va col consenso.
export function CookieBody({ locale }: { locale: LegalLocale }) {
  return locale === "en" ? <CookieEn /> : <CookieIt />;
}

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

function CookieIt() {
  return (
    <>
      <h2>1. In sintesi</h2>
      <p>
        Il <strong>sito pubblico</strong>, che ospita le informazioni sull’app e
        i documenti legali, usa soltanto cookie tecnici: uno per ricordare la
        lingua scelta e, per il solo tempo di reimpostare la password o
        confermare l’email, uno di sessione. L’<strong>app</strong> non usa
        cookie: conserva sul dispositivo soltanto le informazioni che le
        servono per funzionare. L’unica eccezione è ML Kit di Google su Android,
        che salva un identificativo e manda dati d’uso a Google: per questo si
        usa solo con il consenso (§ 3).
      </p>

      <h2>2. Il sito pubblico</h2>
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
            <td data-label="Nome">
              <code>fv-locale</code>
            </td>
            <td data-label="Fornitore">BudgetBase (prima parte)</td>
            <td data-label="Finalità">Ricordare la lingua scelta (italiano / inglese).</td>
            <td data-label="Durata">1 anno.</td>
            <td data-label="Tipo">Tecnico / funzionale</td>
          </tr>
          <tr>
            <td data-label="Nome">
              <code>sb-…-auth-token</code>
            </td>
            <td data-label="Fornitore">Supabase, per conto di BudgetBase</td>
            <td data-label="Finalità">
              Solo se si reimposta la password o si conferma l’email dal sito,
              aprendo il link ricevuto per email: tiene la sessione aperta dal
              link finché l’operazione è completata.
            </td>
            <td data-label="Durata">
              Cancellato appena l’operazione è completata; se la si
              interrompe, scade da sé dopo un’ora.
            </td>
            <td data-label="Tipo">Tecnico / necessario</td>
          </tr>
        </tbody>
      </table>
      <p>
        Il sito salva la stessa scelta, e quella del tema chiaro o scuro, anche
        nella memoria locale del browser (<code>localStorage</code>), che resta
        sul dispositivo e non viene trasmessa. Queste due voci non scadono da
        sole: restano finché l’utente non cambia la scelta o non cancella i dati
        del sito dal browser (§ 6). Cloudflare, che ospita il sito, non
        imposta altri cookie: le sue funzioni anti-bot che ne usano uno (per
        esempio <code>__cf_bm</code>, valido 30 minuti) non sono attive, e le
        richieste automatiche che blocca vengono respinte senza cookie. Se in
        futuro venissero attivate, questa tabella sarà aggiornata.
      </p>

      <h2>3. Cosa conserva l’app sul dispositivo</h2>
      <p>
        Queste informazioni non sono cookie. Quelle che servono solo al
        dispositivo (preferenze, stato dell’interfaccia, chiavi, foto degli
        scontrini, sintesi dei widget e, senza account, tutti i dati) BudgetBase{" "}
        <strong>non le trasmette</strong>. Con un account, invece, la copia dei
        dati sul dispositivo è la stessa che si sincronizza con il cloud, come
        descritto nella Privacy Policy. Su iPhone e
        iPad possono finire nei backup del sistema (iCloud o computer), se
        l’utente li ha attivati.
      </p>
      <ul>
        <li>
          le preferenze: tema, lingua, valuta, conto attivo, stato
          dell’interfaccia e dei filtri;
        </li>
        <li>
          lo stato del benvenuto e del tutorial, e la versione e la data dei
          Termini accettati;
        </li>
        <li>
          con un account: il marcatore di accesso, che permette di aprire l’app
          anche senza rete, e una copia dei dati per il funzionamento offline;
        </li>
        <li>
          senza account: tutti i dati inseriti, che BudgetBase non trasmette;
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
        <li>
          la preferenza del blocco biometrico, se attivato, e su Android la
          scelta su ML Kit, con la data e la versione del testo mostrato.
        </li>
      </ul>
      <p>
        <strong>ML Kit su Android (componente di Google).</strong> Se alla prima
        scansione l’utente accetta di usarlo, ML Kit salva sul telefono un
        identificativo per installazione e legge le caratteristiche del
        dispositivo (produttore, modello, sistema), che invia a Google con dati
        d’uso e di prestazione della lettura, per statistiche e diagnostica di
        Google. Non è necessario a leggere lo scontrino: per questo si chiede il
        consenso, e senza ML Kit non si avvia. Foto e testo degli scontrini non
        vengono inviati. Dettagli nella Privacy Policy (§ 2).
      </p>
      <p>
        Uscendo dall’account si cancellano dal dispositivo i dati, le chiavi, le
        fotografie degli scontrini e la sintesi dei widget; disinstallando l’app
        o cancellandone i dati si cancella tutto, tranne i backup del sistema
        già fatti, che si eliminano dalle impostazioni del dispositivo.
      </p>

      <h2>4. Cosa non usiamo</h2>
      <p>
        BudgetBase <strong>non utilizza</strong>, né nell’app né nel sito,
        cookie o strumenti pubblicitari, di profilazione o di tracciamento fra
        app e siti diversi. Nel sito non ci sono strumenti analitici (come
        Google Analytics). Nell’app l’unico strumento che raccoglie dati d’uso
        è ML Kit su Android, solo con il consenso (§ 3).
      </p>

      <h2>5. Consenso</h2>
      <p>
        <strong>Sito.</strong> Usa esclusivamente strumenti tecnici necessari
        al funzionamento, esenti dall’obbligo di consenso preventivo ai sensi
        dell’art. 122 del d.lgs. 196/2003, delle Linee guida del Garante e della
        Direttiva ePrivacy 2002/58/CE: per questo non è mostrato un banner di
        consenso.
      </p>
      <p>
        <strong>App.</strong> Ciò che conserva sul dispositivo è necessario al
        servizio richiesto, tranne ML Kit su Android: il consenso si chiede
        alla prima scansione, prima che ML Kit si avvii, e si ritira in qualsiasi
        momento in Impostazioni › Scansione scontrini.
      </p>

      <h2>6. Come gestirli</h2>
      <p>
        <strong>Nell’app</strong>: ML Kit da Impostazioni › Scansione scontrini;
        il resto uscendo dall’account, disinstallando l’app o cancellandone i
        dati dalle impostazioni del telefono. <strong>Nel sito</strong>: dalle
        impostazioni del browser — <strong>Chrome</strong> (Privacy e sicurezza →
        Cookie e altri dati dei siti), <strong>Safari</strong> (Privacy →
        Gestisci dati dei siti web), <strong>Edge</strong> (Cookie e
        autorizzazioni del sito), <strong>Firefox</strong> (Privacy e sicurezza
        → Cookie e dati dei siti web). Senza il cookie della lingua, il sito si
        mostra nella lingua del browser.
      </p>

      <h2>7. Aggiornamenti e contatti</h2>
      <p>
        La presente Cookie Policy può essere aggiornata; la data dell’ultimo
        aggiornamento è in cima al documento. Per il trattamento complessivo dei
        dati si rimanda alla Privacy Policy. Per qualsiasi richiesta: {mail}.
      </p>

      <h2>8. Lingua</h2>
      <p>
        La presente Cookie Policy è pubblicata in italiano e in inglese, e le
        due versioni hanno lo stesso valore; in caso di discrepanza vale la
        lettura più chiara e più favorevole all’utente.
      </p>
    </>
  );
}

function CookieEn() {
  return (
    <>
      <h2>1. In short</h2>
      <p>
        The <strong>public website</strong>, which hosts information about the
        app and the legal documents, uses only technical cookies: one to
        remember the chosen language and, only while you reset your password or
        confirm your email, a session cookie. The <strong>app</strong> does not
        use cookies: it keeps on your device only the information it needs to
        work. The one exception is Google’s ML Kit on Android, which stores an
        identifier and sends usage data to Google: that is why it is used only
        with your consent (§ 3).
      </p>

      <h2>2. The public website</h2>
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
            <td data-label="Name">
              <code>fv-locale</code>
            </td>
            <td data-label="Provider">BudgetBase (first party)</td>
            <td data-label="Purpose">Remember the chosen language (Italian / English).</td>
            <td data-label="Duration">1 year.</td>
            <td data-label="Type">Technical / functional</td>
          </tr>
          <tr>
            <td data-label="Name">
              <code>sb-…-auth-token</code>
            </td>
            <td data-label="Provider">Supabase, on behalf of BudgetBase</td>
            <td data-label="Purpose">
              Only if you reset your password or confirm your email on the
              website, by opening the link received by email: it keeps the
              session opened by the link until the operation is complete.
            </td>
            <td data-label="Duration">
              Deleted as soon as the operation is complete; if you stop midway,
              it expires by itself after one hour.
            </td>
            <td data-label="Type">Technical / strictly necessary</td>
          </tr>
        </tbody>
      </table>
      <p>
        The website also saves the same choice, and the light or dark theme, in
        the browser’s local storage (<code>localStorage</code>), which stays on
        your device and is not transmitted. These two entries do not expire on
        their own: they stay until you change your choice or clear the site’s
        data from your browser (§ 6). Cloudflare, which hosts the website,
        sets no other cookies: its bot-protection features that use one (for
        example <code>__cf_bm</code>, valid for 30 minutes) are not enabled,
        and the automated requests it blocks are refused without a cookie. If
        they are enabled in the future, this table will be updated.
      </p>

      <h2>3. What the app keeps on your device</h2>
      <p>
        This information is not a cookie. What only serves the device
        (preferences, interface state, keys, receipt photos, the widget
        summary and, without an account, all your data) BudgetBase{" "}
        <strong>does not transmit</strong>. With an account, instead, the copy
        of your data on the device is the same one that syncs with the cloud,
        as described in the Privacy Policy. On iPhone and
        iPad it may end up in system backups (iCloud or a computer), if you
        have turned them on.
      </p>
      <ul>
        <li>
          preferences: theme, language, currency, active account, interface and
          filter state;
        </li>
        <li>
          the welcome and tutorial state, and the version and date of the Terms
          you accepted;
        </li>
        <li>
          with an account: the sign-in marker, which lets the app open without a
          connection, and a copy of your data for offline use;
        </li>
        <li>without an account: all the data you enter, which BudgetBase does not transmit;</li>
        <li>
          the keys that open your encrypted data, in the system’s protected
          store (Keychain on iPhone, iPad and Mac, Keystore on Android, Credential
          Manager on Windows);
        </li>
        <li>receipt photos, as files in the app’s data area;</li>
        <li>on iPhone and iPad, the summary shown by widgets (see the Privacy Policy);</li>
        <li>
          the biometric-lock preference, if enabled, and on Android your choice
          about ML Kit, with the date and the version of the text shown.
        </li>
      </ul>
      <p>
        <strong>ML Kit on Android (a Google component).</strong> If you agree to
        use it on your first scan, ML Kit stores a per-installation identifier on
        the phone and reads the device’s characteristics (manufacturer, model,
        system), which it sends to Google together with usage and performance
        data about reading, for Google’s statistics and diagnostics. It is not
        needed to read the receipt: that is why consent is asked, and without it
        ML Kit does not start. Receipt photos and text are not sent. Details in
        the Privacy Policy (§ 2).
      </p>
      <p>
        Signing out removes from the device your data, keys, receipt photos and
        the widget summary; uninstalling the app or clearing its data removes
        everything, except system backups already made, which you delete from
        the device’s settings.
      </p>

      <h2>4. What we do not use</h2>
      <p>
        BudgetBase <strong>does not use</strong>, in the app or on the website,
        advertising, profiling or cross-app and cross-site tracking cookies or
        tools. The website has no analytics tools (such as Google Analytics). In
        the app, the only tool that collects usage data is ML Kit on Android,
        only with your consent (§ 3).
      </p>

      <h2>5. Consent</h2>
      <p>
        <strong>Website.</strong> It uses only technical tools needed for it to
        work, exempt from the prior-consent requirement under Art. 122 of
        Legislative Decree 196/2003, the Italian DPA’s Guidelines and the
        ePrivacy Directive 2002/58/EC: that is why no consent banner is shown.
      </p>
      <p>
        <strong>App.</strong> What it keeps on the device is needed for the
        service you request, except ML Kit on Android: consent is asked on your
        first scan, before ML Kit starts, and can be withdrawn at any time in
        Settings › Receipt scanning.
      </p>

      <h2>6. How to manage them</h2>
      <p>
        <strong>In the app</strong>: ML Kit from Settings › Receipt scanning;
        the rest by signing out, uninstalling the app or clearing its data from
        the phone’s settings. <strong>On the website</strong>: from your browser
        settings — <strong>Chrome</strong> (Privacy and security → Cookies and
        other site data), <strong>Safari</strong> (Privacy → Manage Website
        Data), <strong>Edge</strong> (Cookies and site permissions),{" "}
        <strong>Firefox</strong> (Privacy &amp; Security → Cookies and Site
        Data). Without the language cookie, the website is shown in your
        browser’s language.
      </p>

      <h2>7. Updates and contact</h2>
      <p>
        This Cookie Policy may be updated; the date of the last update is shown at
        the top of the document. For the overall processing of personal data, see
        the Privacy Policy. For any request: {mail}.
      </p>

      <h2>8. Language</h2>
      <p>
        This Cookie Policy is published in Italian and English, and both
        versions have the same value; in case of any discrepancy, the clearer
        reading and the one more favourable to you applies.
      </p>
    </>
  );
}
