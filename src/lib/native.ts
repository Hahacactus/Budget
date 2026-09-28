// =============================================================================
// native.ts — helper per la build nativa (Capacitor iOS/Android)
// =============================================================================
// L'app ha DUE build target dallo stesso codebase:
//  - web   : Next.js su Vercel (SSR + middleware + API routes) — invariata
//  - native: `npm run build:native` → output "export" statico impacchettato
//            nella shell Capacitor. Niente middleware, niente API routes:
//            l'auth è client-side (supabase-js) e le API server necessarie
//            (/api/market/*, /api/account/delete) vengono chiamate sul
//            deployment web remoto via URL assoluto (vedi apiUrl()).
// =============================================================================

import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

/** true quando il codice gira dentro la shell nativa Capacitor (iOS/Android). */
export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** true nell'app per computer (Windows e Mac, Tauri): vedi `desktop.ts`. Lì anche
 *  `isNative()` è vero; questo serve a spegnere ciò che un computer non ha
 *  (widget, Siri, notifiche programmate, Face ID, password salvate). */
export function isDesktop(): boolean {
  try {
    return Capacitor.getPlatform() === "desktop";
  } catch {
    return false;
  }
}

/** true solo nell'app iPhone/iPad (Apple Intelligence, per esempio). */
export function isIos(): boolean {
  return isNative() && Capacitor.getPlatform() === "ios";
}

/**
 * true SOLO nel bundle prodotto da `npm run build:native`. A differenza di
 * isNative() (runtime), è una costante DI BUILD: identica tra il pre-render
 * (Node) e il primo render sul dispositivo. Va usata per lo STATO INIZIALE dei
 * gate top-level (AuthGate, WelcomeGate): usare isNative() lì causava un
 * hydration mismatch (React #418/#423 all'avvio nativo — l'HTML statico
 * mostrava i children, il device lo splash).
 */
export const IS_NATIVE_BUILD =
  process.env.NEXT_PUBLIC_BUILD_TARGET === "native";

/**
 * Base URL del deployment web per le API server-only chiamate dal nativo.
 * La chiave Twelve Data e la service_role vivono SOLO su Vercel: l'app
 * nativa non contiene segreti (solo la anon key Supabase, pubblica by design).
 */
export const REMOTE_BASE =
  process.env.NEXT_PUBLIC_REMOTE_BASE ?? "https://budget-sooty-theta.vercel.app";

/** Prefissa i path /api/* con la base remota quando siamo nel nativo. */
export function apiUrl(path: string): string {
  return isNative() ? `${REMOTE_BASE}${path}` : path;
}

// =============================================================================
// Marker "ho fatto login" — persistito in modo DUREVOLE (Capacitor Preferences
// → UserDefaults iOS), separato dal token di sessione supabase-js.
//
// Perché serve: all'avvio OFFLINE con access token scaduto, supabase-js non
// può fare il refresh (serve rete) e getSession() può risultare vuota. Senza
// marker l'app butterebbe l'utente sul login pur avendo i suoi dati locali.
// Col marker: sessione presente → entra; sessione assente MA marker presente
// → entra comunque (i dati sono locali; il sync ripartirà quando il token si
// rinnova online). Il marker si cancella SOLO a signout esplicito.
// =============================================================================

const AUTH_MARKER_KEY = "fv.native.authed";

export async function setLoginMarker(): Promise<void> {
  try {
    await Preferences.set({ key: AUTH_MARKER_KEY, value: "1" });
  } catch {
    /* best-effort */
  }
}

export async function hasLoginMarker(): Promise<boolean> {
  try {
    const { value } = await Preferences.get({ key: AUTH_MARKER_KEY });
    return value === "1";
  } catch {
    return false;
  }
}

export async function clearLoginMarker(): Promise<void> {
  try {
    await Preferences.remove({ key: AUTH_MARKER_KEY });
  } catch {
    /* best-effort */
  }
}
