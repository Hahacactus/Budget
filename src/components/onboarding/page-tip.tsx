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
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-primary/20 bg-accent/60 px-4 py-3">
      <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{t(titleKey)}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{t(bodyKey)}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("common.close")}
        className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
