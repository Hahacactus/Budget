"use client";

// =============================================================================
// terms-consent.tsx — accettazione ESPLICITA dei Termini, registrata sul server
// =============================================================================
// Revisione legale del 3 ottobre 2026: prima l'accettazione era il tocco su
// «Crea un account» e restava solo sul dispositivo, quindi non si poteva
// dimostrare. Ora:
// - alla registrazione due caselle obbligatorie (età e Termini; approvazione
//   specifica delle clausole, artt. 1341-1342 c.c.), e la versione accettata
//   viaggia nei metadati di `signUp`: la riga la scrive il trigger
//   `fv_record_signup_terms` (supabase_legal_records.sql);
// - `TermsGate`: chi ha un account senza la riga di `TERMS_VERSION` (account
//   nati prima, o Termini cambiati) se li vede riproporre.
// - Senza account (audit finale del 6 ottobre) le stesse due caselle, con
//   versione e ora salvate sul dispositivo: anche lì la prova esiste.
// - Chi non accetta può esportare i dati ed eliminarli (account o dati sul
//   telefono) senza scrivere all'assistenza.
// L'informativa privacy NON si accetta: si dichiara di averla letta.
// =============================================================================

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { LegalModal } from "./legal-modal";
import { TERMS_VERSION, type LegalDoc } from "./legal-meta";
import { useLocale, useT } from "@/lib/i18n/locale-context";
import { createClient } from "@/lib/supabase/client";
import { isLocalOnly } from "@/lib/storage/mode";
import { useSignOut } from "@/components/layout/nav-common";
import { useStore } from "@/lib/store";
import { exportWorkbook } from "@/lib/export";
import { purgeLocalData } from "@/lib/storage/sync";
import { useToast } from "@/components/ui/toaster";
import { askConfirm } from "@/components/ui/confirm";
import { errorMessage } from "@/lib/utils";

// Senza account l'accettazione resta sul dispositivo: versione, ora e le due
// caselle, come la riga di `terms_acceptances`.
const LOCAL_TERMS_KEY = "familyvault.terms.local";

function localAcceptedVersion(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_TERMS_KEY) ?? "null") as {
      version?: unknown;
    } | null;
    return typeof v?.version === "string" ? v.version : null;
  } catch {
    return null;
  }
}

/** Senza account: l'accettazione data al login («Usa senza account») o dalla
 *  finestra qui sotto. Così chi ha già spuntato le caselle non se le rivede. */
export function recordLocalTermsAcceptance(): void {
  try {
    localStorage.setItem(
      LOCAL_TERMS_KEY,
      JSON.stringify({
        version: TERMS_VERSION,
        clauses_approved: true,
        accepted_at: new Date().toISOString(),
      })
    );
  } catch {
    // Senza storage si richiede al prossimo avvio.
  }
}

/** Le due caselle con i link ai documenti. Controllate dal chiamante. */
export function TermsConsentFields({
  terms,
  clauses,
  onTerms,
  onClauses,
}: {
  terms: boolean;
  clauses: boolean;
  onTerms: (v: boolean) => void;
  onClauses: (v: boolean) => void;
}) {
  const t = useT();
  const locale = useLocale().locale === "en" ? "en" : "it";
  const [doc, setDoc] = React.useState<LegalDoc | null>(null);
  const link = (d: LegalDoc, label: string) => (
    <button
      type="button"
      onClick={() => setDoc(d)}
      className="underline underline-offset-2"
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-3 text-left">
      <label className="flex items-start gap-2.5 text-xs leading-relaxed">
        <Checkbox
          checked={terms}
          onCheckedChange={(v) => onTerms(v === true)}
          className="mt-0.5"
        />
        <span>
          {t("legal.ageTerms")} {link("termini", t("onboarding.welcome.terms"))}.
        </span>
      </label>
      <label className="flex items-start gap-2.5 text-xs leading-relaxed">
        <Checkbox
          checked={clauses}
          onCheckedChange={(v) => onClauses(v === true)}
          className="mt-0.5"
        />
        <span>{t("legal.clauses")}</span>
      </label>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t("login.privacyPre")} {link("privacy", t("login.consentPrivacy"))}.
      </p>
      <LegalModal doc={doc} locale={locale} onClose={() => setDoc(null)} />
    </div>
  );
}

/** La versione corrente dei Termini si accetta una volta. Con l'account: mai
 *  prima della prima schermata e mai senza rete (un controllo mancato si rifà
 *  al prossimo avvio, non blocca l'app). Senza account: subito, dal telefono. */
