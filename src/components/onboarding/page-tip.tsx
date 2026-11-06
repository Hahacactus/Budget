"use client";

// =============================================================================
// page-tip.tsx — suggerimento delle prime visite a una pagina.
// =============================================================================
// Mostrato ai primi `MAX_VISITE` ingressi, poi sparisce da solo: chi non preme la
// ✕ non se lo porta dietro per sempre (flag per-utente). Soppresso mentre il tour
// guidato è attivo (per non sovrapporre gli overlay): lì l'ingresso non conta.
// =============================================================================

import * as React from "react";
import { Info, X } from "lucide-react";
import { countTipVisit, getSeenTips, markTipSeen } from "@/lib/onboarding/flags";
import { useTour } from "./tour-provider";
import { useT } from "@/lib/i18n/locale-context";

const MAX_VISITE = 3;

export function PageTip({
  pageKey,
  titleKey,
  bodyKey,
}: {
  pageKey: string;
  titleKey: string;
  bodyKey: string;
}) {
  const t = useT();
  const { active } = useTour();
  const [show, setShow] = React.useState(false);

  React.useEffect(() => {
    if (active) return;
    let cancelled = false;
    void (async () => {
      const seen = await getSeenTips();
      if (seen.includes(pageKey)) return;
      const visita = await countTipVisit(pageKey);
      // Si segna già all'ultima visita: questa volta si vede ancora, la
      // prossima no.
      if (visita >= MAX_VISITE) await markTipSeen(pageKey);
      if (!cancelled) setShow(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [pageKey, active]);

  if (!show || active) return null;

  const dismiss = () => {
    setShow(false);
    void markTipSeen(pageKey);
  };

  return (
    // ⚠️ Sfondo OPACO e testo `accent-foreground`. Con `bg-accent/60` il riquadro
    // lasciava trasparire la pagina sotto e il testo usava il colore generico:
    // in tema scuro finiva chiaro su chiaro. Ora fondo e testo vengono dalla
    // stessa coppia di variabili, che è tarata per stare insieme.
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-primary/20 bg-accent px-4 py-3 text-accent-foreground">
      <Info className="h-4 w-4 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{t(titleKey)}</p>
        <p className="mt-0.5 text-sm opacity-80">{t(bodyKey)}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("common.close")}
        className="rounded-md p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
