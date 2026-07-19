"use client";

import * as React from "react";
import { App } from "@capacitor/app";
import { isNative } from "@/lib/native";
import { getQuotes } from "@/lib/market/client";
import type { Quote } from "@/lib/market/types";

// Ogni quanto si aggiornano i prezzi mentre la pagina è aperta e in primo piano.
// 5 min è ampiamente dentro i limiti del free tier (Twelve Data 8/min, 800/g) e
// i dati di mercato gratuiti sono comunque ritardati: refresh più fitti non
// darebbero numeri più freschi. La pagina Investimenti mostra "Aggiornato: …".
const REFRESH_MS = 5 * 60 * 1000;

/**
 * Tiene i prezzi live aggiornati e VISIBILMENTE freschi. Rifà il fetch:
 *  - al mount e quando cambia la lista simboli;
 *  - quando l'app torna in primo piano (resume NATIVO) o la tab torna visibile
 *    (web) — così riaprendo l'app dopo averla lasciata in background i prezzi
 *    NON restano fermi finché non ricarichi;
 *  - ogni 5 min mentre la pagina è visibile.
 * Ritorna il timestamp dell'ultimo aggiornamento riuscito, lo stato di refresh
 * e una funzione per forzarlo (bottone "aggiorna").
 */
export function useLiveQuotes(
  symbolsKey: string,
  enabled: boolean,
  apply: (quotes: Quote[]) => void
): { lastUpdated: Date | null; refreshing: boolean; refresh: () => void } {
  const [lastUpdated, setLastUpdated] = React.useState<Date | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  // apply cambia a ogni render (closure dello store): via ref per non ricreare
  // `run` (e quindi non ri-registrare listener/intervallo di continuo).
  const applyRef = React.useRef(apply);
  applyRef.current = apply;
  const inFlight = React.useRef(false);

  const run = React.useCallback(() => {
    if (!symbolsKey || !enabled || inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    getQuotes(symbolsKey.split(","))
      .then((quotes) => {
        if (quotes.length) {
          applyRef.current(quotes);
          setLastUpdated(new Date());
        }
      })
      .catch(() => {})
      .finally(() => {
        inFlight.current = false;
        setRefreshing(false);
      });
  }, [symbolsKey, enabled]);

  React.useEffect(() => {
    run();
  }, [run]);

  React.useEffect(() => {
    if (!enabled || !symbolsKey) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") run();
    }, REFRESH_MS);
    let removeNative: (() => void) | undefined;
    if (isNative()) {
      const handle = App.addListener("appStateChange", ({ isActive }) => {
        if (isActive) run();
      });
      removeNative = () => {
        void handle.then((h) => h.remove());
      };
    }
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
      removeNative?.();
    };
  }, [enabled, symbolsKey, run]);

  return { lastUpdated, refreshing, refresh: run };
}
