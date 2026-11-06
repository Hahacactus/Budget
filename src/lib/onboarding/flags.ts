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
import { isLocalOnly } from "@/lib/storage/mode";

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

/** Ultimo uid conosciuto, tenuto insieme agli altri flag.
 *
 *  🔴 Serve perché TUTTI i flag qui dentro sono per-utente, e la chiave si
 *  costruisce con l'uid. Se in quel momento la sessione non c'è, l'uid è nullo,
 *  la chiave non si forma e il flag risulta ASSENTE: i pallini «mai aperta»
 *  tornano tutti e i suggerimenti di pagina ricompaiono.
 *
 *  E la sessione manca più spesso di quanto sembri: `AuthGate` fa entrare chi
 *  ha già il marcatore d'accesso PRIMA di verificarla — è voluto, senza rete
 *  quella verifica costava trenta secondi di schermo vuoto — quindi nei primi
 *  istanti dopo il lancio, e ogni volta che il token va rinnovato,
 *  `getSession()` restituisce null mentre l'utente sta usando l'app.
 *
 *  Ricordare l'ultimo uid toglie di mezzo la finestra: i flag continuano a
 *  leggersi e scriversi sotto la chiave giusta. Si azzera al logout, insieme
 *  al marcatore d'accesso. */
const LAST_UID_KEY = "fv.lastuid";

/** Chi usa l'app senza account non ha un uid, e senza uid nessun flag si
 *  salvava: tour, pallini e suggerimenti ricominciavano a ogni avvio. Lì
 *  l'utente è uno solo, il dispositivo: basta una chiave fissa. */
const LOCAL_ONLY_UID = "local";

async function currentUid(): Promise<string | null> {
  if (isLocalOnly()) return LOCAL_ONLY_UID;
  try {
    const {
      data: { session },
    } = await createClient().auth.getSession();
    const live = session?.user?.id ?? null;
    if (live) {
      // Si riscrive solo quando cambia: è una scrittura su disco per ogni
      // lettura di flag, e ce ne sono parecchie per pagina.
      if (uidInMemoria !== live) {
        uidInMemoria = live;
        void writeRaw(LAST_UID_KEY, live);
      }
      return live;
    }
  } catch {
    /* si ripiega sull'ultimo conosciuto */
  }
  if (uidInMemoria) return uidInMemoria;
  const memorizzato = await readRaw(LAST_UID_KEY);
  uidInMemoria = memorizzato;
  return memorizzato;
}

let uidInMemoria: string | null = null;

/** L'ultimo utente visto su questo dispositivo, senza chiedere la sessione:
 *  `getSession()` con il token scaduto lo rinnova in rete, e prima della prima
 *  schermata quell'attesa non deve esserci. `null` se non è noto. */
export async function lastKnownUid(): Promise<string | null> {
  return uidInMemoria ?? (await readRaw(LAST_UID_KEY));
}

/** Da chiamare all'uscita: senza, i flag del prossimo utente su questo
 *  dispositivo si leggerebbero sotto la chiave del precedente. */
export async function forgetLastUid(): Promise<void> {
  uidInMemoria = null;
  await removeRaw(LAST_UID_KEY);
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

/** Conta un ingresso nella pagina e dice qual è (1, 2, 3…): il suggerimento
 *  sparisce da solo dopo il terzo. Senza uid conta sempre 1: mostrarlo è
 *  l'errore meno grave. */
export async function countTipVisit(pageKey: string): Promise<number> {
  const uid = await currentUid();
  if (!uid) return 1;
  const key = `fv.pagetipvisits.${uid}`;
  let visits: Record<string, number> = {};
  try {
    visits = JSON.parse((await readRaw(key)) ?? "{}");
  } catch {
    /* valore rovinato: si riparte da zero */
  }
  const n = (visits[pageKey] ?? 0) + 1;
  await writeRaw(key, JSON.stringify({ ...visits, [pageKey]: n }));
  return n;
}

export async function resetTips(): Promise<void> {
  await pageTips.reset();
  const uid = await currentUid();
  if (uid) await removeRaw(`fv.pagetipvisits.${uid}`);
}

/** Voci di nav già visitate — pallino "mai visitato" (per-utente). */
const visitedNav = userStringSet("fv.navseen");
export const getVisitedNav = visitedNav.get;
export const markNavVisited = visitedNav.add;
export const resetNavVisited = visitedNav.reset;
