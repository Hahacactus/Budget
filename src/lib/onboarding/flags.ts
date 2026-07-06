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

// --- Tip per-pagina (per-utente) ---------------------------------------------
export async function getSeenTips(): Promise<string[]> {
  const uid = await currentUid();
  if (!uid) return [];
  const raw = await readRaw(`fv.pagetips.${uid}`);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export async function markTipSeen(pageKey: string): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  const seen = await getSeenTips();
  if (seen.includes(pageKey)) return;
  await writeRaw(`fv.pagetips.${uid}`, JSON.stringify([...seen, pageKey]));
}
export async function resetTips(): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await removeRaw(`fv.pagetips.${uid}`);
}

// --- Pagine visitate (pallino "mai visitato" nella nav) ----------------------
export async function getVisitedNav(): Promise<string[]> {
  const uid = await currentUid();
  if (!uid) return [];
  const raw = await readRaw(`fv.navseen.${uid}`);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export async function markNavVisited(href: string): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  const seen = await getVisitedNav();
  if (seen.includes(href)) return;
  await writeRaw(`fv.navseen.${uid}`, JSON.stringify([...seen, href]));
}
export async function resetNavVisited(): Promise<void> {
  const uid = await currentUid();
  if (!uid) return;
  await removeRaw(`fv.navseen.${uid}`);
}
