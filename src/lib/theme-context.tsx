"use client";

import * as React from "react";

// =============================================================================
// THEME CONTEXT — light / dark / system
// =============================================================================
// Preferenze stile Apple:
//  - "light"  → forza chiaro
//  - "dark"   → forza scuro
//  - "system" → segue prefers-color-scheme del sistema operativo
//
// La modalità effettiva (resolved) viene calcolata in client e applicata come
// classe `dark` su <html>, così Tailwind (`darkMode: ["class"]`) commuta tutte
// le CSS variables. Persistenza in localStorage con la chiave `fv-theme`.
//
// Il provider applica il tema PRIMA della prima paint quando possibile (script
// inline in <head>), ma qui gestiamo solo lo stato React: lo script si trova
// in app/layout.tsx come stringa inline.
// =============================================================================

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "fv-theme";

function detectSystem(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
}

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  /** Ciclo veloce light ↔ dark (ignorando system). Comodo per il toggle in
   *  topbar: un click cambia subito tema e fissa la scelta. */
  toggle: () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Inizializzazione SSR-safe: parto da "system" e leggo la pref nel useEffect
  const [mode, setModeState] = React.useState<ThemeMode>("system");
  const [resolved, setResolved] = React.useState<ResolvedTheme>("light");

  // Hydration: leggi la pref salvata + media query
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    let initial: ThemeMode = "system";
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === "light" || raw === "dark" || raw === "system") {
        initial = raw;
      }
    } catch {
      // localStorage può fallire in incognito — niente di grave
    }
    setModeState(initial);
    const sys = detectSystem();
    const r: ResolvedTheme = initial === "system" ? sys : initial;
    setResolved(r);
    applyTheme(r);
  }, []);

  // Listen cambi di prefers-color-scheme se mode === "system"
  React.useEffect(() => {
    if (mode !== "system") return;
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      const r = mq.matches ? "dark" : "light";
      setResolved(r);
      applyTheme(r);
    };
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, [mode]);

  const setMode = React.useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
    const r: ResolvedTheme = next === "system" ? detectSystem() : next;
    setResolved(r);
    applyTheme(r);
  }, []);

  const toggle = React.useCallback(() => {
    setMode(resolved === "dark" ? "light" : "dark");
  }, [resolved, setMode]);

  const value: ThemeContextValue = { mode, resolved, setMode, toggle };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx)
    throw new Error("useTheme deve essere usato dentro <ThemeProvider>");
  return ctx;
}

/** Script inline da iniettare in <head>: applica il tema PRIMA della prima
 *  paint, evitando il flash light → dark. Usato in app/layout.tsx via
 *  dangerouslySetInnerHTML. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('fv-theme');var sys=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var r=(t==='dark'||t==='light')?t:sys;document.documentElement.classList.toggle('dark',r==='dark');document.documentElement.style.colorScheme=r;}catch(e){}})();`;
