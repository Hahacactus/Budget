import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import { getPublicLocale } from "@/lib/i18n/server-locale";
import { TermsBody } from "@/components/legal/terms-body";
import {
  LEGAL_UPDATED,
  LEGAL_INTRO,
  LEGAL_TITLES,
} from "@/components/legal/legal-meta";

export function generateMetadata(): Metadata {
  const en = getPublicLocale() === "en";
  return {
    alternates: { canonical: "/termini" },
    title: en ? "Terms & Conditions — BudgetBase" : "Termini e Condizioni — BudgetBase",
    description: en
      ? "Terms and conditions of use for BudgetBase, a free app for personal budget management."
      : "Termini e condizioni d'uso del servizio BudgetBase, app gratuita per la gestione del budget personale.",
  };
}

export default function TerminiPage() {
  const locale = getPublicLocale() === "en" ? "en" : "it";
  return (
    <LegalShell
      title={LEGAL_TITLES.termini[locale]}
      updated={LEGAL_UPDATED[locale]}
      intro={LEGAL_INTRO.termini[locale]}
    >
      <TermsBody locale={locale} />
    </LegalShell>
  );
}
