"use client";

import { useEffect } from "react";
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { isIos } from "@/lib/native";
import { applyFold, type FoldState } from "@/lib/fold";

interface FoldPlugin {
  get(): Promise<FoldState>;
  addListener(
    event: "change",
    listener: (data: FoldState) => void
  ): Promise<PluginListenerHandle>;
}

/** Solo iOS: altrove il proxy lancia «not implemented», e qui si chiama
 *  soltanto dietro `isIos()`. */
const Fold = registerPlugin<FoldPlugin>("Fold");

/**
 * Tiene `data-fold` allineato alla cerniera dell'iPhone Duo: al montaggio e a
 * ogni movimento. Nel root layout, accanto a `NavSideSync`. Vedi `fold.ts`.
 */
export function FoldSync() {
  useEffect(() => {
    if (!isIos()) return;
    let cancelled = false;
    let handle: PluginListenerHandle | undefined;
    Fold.get()
      .then((state) => {
        if (!cancelled) applyFold(state);
      })
      .catch(() => {
        /* plugin assente (build vecchia): le finestre restano al centro */
      });
    Fold.addListener("change", applyFold)
      .then((h) => {
        if (cancelled) void h.remove();
        else handle = h;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      void handle?.remove();
    };
  }, []);
  return null;
}
