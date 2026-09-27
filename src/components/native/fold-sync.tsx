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
    let heard = false;
    let handle: PluginListenerHandle | undefined;
    // Prima l'ascolto, poi la domanda, come in NavSideSync.
    Fold.addListener("change", (state) => {
      heard = true;
      applyFold(state);
    })
      .then((h) => {
        if (cancelled) {
          void h.remove();
          return;
        }
        handle = h;
        return Fold.get().then((state) => {
          if (!cancelled && !heard) applyFold(state);
        });
      })
      .catch(() => {
        /* plugin assente (build vecchia): le finestre restano al centro */
      });
    return () => {
      cancelled = true;
      void handle?.remove();
    };
  }, []);
  return null;
}
