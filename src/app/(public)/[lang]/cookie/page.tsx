import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import type { LangParams } from "@/lib/i18n/public-locale";
import { CookieBody } from "@/components/legal/cookie-body";
import {
  LEGAL_UPDATED,
  LEGAL_INTRO,
  LEGAL_TITLES,
} from "@/components/legal/legal-meta";

export function generateMetadata({ params }: LangParams): Metadata {
  const en = params.lang === "en";
  return {
    alternates: { canonical: "/cookie" },
    title: "Cookie Policy — BudgetBase",
    description: en
      ? "How BudgetBase uses cookies and local storage."
      : "Informativa sull'uso dei cookie e dell'archiviazione locale da parte di BudgetBase.",
  };
}

export default function CookiePage({ params }: LangParams) {
  const locale = params.lang;
  return (
    <LegalShell
      locale={locale}
      title={LEGAL_TITLES.cookie[locale]}
      updated={LEGAL_UPDATED[locale]}
      intro={LEGAL_INTRO.cookie[locale]}
    >
      <CookieBody locale={locale} />
    </LegalShell>
  );
}
