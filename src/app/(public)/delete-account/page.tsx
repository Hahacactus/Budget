import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/landing/legal-shell";
import { getPublicLocale } from "@/lib/i18n/server-locale";

// Pagina pubblica di richiesta eliminazione account. Serve come URL web di
// cancellazione richiesto da Google Play (e utile per Apple): spiega cosa viene
// eliminato e come farlo in-app. L'eliminazione vera avviene in Impostazioni →
// Zona pericolosa (autenticata) via POST /api/account/delete.

const EMAIL = "lollofilipetta@gmail.com";

export function generateMetadata(): Metadata {
  const en = getPublicLocale() === "en";
  return {
    title: en
      ? "Delete your account — BudgetBase"
      : "Elimina il tuo account — BudgetBase",
    description: en
      ? "How to permanently delete your BudgetBase account and all associated data."
      : "Come eliminare in modo permanente il tuo account BudgetBase e tutti i dati associati.",
  };
}

const ctaClass =
  "inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#20284a] dark:bg-[#33406e] px-6 text-base font-semibold text-white transition-transform hover:-translate-y-0.5";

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
        <li>Any receipt images and app preferences.</li>
      </ul>
      <p>
        Deletion is immediate and <strong>irreversible</strong>: the data cannot
        be recovered.
      </p>

      <h2>How to delete your account (in the app)</h2>
      <ol>
        <li>Sign in to BudgetBase.</li>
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

      <div className="mt-8">
        <Link href="/login" className={ctaClass}>
          Sign in to delete your account
        </Link>
      </div>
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
        <li>Eventuali immagini degli scontrini e le preferenze dell&apos;app.</li>
      </ul>
      <p>
        L&apos;eliminazione è immediata e <strong>irreversibile</strong>: i dati
        non possono essere recuperati.
      </p>

      <h2>Come eliminare l&apos;account (nell&apos;app)</h2>
      <ol>
        <li>Accedi a BudgetBase.</li>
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

      <div className="mt-8">
        <Link href="/login" className={ctaClass}>
          Accedi per eliminare l&apos;account
        </Link>
      </div>
    </LegalShell>
  );
}
