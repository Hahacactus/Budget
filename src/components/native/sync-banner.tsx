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
    <div
      role="status"
      className="mb-4 flex items-center gap-2 rounded-xl border border-warn/30 bg-warn-soft px-3 py-2 text-xs text-warn-foreground"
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
