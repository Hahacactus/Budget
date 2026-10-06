"use client";

// =============================================================================
// legal-page.tsx — un documento legale come PAGINA, dentro l'app.
// =============================================================================
// Prima i tre documenti si aprivano in un riquadro a schermo intero sopra le
// Impostazioni. Bocciato: «voglio che… si apra una nuova pagina con le
// policy». Il contenuto è lo stesso — gli stessi corpi delle pagine web
// pubbliche — cambia solo che ora ha un indirizzo suo, il tasto indietro di
// sistema funziona, e lo scorrimento è quello normale della pagina invece di
// uno scorrimento dentro un overlay.

import * as React from "react";
import { BackToSettings } from "@/components/settings/section-page";
import { PrivacyBody } from "./privacy-body";
import { TermsBody } from "./terms-body";
import { CookieBody } from "./cookie-body";
import {
  LEGAL_TITLES,
  LEGAL_UPDATED,
  TERMS_VERSION,
  LEGAL_INTRO,
  type LegalDoc,
} from "./legal-meta";
import { useLocale } from "@/lib/i18n/locale-context";

export function LegalPage({ doc }: { doc: LegalDoc }) {
  const { locale } = useLocale();
  const lang = locale === "en" ? "en" : "it";
  const Body =
    doc === "privacy" ? PrivacyBody : doc === "termini" ? TermsBody : CookieBody;

  return (
    <div className="max-w-2xl">
      <BackToSettings href="/settings/legale" />
      <h1 className="text-2xl font-semibold tracking-tight">
        {LEGAL_TITLES[doc][lang]}
      </h1>
      <p className="mt-2 text-xs text-muted-foreground">
        {lang === "en" ? "Last updated:" : "Ultimo aggiornamento:"}{" "}
        {LEGAL_UPDATED[lang]}
        {doc === "termini"
          ? ` · ${lang === "en" ? "Version" : "Versione"} ${TERMS_VERSION}`
          : null}
      </p>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">
        {LEGAL_INTRO[doc][lang]}
      </p>
      <div className="legal-prose">
        <Body locale={lang} />
      </div>
    </div>
  );
}
