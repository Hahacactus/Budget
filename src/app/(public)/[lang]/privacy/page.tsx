import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import type { LangParams } from "@/lib/i18n/public-locale";
import { PrivacyBody } from "@/components/legal/privacy-body";
import { LEGAL_UPDATED, LEGAL_INTRO } from "@/components/legal/legal-meta";

export function generateMetadata({ params }: LangParams): Metadata {
  const en = params.lang === "en";
  return {
    alternates: { canonical: "/privacy" },
    title: "Privacy Policy — BudgetBase",
    description: en
      ? "How BudgetBase processes the personal data of its users, under the GDPR (Reg. EU 2016/679)."
      : "Informativa sul trattamento dei dati personali degli utenti di BudgetBase, ai sensi del GDPR (Reg. UE 2016/679).",
  };
}

export default function PrivacyPage({ params }: LangParams) {
  const locale = params.lang;
  return (
    <LegalShell
      locale={locale}
      title="Privacy Policy"
      updated={LEGAL_UPDATED[locale]}
      intro={LEGAL_INTRO.privacy[locale]}
    >
      <PrivacyBody locale={locale} />
    </LegalShell>
  );
}
