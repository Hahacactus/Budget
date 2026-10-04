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
//   nati prima, o Termini cambiati in modo sostanziale) se li vede riproporre.
// L'informativa privacy NON si accetta: si dichiara di averla letta.
// =============================================================================

import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { LegalModal } from "./legal-modal";
import { TERMS_VERSION, type LegalDoc } from "./legal-meta";
import { useLocale, useT } from "@/lib/i18n/locale-context";
import { createClient } from "@/lib/supabase/client";
import { isLocalOnly } from "@/lib/storage/mode";
import { useSignOut } from "@/components/layout/nav-common";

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

/** Chi ha un account accetta la versione corrente dei Termini, una volta.
 *  Mai prima della prima schermata e mai senza rete: un controllo mancato si
 *  rifà al prossimo avvio, non blocca l'app. */
export function TermsGate() {
  const t = useT();
  const { signingOut, signOut } = useSignOut();
  const [needed, setNeeded] = React.useState(false);
  const [terms, setTerms] = React.useState(false);
  const [clauses, setClauses] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    if (isLocalOnly()) return;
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

  if (!needed) return null;

  const accept = async () => {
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

  return (
    <div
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
          {t("legal.update.title")}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("legal.update.body")}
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
          <Button
            variant="ghost"
            disabled={signingOut}
            onClick={() => void signOut()}
          >
            {t("legal.update.signOut")}
          </Button>
        </div>
      </div>
    </div>
  );
}
