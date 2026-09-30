import type { Metadata } from "next";
import { LegalShell } from "@/components/landing/legal-shell";
import { getPublicLocale } from "@/lib/i18n/server-locale";
import { CookieBody } from "@/components/legal/cookie-body";
import {
  LEGAL_UPDATED,
  LEGAL_INTRO,
  LEGAL_TITLES,
} from "@/components/legal/legal-meta";

export function generateMetadata(): Metadata {
  const en = getPublicLocale() === "en";
  return {
    alternates: { canonical: "/cookie" },
    title: "Cookie Policy — BudgetBase",
    description: en
      ? "How BudgetBase uses cookies and local storage."
      : "Informativa sull'uso dei cookie e dell'archiviazione locale da parte di BudgetBase.",
  };
}

export default function CookiePage() {
  const locale = getPublicLocale() === "en" ? "en" : "it";
  return (
    <LegalShell
      title={LEGAL_TITLES.cookie[locale]}
      updated={LEGAL_UPDATED[locale]}
      intro={LEGAL_INTRO.cookie[locale]}
    >
      <CookieBody locale={locale} />
    </LegalShell>
  );
}
