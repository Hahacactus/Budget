// =============================================================================
// onboarding/flags.ts — flag di stato dell'onboarding (welcome, tutorial, tip)
// =============================================================================
// Pattern di app-lock.ts/native.ts: NATIVO → Capacitor Preferences (durevole),
// WEB → localStorage. Tutte le funzioni sono async e no-op-safe (mai lanciano).
// Le chiavi per-utente si ricavano dall'uid della sessione supabase.
// =============================================================================

import { Preferences } from "@capacitor/preferences";
import { isNative } from "@/lib/native";
import { createClient } from "@/lib/supabase/client";

async function readRaw(key: string): Promise<string | null> {
  try {
    if (isNative()) {
      const { value } = await Preferences.get({ key });
      return value ?? null;
    }
    return typeof window !== "undefined"
      ? window.localStorage.getItem(key)
      : null;
  } catch {
    return null;
  }
}

async function writeRaw(key: string, value: string): Promise<void> {
  try {
    if (isNative()) await Preferences.set({ key, value });
    else if (typeof window !== "undefined")
      window.localStorage.setItem(key, value);
  } catch {
    /* best-effort */
  }
}

async function removeRaw(key: string): Promise<void> {
  try {
    if (isNative()) await Preferences.remove({ key });
    else if (typeof window !== "undefined")
      window.localStorage.removeItem(key);
  } catch {
    /* best-effort */
  }
}

/** uid dell'utente corrente, o null se non c'è sessione. */
async function currentUid(): Promise<string | null> {
  try {
    const {
      data: { session },
    } = await createClient().auth.getSession();
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

// --- Welcome (device-level: pre-auth, niente uid) ----------------------------
const WELCOME_SEEN_KEY = "fv.welcome.seen";
const WELCOME_CONSENT_KEY = "fv.welcome.consent";

export async function getWelcomeSeen(): Promise<boolean> {
  return (await readRaw(WELCOME_SEEN_KEY)) === "1";
}
export async function setWelcomeSeen(): Promise<void> {
  await writeRaw(WELCOME_SEEN_KEY, "1");
}
export interface ConsentVersions {
  terms: string;
  cookie: string;
}
export async function recordConsent(v: ConsentVersions): Promise<void> {
  await writeRaw(
    WELCOME_CONSENT_KEY,
    JSON.stringify({ acceptedAt: new Date().toISOString(), ...v })
  );
}

// --- Tutorial (per-utente) ---------------------------------------------------
export interface TutorialState {
  completed: boolean;
  step: string | null;
}
export async function getTutorialState(): Promise<TutorialState> {
  const uid = await currentUid();
  if (!uid) return { completed: false, step: null };
  const completed = (await readRaw(`fv.tutorial.completed.${uid}`)) === "1";
  const step = await readRaw(`fv.tutorial.step.${uid}`);
  return { completed, step: step || null };
}
export async function setTutorialStep(id: string | null): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  if (id) await writeRaw(`fv.tutorial.step.${uid}`, id);
  else await removeRaw(`fv.tutorial.step.${uid}`);
}
export async function setTutorialCompleted(): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await writeRaw(`fv.tutorial.completed.${uid}`, "1");
  await removeRaw(`fv.tutorial.step.${uid}`);
}
export async function resetTutorial(): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await removeRaw(`fv.tutorial.completed.${uid}`);
  await removeRaw(`fv.tutorial.step.${uid}`);
}

// --- Tour Investimenti (per-utente) ------------------------------------------
// Separato dal tour principale: parte alla PRIMA visita di /investments e si
// azzera insieme al "Rivedi il tutorial" delle Impostazioni.
export async function getInvTourSeen(): Promise<boolean> {
  const uid = await currentUid();
  if (!uid) return true; // senza sessione non mostrare nulla
  return (await readRaw(`fv.invtour.done.${uid}`)) === "1";
}
export async function setInvTourSeen(): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await writeRaw(`fv.invtour.done.${uid}`, "1");
}
export async function resetInvTour(): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await removeRaw(`fv.invtour.done.${uid}`);
}

// --- Insiemi di stringhe per-utente ------------------------------------------
// Stesso pattern per "tip di pagina visti" e "voci di nav visitate": un array
// JSON di stringhe sotto chiave `<prefisso>.<uid>`.
function userStringSet(keyPrefix: string) {
  const keyFor = async (): Promise<string | null> => {
    const uid = await currentUid();
    return uid ? `${keyPrefix}.${uid}` : null;
  };
  const get = async (): Promise<string[]> => {
    const key = await keyFor();
    if (!key) return [];
    const raw = await readRaw(key);
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  };
  const add = async (value: string): Promise<void> => {
    const key = await keyFor();
    if (!key) return;
    const seen = await get();
    if (seen.includes(value)) return;
    await writeRaw(key, JSON.stringify([...seen, value]));
  };
  const reset = async (): Promise<void> => {
    const key = await keyFor();
    if (!key) return;
    await removeRaw(key);
  };
  return { get, add, reset };
}

/** Tip per-pagina già mostrati (per-utente). */
const pageTips = userStringSet("fv.pagetips");
export const getSeenTips = pageTips.get;
export const markTipSeen = pageTips.add;
export const resetTips = pageTips.reset;

/** Voci di nav già visitate — pallino "mai visitato" (per-utente). */
const visitedNav = userStringSet("fv.navseen");
export const getVisitedNav = visitedNav.get;
export const markNavVisited = visitedNav.add;
export const resetNavVisited = visitedNav.reset;
