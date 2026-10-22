import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/landing/legal-shell";
import { LEGAL_EMAIL } from "@/components/legal/legal-meta";
import type { LangParams } from "@/lib/i18n/public-locale";

// Pagina di assistenza: è il «Support URL» degli store (Apple l'ha chiesta il
// 18 ottobre 2026, guideline 1.5: la home non bastava). Come scriverci e le
// risposte che servono più spesso; i nomi dei pulsanti sono quelli dell'app
// (dictionaries.ts): se cambiano là, vanno cambiati qui.

export function generateMetadata({ params }: LangParams): Metadata {
  const en = params.lang === "en";
  return {
    alternates: { canonical: "/support" },
    title: en ? "Support — BudgetBase" : "Assistenza — BudgetBase",
    description: en
      ? "How to contact BudgetBase support, and answers to the most common questions."
      : "Come contattare l'assistenza di BudgetBase e le risposte alle domande più comuni.",
  };
}

export default function SupportPage({ params }: LangParams) {
  return params.lang === "en" ? <SupportEn /> : <SupportIt />;
}

const mail = <a href={`mailto:${LEGAL_EMAIL}`}>{LEGAL_EMAIL}</a>;

function SupportEn() {
  return (
    <LegalShell
      locale="en"
      title="Support"
      intro="A question, a problem or a suggestion about BudgetBase? Here are the most common answers and how to reach us."
    >
      <h2>Contact us</h2>
      <p>
        Email {mail}. We answer in English or Italian. To help us help you,
        tell us which device you use (iPhone, iPad, Android, computer) and
        what happened.
      </p>
      <p>
        <strong>Never send us your password or your recovery code</strong>:
        we never ask for them and we don&apos;t need them to help you.
      </p>

      <h2>Frequently asked questions</h2>

      <h3>I forgot my password</h3>
      <p>
        On the sign-in screen tap <strong>“Forgot password?”</strong>: we
        email you a link to choose a new one. Your data is encrypted with your
        password, so to open it again you need one of these: your old
        password, a device where the app is already open (open the link
        there), or your recovery code. Without any of them the data cannot be
        recovered, not even by us.
      </p>

      <h3>How do I create a recovery code?</h3>
      <p>
        <strong>Settings → Security → Recovery code</strong>, then{" "}
        <strong>“Generate a code”</strong>. Write it down and keep it with
        your documents, not on your phone.
      </p>

      <h3>How do I export my data?</h3>
      <p>
        <strong>Settings → Data and sync → “Export Excel”</strong>.
      </p>

      <h3>Does it work offline, and on more than one device?</h3>
      <p>
        Yes. The app works without a connection and syncs your changes as soon
        as it is back online. With the same account you can use it on more
        than one device.
      </p>

      <h3>How do I report another user&apos;s name or photo?</h3>
      <p>
        In <strong>Sharing</strong>, tap <strong>“Report name or photo”</strong>{" "}
        (or <strong>“Report the group’s name or photo”</strong>). You can also
        write to us.
      </p>

      <h3>How do I delete my account?</h3>
      <p>
        <strong>Settings → Danger zone → “Delete account”</strong>. Everything
        that gets deleted, and what to do if you can&apos;t sign in:{" "}
        <Link href="/delete-account">Delete your account</Link>.
      </p>

      <h3>Privacy</h3>
      <p>
        How we handle your data is in the{" "}
        <Link href="/privacy">Privacy Policy</Link>. To exercise your rights,
        write to the same address.
      </p>
    </LegalShell>
  );
}

function SupportIt() {
  return (
    <LegalShell
      locale="it"
      title="Assistenza"
      intro="Hai una domanda, un problema o un suggerimento su BudgetBase? Qui trovi le risposte più comuni e come scriverci."
    >
      <h2>Scrivici</h2>
      <p>
        Scrivi a {mail}. Rispondiamo in italiano o in inglese. Per aiutarti
        prima, dicci che dispositivo usi (iPhone, iPad, Android, computer) e
        cosa è successo.
      </p>
      <p>
        <strong>Non mandarci mai la password né il codice di recupero</strong>:
        non li chiediamo mai e non ci servono per aiutarti.
      </p>

      <h2>Domande frequenti</h2>

      <h3>Ho dimenticato la password</h3>
      <p>
        Nella schermata di accesso tocca <strong>«Password dimenticata?»</strong>:
        ti mandiamo via email un link per sceglierne una nuova. I tuoi dati sono
        cifrati con la password, quindi per riaprirli serve una di queste cose:
        la vecchia password, un dispositivo dove l&apos;app è già aperta (apri
        lì il link) oppure il codice di recupero. Senza nessuna delle tre i dati
        non si possono recuperare, nemmeno da noi.
      </p>

      <h3>Come creo il codice di recupero?</h3>
      <p>
        <strong>Impostazioni → Sicurezza → Codice di recupero</strong>, poi{" "}
        <strong>«Genera un codice»</strong>. Scrivilo e conservalo dove tieni i
        documenti, non dentro il telefono.
      </p>

      <h3>Come esporto i miei dati?</h3>
      <p>
        <strong>Impostazioni → Dati e sincronizzazione → «Esporta Excel»</strong>.
      </p>

      <h3>Funziona senza connessione e su più dispositivi?</h3>
      <p>
        Sì. L&apos;app funziona anche senza rete e sincronizza le modifiche
        appena torna la connessione. Con lo stesso account puoi usarla su più
        dispositivi.
      </p>

      <h3>Come segnalo il nome o la foto di un altro utente?</h3>
      <p>
        In <strong>Condivisione</strong> tocca <strong>«Segnala nome o foto»</strong>{" "}
        (oppure <strong>«Segnala nome o foto del gruppo»</strong>). Puoi anche
        scriverci.
      </p>

      <h3>Come elimino l&apos;account?</h3>
      <p>
        <strong>Impostazioni → Zona pericolosa → «Elimina account»</strong>.
        Cosa viene eliminato, e cosa fare se non riesci ad accedere:{" "}
        <Link href="/delete-account">Elimina il tuo account</Link>.
      </p>

      <h3>Privacy</h3>
      <p>
        Come trattiamo i tuoi dati è spiegato nella{" "}
        <Link href="/privacy">Privacy Policy</Link>. Per esercitare i tuoi
        diritti scrivi allo stesso indirizzo.
      </p>
    </LegalShell>
  );
}
