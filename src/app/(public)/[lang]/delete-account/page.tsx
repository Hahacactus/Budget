import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/landing/legal-shell";
import type { LangParams } from "@/lib/i18n/public-locale";

// Pagina pubblica di richiesta eliminazione account. Serve come URL web di
// cancellazione richiesto da Google Play (e utile per Apple): spiega cosa viene
// eliminato e come farlo in-app. L'eliminazione vera avviene in Impostazioni →
// Zona pericolosa (autenticata), con la funzione fv_delete_my_account del
// database.

const EMAIL = "support@budgetbase.it";

export function generateMetadata({ params }: LangParams): Metadata {
  const en = params.lang === "en";
  return {
    alternates: { canonical: "/delete-account" },
    title: en
      ? "Delete your account — BudgetBase"
      : "Elimina il tuo account — BudgetBase",
    description: en
      ? "How to permanently delete your BudgetBase account and all associated data."
      : "Come eliminare in modo permanente il tuo account BudgetBase e tutti i dati associati.",
  };
}

export default function DeleteAccountPage({ params }: LangParams) {
  return params.lang === "en" ? <DeleteEn /> : <DeleteIt />;
}

function DeleteEn() {
  return (
    <LegalShell
      locale="en"
      title="Delete your account"
      intro="You can permanently delete your BudgetBase account and all associated data at any time, directly in the app."
    >
      <h2>What gets deleted</h2>
      <ul>
        <li>Your login (email and password).</li>
        <li>
          All your accounts, transactions, categories, vendors and budgets.
        </li>
        <li>
          Your username, profile photo, encryption keys, memberships of shared
          groups, reports you made or received and the record of your
          acceptance of the Terms.
        </li>
        <li>
          The groups you created: they are deleted for all members, who keep
          their own data.
        </li>
        <li>
          On the device: receipt images (which BudgetBase never uploads) and
          app preferences. Backups your phone or computer has already made
          (for example iCloud) are managed by you: delete them from the
          device’s settings.
        </li>
      </ul>
      <p>
        Your account and the app data are removed{" "}
        <strong>immediately</strong> from the active database, and the
        deletion <strong>cannot be undone</strong>: neither you nor we can
        bring the account back. Separately, our database provider (Supabase)
        may keep up to seven daily copies of the database, which may still
        contain them until they are replaced (Supabase does not state a precise
        period); on our current plan we can neither view these copies nor
        restore from them. Also remaining for a limited time: technical logs (kept by
        Supabase under its data processing agreement), the emails we sent you
        and their logs (up to 30 days, plus up to 7 days in backups, at Resend
        in the USA) and any emails you wrote to support (deleted within 12
        months, also where they were forwarded to be handled). What another group member has exported or copied
        on their own stays with them: we have no way of deleting it. Details in
        the <Link href="/privacy">Privacy Policy</Link> (§ 7).
      </p>

      <h2>How to delete your account (in the app)</h2>
      <ol>
        <li>Open the BudgetBase app and sign in.</li>
        <li>Open <strong>Settings</strong>.</li>
        <li>Scroll to the <strong>“Danger zone”</strong> section.</li>
        <li>
          Tap <strong>“Delete account”</strong>, type{" "}
          <strong>DELETE</strong> to confirm, and confirm.
        </li>
      </ol>

      <h2>Prefer that we do it for you?</h2>
      <p>
        If you can&apos;t sign in, email us at{" "}
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a> from the address associated with
        your account, and we&apos;ll delete your account and data for you.
      </p>

    </LegalShell>
  );
}

function DeleteIt() {
  return (
    <LegalShell
      locale="it"
      title="Elimina il tuo account"
      intro="Puoi eliminare in modo permanente il tuo account BudgetBase e tutti i dati associati in qualsiasi momento, direttamente nell'app."
    >
      <h2>Cosa viene eliminato</h2>
      <ul>
        <li>Le tue credenziali (email e password).</li>
        <li>
          Tutti i tuoi conti, movimenti, categorie, fornitori e budget.
        </li>
        <li>
          Nome utente, foto profilo, chiavi di cifratura, appartenenza ai gruppi
          condivisi, segnalazioni fatte o ricevute e la registrazione
          dell&apos;accettazione dei Termini.
        </li>
        <li>
          I gruppi che hai creato: vengono eliminati per tutti i membri, che
          conservano i propri dati.
        </li>
        <li>
          Sul dispositivo: le immagini degli scontrini (che BudgetBase non
          carica mai) e le preferenze dell&apos;app. I backup già fatti dal
          telefono o dal computer (per esempio iCloud) li gestisci tu: si
          eliminano dalle impostazioni del dispositivo.
        </li>
      </ul>
      <p>
        Account e dati dell&apos;app vengono rimossi{" "}
        <strong>subito</strong> dal database attivo e la cancellazione{" "}
        <strong>non si può annullare</strong>: né tu né noi possiamo
        riportare indietro l&apos;account. A parte, il fornitore del database
        (Supabase) può conservare fino a sette copie giornaliere del database,
        che possono contenerli ancora finché non vengono sostituite (Supabase
        non indica un termine preciso); con il nostro piano attuale non
        possiamo né consultarle né ripristinarle. Restano inoltre,
        per un tempo limitato: i log tecnici (conservati da Supabase secondo il
        suo accordo sul trattamento dei dati), le email che ti abbiamo inviato
        e i loro registri (fino a 30 giorni, più fino a 7 nelle copie di
        sicurezza, presso Resend negli USA) e le eventuali email che hai
        scritto all&apos;assistenza (cancellate entro 12 mesi, anche dove sono
        state inoltrate per gestirle). Ciò che un altro membro di un gruppo ha
        esportato o copiato per conto suo resta in suo possesso: non abbiamo modo di
        cancellarlo. Dettagli nella <Link href="/privacy">Privacy Policy</Link> (§ 7).
      </p>

      <h2>Come eliminare l&apos;account (nell&apos;app)</h2>
      <ol>
        <li>Apri l&apos;app BudgetBase ed entra nel tuo account.</li>
        <li>Apri le <strong>Impostazioni</strong>.</li>
        <li>Scorri fino alla sezione <strong>«Zona pericolosa»</strong>.</li>
        <li>
          Tocca <strong>«Elimina account»</strong>, scrivi{" "}
          <strong>ELIMINA</strong> per confermare e conferma.
        </li>
      </ol>

      <h2>Preferisci che lo facciamo noi?</h2>
      <p>
        Se non riesci ad accedere, scrivici a{" "}
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a> dall&apos;indirizzo associato al
        tuo account: elimineremo account e dati per te.
      </p>

    </LegalShell>
  );
}
