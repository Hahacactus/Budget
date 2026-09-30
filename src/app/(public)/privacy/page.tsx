import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import { getPublicLocale } from "@/lib/i18n/server-locale";
import { PrivacyBody } from "@/components/legal/privacy-body";
import { LEGAL_UPDATED, LEGAL_INTRO } from "@/components/legal/legal-meta";

export function generateMetadata(): Metadata {
  const en = getPublicLocale() === "en";
  return {
    alternates: { canonical: "/privacy" },
    title: "Privacy Policy — BudgetBase",
    description: en
      ? "How BudgetBase processes the personal data of its users, under the GDPR (Reg. EU 2016/679)."
      : "Informativa sul trattamento dei dati personali degli utenti di BudgetBase, ai sensi del GDPR (Reg. UE 2016/679).",
  };
}

export default function PrivacyPage() {
  const locale = getPublicLocale() === "en" ? "en" : "it";
  return (
    <LegalShell
      title="Privacy Policy"
      updated={LEGAL_UPDATED[locale]}
      intro={LEGAL_INTRO.privacy[locale]}
    >
      <PrivacyBody locale={locale} />
    </LegalShell>
  );
}
