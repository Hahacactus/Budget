"use client";

import * as React from "react";
import { getSyncRepository, type SyncStatus } from "./storage";

/**
 * Stato del sync local-first (build nativa). Sul web — dove il repo parla
 * direttamente con Supabase — ritorna null e l'UI non mostra nulla.
 */
export function useSyncStatus(): SyncStatus | null {
  const [status, setStatus] = React.useState<SyncStatus | null>(null);

  React.useEffect(() => {
    const sync = getSyncRepository();
    if (!sync) return;
    return sync.subscribe(setStatus);
  }, []);

  return status;
}

/** Trigger manuale ("Sincronizza ora"). No-op sul web. */
export async function syncNow(): Promise<void> {
  const sync = getSyncRepository();
  if (sync) await sync.syncNow();
}
