"use client";

import { useEffect } from "react";
import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { isIos } from "@/lib/native";
import {
  applyNavSide,
  navSideFor,
  type VerticalBarEdge,
} from "@/lib/nav-side";

interface VerticalBarPlugin {
  get(): Promise<{ edge: VerticalBarEdge }>;
  addListener(
    event: "change",
    listener: (data: { edge: VerticalBarEdge }) => void
  ): Promise<PluginListenerHandle>;
}

/** Solo iOS: altrove il proxy lancia «not implemented», e qui si chiama
 *  soltanto dietro `isIos()`. */
const VerticalBar = registerPlugin<VerticalBarPlugin>("VerticalBar");

/**
 * Tiene `data-nav` allineato alla barra verticale del sistema: al montaggio e
 * a ogni cambio (aprire o chiudere il Duo, ruotarlo, Split View). Nel root
 * layout, montato una volta per tutta la vita dell'app. Vedi `nav-side.ts`.
 */
export function NavSideSync() {
  useEffect(() => {
    if (!isIos()) return;
    let cancelled = false;
    let heard = false;
    let handle: PluginListenerHandle | undefined;
    // Prima l'ascolto, poi la domanda: all'avvio il Duo passa dalle barre
    // orizzontali a quella verticale, e un cambio caduto fra la risposta e
    // l'inizio dell'ascolto andava perso. Una risposta più vecchia
    // dell'ultimo avviso non vale.
    VerticalBar.addListener("change", ({ edge }) => {
      heard = true;
      applyNavSide(navSideFor(edge));
    })
      .then((h) => {
        if (cancelled) {
          void h.remove();
          return;
        }
        handle = h;
        return VerticalBar.get().then(({ edge }) => {
          if (!cancelled && !heard) applyNavSide(navSideFor(edge));
        });
      })
      .catch(() => {
        /* plugin assente (build vecchia): si resta a sinistra */
      });
    return () => {
      cancelled = true;
      void handle?.remove();
    };
  }, []);
  return null;
}
