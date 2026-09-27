"use client";

import { useEffect } from "react";
import { revealInScrollers } from "@/lib/utils";

/**
 * La tastiera. Sul WebView di iOS `innerHeight` e `100dvh` non cambiano quando
 * sale: lo dice solo `visualViewport`. Qui posizione e altezza della parte
 * visibile finiscono in `--vv-top` / `--vv-h`, con cui le finestre
 * (`ui/dialog.tsx`) stanno sopra la tastiera invece che sotto; poi il campo
 * attivo si porta in vista dentro la finestra, che nel frattempo si è
 * accorciata. Vale anche sul web. Nel root layout, accanto a `NavSideSync`.
 */
export function KeyboardSync() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement.style;
    let frame = 0;
    // Al fotogramma dopo: prima la finestra deve aver preso le misure nuove.
    const revealField = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = document.activeElement;
        if (el instanceof HTMLElement && el.matches("input, textarea"))
          revealInScrollers(el, "auto");
      });
    };
    const place = () => {
      root.setProperty("--vv-top", `${vv.offsetTop}px`);
      root.setProperty("--vv-h", `${vv.height}px`);
    };
    const resize = () => {
      place();
      revealField();
    };
    place();
    vv.addEventListener("resize", resize);
    vv.addEventListener("scroll", place);
    document.addEventListener("focusin", revealField);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", resize);
      vv.removeEventListener("scroll", place);
      document.removeEventListener("focusin", revealField);
    };
  }, []);
  return null;
}
