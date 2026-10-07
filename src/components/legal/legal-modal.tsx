"use client";

// =============================================================================
// legal-modal.tsx — viewer legale IN-APP (privacy / cookie / termini).
// =============================================================================
// Overlay a schermo intero che apre i documenti DENTRO l'app (come nelle app
// comuni), invece di rimandare a un URL esterno. Ha una barra per passare tra i
// tre documenti. Usa i corpi condivisi (gli stessi delle pagine web pubbliche).
// Non dipende dal LocaleProvider: riceve la lingua come prop (così funziona anche
// sul /login, dove il provider non è montato).
// =============================================================================

import * as React from "react";
import { ArrowLeft } from "lucide-react";
import { createPortal } from "react-dom";
import { PrivacyBody } from "./privacy-body";
import { TermsBody } from "./terms-body";
import { CookieBody } from "./cookie-body";
import {
  LEGAL_TITLES,
  LEGAL_TAB_LABELS,
  LEGAL_UPDATED,
  TERMS_VERSION,
  LEGAL_INTRO,
  type LegalDoc,
  type LegalLocale,
} from "./legal-meta";

const ORDER: LegalDoc[] = ["privacy", "cookie", "termini"];

export function LegalModal({
  doc,
  locale: initialLocale,
  onClose,
}: {
  doc: LegalDoc | null;
  locale: LegalLocale;
  onClose: () => void;
}) {
  const [current, setCurrent] = React.useState<LegalDoc>(doc ?? "privacy");
  // La lingua del documento si cambia qui: alla prima apertura, prima di
  // qualunque impostazione, i Termini si devono poter leggere in inglese.
  const [locale, setLocale] = React.useState<LegalLocale>(initialLocale);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);
  React.useEffect(() => {
    if (doc) setCurrent(doc);
  }, [doc]);
  React.useEffect(() => setLocale(initialLocale), [initialLocale]);
  React.useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, onClose]);

  // Scroll-lock: senza, la pagina sotto (es. Impostazioni) continuava a
  // scorrere dietro l'overlay (scroll-chaining, evidente su touch).
  React.useEffect(() => {
    if (!doc) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [doc]);

  if (!doc || !mounted) return null;

  const Body =
    current === "privacy"
      ? PrivacyBody
      : current === "termini"
        ? TermsBody
        : CookieBody;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col bg-background">
      {/* pt safe-area: l'overlay è fixed inset-0, quindi senza compensazione
          l'intestazione finisce SOTTO la status bar/notch — il titolo appariva
          tagliato e il tasto per uscire era irraggiungibile. */}
      <div className="flex items-center gap-1 border-b border-border/60 pl-[calc(0.75rem+env(safe-area-inset-left))] pr-[calc(0.75rem+env(safe-area-inset-right))] py-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onClose}
          aria-label={locale === "en" ? "Back" : "Indietro"}
          className="-ml-1 flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-muted-foreground hover:bg-secondary"
        >
          <ArrowLeft className="h-5 w-5" />
          {locale === "en" ? "Back" : "Indietro"}
        </button>
        <h2 className="min-w-0 flex-1 truncate text-right text-base font-semibold">
          {LEGAL_TITLES[current][locale]}
        </h2>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-border/60 pl-[calc(0.75rem+env(safe-area-inset-left))] pr-[calc(0.75rem+env(safe-area-inset-right))] py-2">
        {ORDER.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setCurrent(d)}
            className={
              "shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors " +
              (current === d
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-secondary/60")
            }
          >
            {LEGAL_TAB_LABELS[d][locale]}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setLocale(locale === "en" ? "it" : "en")}
          aria-label={locale === "en" ? "Leggi in italiano" : "Read in English"}
          className="ml-auto shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-secondary/60"
        >
          {locale === "en" ? "Italiano" : "English"}
        </button>
      </div>

      <div
        className="flex-1 overflow-y-auto overscroll-contain pl-[calc(1.25rem+env(safe-area-inset-left))] pr-[calc(1.25rem+env(safe-area-inset-right))] py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <div className="mx-auto max-w-2xl">
          <p className="text-xs text-muted-foreground">
            {locale === "en" ? "Last updated:" : "Ultimo aggiornamento:"}{" "}
            {LEGAL_UPDATED[locale]}
            {current === "termini"
              ? ` · ${locale === "en" ? "Version" : "Versione"} ${TERMS_VERSION}`
              : null}
          </p>
          <p className="mb-6 mt-2 text-sm text-muted-foreground">
            {LEGAL_INTRO[current][locale]}
          </p>
          <div className="legal-prose">
            <Body locale={locale} />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