export function TermsGate() {
  const t = useT();
  const toast = useToast();
  const store = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const { signingOut, signOut } = useSignOut();
  const [needed, setNeeded] = React.useState(false);
  const [local, setLocal] = React.useState(false);
  const [first, setFirst] = React.useState(false);
  // Chi va a eliminare l'account dalle Impostazioni: lì la finestra si toglie,
  // fuori torna.
  const [inSettings, setInSettings] = React.useState(false);
  const [terms, setTerms] = React.useState(false);
  const [clauses, setClauses] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    if (isLocalOnly()) {
      const v = localAcceptedVersion();
      setLocal(true);
      setFirst(v === null);
      if (v !== TERMS_VERSION) setNeeded(true);
      return;
    }
    let vivo = true;
    // Dopo l'avvio: la richiesta può dover rinnovare il token, e all'avvio
    // la rete serve ad altro.
    const timer = window.setTimeout(async () => {
      if (navigator.onLine === false) return;
      const { data, error } = await createClient()
        .from("terms_acceptances")
        .select("id")
        .eq("terms_version", TERMS_VERSION)
        .limit(1);
      if (vivo && !error && data.length === 0) setNeeded(true);
    }, 4000);
    return () => {
      vivo = false;
      window.clearTimeout(timer);
    };
  }, []);

  React.useEffect(() => {
    if (inSettings && !pathname.startsWith("/settings")) setInSettings(false);
  }, [inSettings, pathname]);

  if (!needed || inSettings) return null;

  const accept = async () => {
    if (local) {
      recordLocalTermsAcceptance();
      setNeeded(false);
      return;
    }
    setBusy(true);
    setFailed(false);
    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    const { error } = uid
      ? await supabase.from("terms_acceptances").insert({
          user_id: uid,
          terms_version: TERMS_VERSION,
          clauses_approved: true,
          source: "update",
        })
      : { error: new Error("no session") };
    setBusy(false);
    if (error) setFailed(true);
    else setNeeded(false);
  };

  const exportData = async () => {
    try {
      await exportWorkbook({
        accounts: store.accounts,
        categories: store.categories,
        vendors: store.vendors,
        transactions: store.transactions,
        budgets: store.budgets,
      });
      toast.success(t("reports.exportDone"), t("reports.exportDoneDesc"));
    } catch (e) {
      toast.error(t("reports.exportFailed"), errorMessage(e));
    }
  };

  const deleteLocal = async () => {
    if (!(await askConfirm(t("legal.refuse.confirmDeleteLocal")))) return;
    purgeLocalData();
    window.location.assign("/");
  };

  return (
    <div
      id="terms-gate"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-gate-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 md:items-center"
    >
      <div
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-background p-5 md:rounded-3xl"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 20px)" }}
      >
        <h2 id="terms-gate-title" className="text-lg font-semibold">
          {t(first ? "legal.first.title" : "legal.update.title")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(first ? "legal.first.body" : local ? "legal.update.bodyLocal" : "legal.update.body")}
        </p>
        <div className="mt-4">
          <TermsConsentFields
            terms={terms}
            clauses={clauses}
            onTerms={setTerms}
            onClauses={setClauses}
          />
        </div>
        {failed ? (
          <p role="alert" className="mt-3 text-sm text-expense">
            {t("legal.update.error")}
          </p>
        ) : null}
        <div className="mt-5 grid gap-2">
          <Button
            size="lg"
            disabled={!terms || !clauses || busy}
            onClick={() => void accept()}
          >
            {t("legal.update.accept")}
          </Button>
        </div>
        {/* Chi non accetta: i suoi dati, fuori e via, senza scrivere a nessuno.
            Bottoni pieni da 44 px: i «sm» di prima erano troppo piccoli da
            toccare. */}
        <p className="mt-5 text-xs text-muted-foreground">
          {t("legal.refuse.intro")}
        </p>
        <div className="mt-2 grid gap-2">
          <Button variant="outline" className="min-h-11" onClick={() => void exportData()}>
            {t("legal.refuse.export")}
          </Button>
          {local ? (
            <Button variant="outline" className="min-h-11" onClick={() => void deleteLocal()}>
              {t("legal.refuse.deleteLocal")}
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() => {
                  setInSettings(true);
                  router.push("/settings/account");
                }}
              >
                {t("legal.refuse.deleteAccount")}
              </Button>
              <Button
                variant="outline"
                className="min-h-11"
                disabled={signingOut}
                onClick={() => void signOut()}
              >
                {t("legal.update.signOut")}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
