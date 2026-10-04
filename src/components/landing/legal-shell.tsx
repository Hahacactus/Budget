import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

// Wrapper condiviso per le pagine legali (/privacy, /cookie, /termini).
// Fornisce titolo, data di aggiornamento e un contenitore
// `.legal-prose` (stili in globals.css) per il corpo del documento. Le pagine
// legali passano il contenuto (già nella lingua giusta); qui si localizzano
// solo le due etichette di chrome ("Torna alla home" / "Ultimo aggiornamento").
export function LegalShell({
  locale,
  title,
  updated,
  intro,
  children,
}: {
  locale: Locale;
  title: string;
  updated?: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  const en = locale === "en";
  return (
    <div>
      <article className="mx-auto max-w-3xl px-5 py-16 md:py-20">
        <Link
          href={en ? "/en" : "/"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5d6679] dark:text-[#a3abba] transition-colors hover:text-[#1c2336] dark:hover:text-[#eef1f6]"
        >
          <ArrowLeft className="h-4 w-4" /> {en ? "Back to home" : "Torna alla home"}
        </Link>

        <h1 className="mt-6 text-balance text-[clamp(2rem,4.5vw,2.75rem)] font-bold leading-[1.1] tracking-[-0.03em] text-[#1c2336] dark:text-[#eef1f6]">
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
