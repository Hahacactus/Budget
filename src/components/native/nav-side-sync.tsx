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
    let handle: PluginListenerHandle | undefined;
    VerticalBar.get()
      .then(({ edge }) => {
        if (!cancelled) applyNavSide(navSideFor(edge));
      })
      .catch(() => {
        /* plugin assente (build vecchia): si resta a sinistra */
      });
    VerticalBar.addListener("change", ({ edge }) => {
      applyNavSide(navSideFor(edge));
    })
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
