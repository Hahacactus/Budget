import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import type { LangParams } from "@/lib/i18n/public-locale";
import { TermsBody } from "@/components/legal/terms-body";
import {
  LEGAL_UPDATED,
  LEGAL_INTRO,
  LEGAL_TITLES,
} from "@/components/legal/legal-meta";

export function generateMetadata({ params }: LangParams): Metadata {
  const en = params.lang === "en";
  return {
    alternates: { canonical: "/termini" },
    title: en ? "Terms & Conditions — BudgetBase" : "Termini e Condizioni — BudgetBase",
    description: en
      ? "Terms and conditions of use for BudgetBase, a free app for personal budget management."
      : "Termini e condizioni d'uso del servizio BudgetBase, app gratuita per la gestione del budget personale.",
  };
}

export default function TerminiPage({ params }: LangParams) {
  const locale = params.lang;
  return (
    <LegalShell
      locale={locale}
      title={LEGAL_TITLES.termini[locale]}
      updated={LEGAL_UPDATED[locale]}
      intro={LEGAL_INTRO.termini[locale]}
    >
      <TermsBody locale={locale} />
    </LegalShell>
  );
}
