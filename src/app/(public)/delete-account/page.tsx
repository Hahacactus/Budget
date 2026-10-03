import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import { getPublicLocale } from "@/lib/i18n/server-locale";

// Pagina pubblica di richiesta eliminazione account. Serve come URL web di
// cancellazione richiesto da Google Play (e utile per Apple): spiega cosa viene
// eliminato e come farlo in-app. L'eliminazione vera avviene in Impostazioni →
// Zona pericolosa (autenticata) via POST /api/account/delete.

const EMAIL = "support@budgetbase.it";

export function generateMetadata(): Metadata {
  const en = getPublicLocale() === "en";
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

export default function DeleteAccountPage() {
  return getPublicLocale() === "en" ? <DeleteEn /> : <DeleteIt />;
}

function DeleteEn() {
  return (
    <LegalShell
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
          Your username, profile photo, encryption keys and memberships of
          shared groups.
        </li>
        <li>
          The groups you created: they are deleted for all members, who keep
          their own data.
        </li>
        <li>
          On the device: receipt images (which never leave it) and app
          preferences.
        </li>
      </ul>
      <p>
        Deletion is immediate and <strong>irreversible</strong>: the data cannot
        be recovered. It may remain in automatic backups for up to 7 days, after
        which they are overwritten.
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
          Nome utente, foto profilo, chiavi di cifratura e appartenenza ai
          gruppi condivisi.
        </li>
        <li>
          I gruppi che hai creato: vengono eliminati per tutti i membri, che
          conservano i propri dati.
        </li>
        <li>
          Sul dispositivo: le immagini degli scontrini (che non ne escono mai) e
          le preferenze dell&apos;app.
        </li>
      </ul>
      <p>
        L&apos;eliminazione è immediata e <strong>irreversibile</strong>: i dati
        non possono essere recuperati. Possono restare nei backup automatici
        fino a 7 giorni, dopo i quali vengono sovrascritti.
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
