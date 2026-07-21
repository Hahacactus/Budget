"use client";

import * as React from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { useSyncStatus } from "@/lib/use-sync-status";
import { useT } from "@/lib/i18n/locale-context";

/**
 * Striscia di stato del sync local-first (SOLO build nativa: sul web
 * useSyncStatus() è null e non si renderizza nulla).
 * Visibile quando: offline, oppure ci sono operazioni in coda.
 */
export function SyncBanner() {
  const status = useSyncStatus();
  const t = useT();

  if (!status) return null;
  const show = !status.online || status.pending > 0;
  if (!show) return null;

  return (
    // FLOTTANTE (fixed), NON nel flusso: prima era un blocco `mb-4` che, apparendo
    // e sparendo, spostava in basso i bottoni sotto → misclick (segnalato). Ora
    // è una pillola che galleggia in basso e non muove nulla della pagina.
    <div
      role="status"
      className="fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-warn/30 bg-warn-soft px-3 py-1.5 text-xs text-warn-foreground shadow-soft-lg pointer-events-none max-w-[calc(100vw-2rem)]"
      style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}
    >
      {status.online ? (
        <RefreshCw
          className={`h-3.5 w-3.5 shrink-0 ${status.syncing ? "animate-spin" : ""}`}
        />
      ) : (
        <CloudOff className="h-3.5 w-3.5 shrink-0" />
      )}
      <span className="min-w-0 truncate">
        {!status.online
          ? t("sync.offlineBadge")
          : status.syncing
            ? t("sync.syncing")
            : t("sync.pendingBadge", { n: status.pending })}
      </span>
    </div>
  );
}
