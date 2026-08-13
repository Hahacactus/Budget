"use client";

// =============================================================================
// page-tip.tsx — suggerimento "prima visita" per una pagina.
// =============================================================================
// Mostrato una sola volta per pagina (flag per-utente). Soppresso mentre il tour
// guidato è attivo (per non sovrapporre gli overlay).
// =============================================================================

import * as React from "react";
import { Info, X } from "lucide-react";
import { getSeenTips, markTipSeen } from "@/lib/onboarding/flags";
import { useTour } from "./tour-provider";
import { useT } from "@/lib/i18n/locale-context";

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
    let cancelled = false;
    void (async () => {
      const seen = await getSeenTips();
      if (!cancelled && !seen.includes(pageKey)) setShow(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [pageKey]);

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
