"use client";

// =============================================================================
// section-page.tsx — la schermata di UNA sezione delle Impostazioni.
// =============================================================================
// Ogni sezione è una PAGINA VERA, con un indirizzo suo e la freccia indietro.
//
// ⚠️ La prima versione (13 agosto) teneva tutto su `/settings` cambiando solo
// una query, e su schermo grande mostrava elenco e contenuto affiancati.
// Bocciata dal committente: «voglio che quando clicchi si apra una nuova
// pagina… non che rimanga tutto lì», e vale sia su telefono sia su tablet.
// Sul telefono e sul tablet l'elenco porta via, sempre. Sul computer con lo
// schermo grande la sezione si apre accanto all'elenco (4 dicembre, richiesta
// dell'utente): vedi `settings/layout.tsx`.

import * as React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { SETTINGS_SECTIONS } from "./sections";
import { useT } from "@/lib/i18n/locale-context";

export function SettingsSectionPage({ id }: { id: string }) {
  const t = useT();
  const sezione = SETTINGS_SECTIONS.find((s) => s.id === id);
  if (!sezione?.Body) return null;
  const Body = sezione.Body;

  return (
    <div>
      <BackToSettings />
      <PageHeader title={t(sezione.titleKey)} description={t(sezione.descKey)} />
      <div className="grid gap-4 max-w-2xl">
        <Body />
      </div>
    </div>
  );
}

/** La freccia indietro. Un `<Link>` e non `history.back()`: chi arriva qui da
 *  un link diretto (una notifica, un risultato di ricerca) con `back()`
 *  uscirebbe dall'app invece di salire di un livello. */
export function BackToSettings({ href = "/settings" }: { href?: string }) {
  const t = useT();
  return (
    <Link
      href={href}
      // Con l'elenco affiancato (computer, schermo grande) tornare
      // all'elenco non serve: è già lì a sinistra.
      className={`${href === "/settings" ? "settings-split-hide " : ""}mb-2 -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground`}
    >
      <ChevronLeft className="h-4 w-4" />
      {t("settings.title")}
    </Link>
  );
}
