import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getPublicLocale } from "@/lib/i18n/server-locale";

// Wrapper condiviso per le pagine legali (/privacy, /cookie, /termini).
// Fornisce titolo (Fraunces), data di aggiornamento e un contenitore
// `.legal-prose` (stili in globals.css) per il corpo del documento. Le pagine
// legali passano il contenuto (già nella lingua giusta); qui si localizzano
// solo le due etichette di chrome ("Torna alla home" / "Ultimo aggiornamento").
export function LegalShell({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated?: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  const en = getPublicLocale() === "en";
  return (
    <div className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 left-1/2 h-[360px] w-[680px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(63,174,122,0.12),transparent)] blur-2xl" />
        <div className="absolute inset-0 bg-grain opacity-50" />
      </div>

      <article className="mx-auto max-w-3xl px-5 py-16 md:py-20">
        <Link
          href="/scarica"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64708d] dark:text-[#94a0b5] transition-colors hover:text-[#161b2e] dark:hover:text-[#f1f4fb]"
        >
          <ArrowLeft className="h-4 w-4" /> {en ? "Back to home" : "Torna alla home"}
        </Link>

        <h1 className="mt-6 font-display text-[clamp(2rem,4.5vw,3rem)] font-semibold tracking-tight text-[#161b2e] dark:text-[#f1f4fb]">
          {title}
        </h1>
        {updated ? (
          <p className="mt-3 text-sm text-[#8a93a8] dark:text-[#828da2]">
            {en ? "Last updated:" : "Ultimo aggiornamento:"} {updated}
          </p>
        ) : null}

        {intro ? (
          <p className="mt-6 text-[15px] leading-relaxed text-[#4f5a76] dark:text-[#bcc4d6]">
            {intro}
          </p>
        ) : null}

        <div className="legal-prose mt-8">{children}</div>
      </article>
    </div>
  );
}
