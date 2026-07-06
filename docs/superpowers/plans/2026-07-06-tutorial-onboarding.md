# Tutorial & Onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aggiungere onboarding a iVault: benvenuto solo-nativo (slide + consenso termini/cookie), un tutorial guidato interattivo al primo accesso (Conti → Categorie → primo Movimento → Scansiona) e un tip "prima visita" sulle altre pagine, tutto IT/EN e rifacibile dalle Impostazioni.

**Architecture:** Un layer di flag (`src/lib/onboarding/flags.ts`, Preferences nel nativo / localStorage sul web, pattern di `app-lock.ts`) + un modello puro del tour (`src/lib/onboarding/steps.ts`). Un `TourProvider` montato nel layout `(main)` guida l'utente con un overlay `CoachMark` a spotlight che **naviga da sé** alla pagina di ogni passo ed evidenzia la CTA di quella pagina; il passo "movimento" avanza sull'evento reale `tx-created` emesso da `store.addTransaction`. Il benvenuto (`WelcomeGate`/`WelcomeSlides`) è montato sul `/login` e attivo solo nel nativo al primo avvio. `PageTip` mostra un suggerimento una tantum per pagina.

**Tech Stack:** Next.js 14 (App Router, TS strict), React 18, Capacitor Preferences, Tailwind, lucide-react. Validazione: `node_modules/.bin/tsc --noEmit -p .` (+ `npm run build` e `npm run build:native` alle integrazioni). Nessun framework di test → i moduli puri si verificano con uno script `.ts` eseguito da Node 25 (type-stripping nativo).

**Spec:** `docs/superpowers/specs/2026-07-06-tutorial-onboarding-design.md`.

**Branch consigliato:** `feature/onboarding-tutorial`.

---

## File Structure

**Nuovi:**
- `src/lib/onboarding/flags.ts` — persistenza flag (welcome/consenso/tutorial/tip). Web-safe, async.
- `src/lib/onboarding/steps.ts` — modello PURO del tour + event-bus azioni. Testabile in Node.
- `src/components/onboarding/coach-mark.tsx` — overlay spotlight + fumetto (presentazione pura, via portal).
- `src/components/onboarding/tour-provider.tsx` — Context `useTour` + macchina a stati + trigger + auto-navigazione.
- `src/components/onboarding/welcome-slides.tsx` — slide + consenso + CTA (usa il `t` di modulo: è fuori dal LocaleProvider).
- `src/components/onboarding/welcome-gate.tsx` — gate solo-nativo del benvenuto (sul `/login`).
- `src/components/onboarding/page-tip.tsx` — tip "prima visita" per pagina.
- `src/components/onboarding/tutorial-setting.tsx` — Card Impostazioni (rivedi tutorial / reimposta tip).
- `scripts/test-onboarding-steps.ts` — fixture pura per `steps.ts`.

**Modificati:**
- `src/app/(main)/layout.tsx` — monta `TourProvider`.
- `src/app/login/page.tsx` — avvolge in `WelcomeGate`.
- `src/lib/store.tsx` — `emitTourAction("tx-created")` in `addTransaction`.
- `src/app/(main)/accounts/page.tsx` — `data-tour="page-accounts-add"`.
- `src/app/(main)/categories/page.tsx` — `data-tour="page-categories-add"`.
- `src/app/(main)/transactions/page.tsx` — `data-tour="new-transaction"`.
- `src/app/(main)/scan/page.tsx` — `data-tour="page-scan-cta"`.
- `src/app/(main)/{budget,reports,investments,vendors,import,family}/page.tsx` — `<PageTip>`.
- `src/app/(main)/settings/page.tsx` — `<TutorialSetting>`.
- `src/lib/i18n/dictionaries.ts` — chiavi `onboarding.*` (IT+EN) + `common.and`.
- `CLAUDE.md` — log §11 + mappa §3.

---

## Task 1: Flag di stato onboarding (`flags.ts`)

**Files:**
- Create: `src/lib/onboarding/flags.ts`

- [ ] **Step 1: Crea il modulo flag**

```ts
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
```

- [ ] **Step 2: Type-check**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: PASS (nessun errore).

- [ ] **Step 3: Commit**

```bash
git add src/lib/onboarding/flags.ts
git commit -m "feat(onboarding): flag storage (welcome/tutorial/tip) Preferences+localStorage"
```

---

## Task 2: Modello puro del tour (`steps.ts`) + fixture test

**Files:**
- Create: `src/lib/onboarding/steps.ts`
- Test: `scripts/test-onboarding-steps.ts`

- [ ] **Step 1: Scrivi il test che fallisce**

```ts
// scripts/test-onboarding-steps.ts — fixture pura per il modello del tour.
// Eseguibile con Node 25 (type-stripping nativo): vedi Step 3.
import {
  TOUR_STEPS,
  initialStepId,
  nextStepId,
  stepById,
} from "../src/lib/onboarding/steps.ts";

let failures = 0;
function eq(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) {
    failures++;
    console.error(`FAIL ${label}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

// Ordine dei passi
eq("order", TOUR_STEPS.map((s) => s.id), ["accounts", "categories", "transaction", "scan"]);

// initialStepId
eq("initial completed", initialStepId({ completed: true, step: null }), null);
eq("initial empty", initialStepId({ completed: false, step: null }), "accounts");
eq("initial resume", initialStepId({ completed: false, step: "transaction" }), "transaction");
eq("initial junk", initialStepId({ completed: false, step: "bogus" }), "accounts");

// nextStepId
eq("next accounts", nextStepId("accounts"), "categories");
eq("next categories", nextStepId("categories"), "transaction");
eq("next transaction", nextStepId("transaction"), "scan");
eq("next scan (end)", nextStepId("scan"), null);

// stepById
eq("stepById route", stepById("transaction").route, "/transactions");

if (failures) {
  console.error(`\n${failures} test falliti`);
  process.exit(1);
}
console.log("\nTutti i test passati");
```

- [ ] **Step 2: Esegui il test → deve FALLIRE (modulo assente)**

Run: `node --experimental-strip-types scripts/test-onboarding-steps.ts`
Expected: FAIL — errore di risoluzione `Cannot find module '../src/lib/onboarding/steps.ts'`.

- [ ] **Step 3: Implementa il modulo puro**

```ts
// =============================================================================
// onboarding/steps.ts — modello PURO del tour guidato + event-bus azioni
// =============================================================================
// Nessuna dipendenza da React/DOM (tranne l'event-bus opzionale su window):
// initialStepId/nextStepId/stepById sono testabili in Node.
// =============================================================================

export type TourStepId = "accounts" | "categories" | "transaction" | "scan";
export type TourAction = "tx-created";

export interface TourStep {
  id: TourStepId;
  route: string;
  target: string; // valore data-tour da evidenziare
  titleKey: string;
  bodyKey: string;
  advance:
    | { on: "action"; action: TourAction }
    | { on: "manual" };
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "accounts",
    route: "/accounts",
    target: "page-accounts-add",
    titleKey: "onboarding.tour.accounts.title",
    bodyKey: "onboarding.tour.accounts.body",
    advance: { on: "manual" },
  },
  {
    id: "categories",
    route: "/categories",
    target: "page-categories-add",
    titleKey: "onboarding.tour.categories.title",
    bodyKey: "onboarding.tour.categories.body",
    advance: { on: "manual" },
  },
  {
    id: "transaction",
    route: "/transactions",
    target: "new-transaction",
    titleKey: "onboarding.tour.transaction.title",
    bodyKey: "onboarding.tour.transaction.body",
    advance: { on: "action", action: "tx-created" },
  },
  {
    id: "scan",
    route: "/scan",
    target: "page-scan-cta",
    titleKey: "onboarding.tour.scan.title",
    bodyKey: "onboarding.tour.scan.body",
    advance: { on: "manual" },
  },
];

/** Primo passo da mostrare dato lo stato salvato. null = non avviare. */
export function initialStepId(state: {
  completed: boolean;
  step: string | null;
}): TourStepId | null {
  if (state.completed) return null;
  if (state.step && TOUR_STEPS.some((s) => s.id === state.step)) {
    return state.step as TourStepId;
  }
  return TOUR_STEPS[0].id;
}

/** Passo successivo, o null se il tour è finito. */
export function nextStepId(current: TourStepId): TourStepId | null {
  const i = TOUR_STEPS.findIndex((s) => s.id === current);
  if (i < 0 || i + 1 >= TOUR_STEPS.length) return null;
  return TOUR_STEPS[i + 1].id;
}

export function stepById(id: TourStepId): TourStep {
  const s = TOUR_STEPS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown tour step: ${id}`);
  return s;
}

// --- event-bus azioni (window CustomEvent) -----------------------------------
const EVENT_NAME = "ivault:tour-action";

export function emitTourAction(action: TourAction): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: action }));
}
export function onTourAction(cb: (action: TourAction) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) =>
    cb((e as CustomEvent<TourAction>).detail);
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
```

- [ ] **Step 4: Esegui il test → deve PASSARE**

Run: `node --experimental-strip-types scripts/test-onboarding-steps.ts`
Expected: PASS — "Tutti i test passati", exit 0.

- [ ] **Step 5: Type-check**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/onboarding/steps.ts scripts/test-onboarding-steps.ts
git commit -m "feat(onboarding): pure tour step model + fixture test"
```

---

## Task 3: Overlay CoachMark

**Files:**
- Create: `src/components/onboarding/coach-mark.tsx`

- [ ] **Step 1: Crea il componente**

```tsx
"use client";

// =============================================================================
// coach-mark.tsx — overlay spotlight + fumetto (presentazione pura).
// =============================================================================
// Trova l'elemento [data-tour="..."], lo evidenzia con 4 pannelli scuri attorno
// (il "buco" sul target resta cliccabile) e mostra un fumetto con l'istruzione.
// Solo il target è cliccabile: il contenitore è pointer-events-none, i pannelli
// e il fumetto sono pointer-events-auto. Z-index 40 (sotto i Dialog Radix a 50,
// sotto AppLockGate a 100). Se il target non compare → fumetto centrato.
// =============================================================================

import * as React from "react";
import { createPortal } from "react-dom";

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface CoachMarkProps {
  targetSelector: string;
  title: string;
  body: string;
  footer: React.ReactNode;
  onExit: () => void;
  exitLabel: string;
}

const PADDING = 8;
const TOOLTIP_W = 320;

export function CoachMark({
  targetSelector,
  title,
  body,
  footer,
  onExit,
  exitLabel,
}: CoachMarkProps) {
  const [rect, setRect] = React.useState<Rect | null>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    let timer = 0;
    let tries = 0;
    let stopped = false;

    const measure = (): boolean => {
      const el = document.querySelector(targetSelector) as HTMLElement | null;
      if (el) {
        const r = el.getBoundingClientRect();
        setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
        return true;
      }
      return false;
    };

    const poll = () => {
      if (stopped) return;
      if (measure()) return;
      tries += 1;
      if (tries < 20) timer = window.setTimeout(poll, 150);
      else setRect(null); // fallback centrato
    };
    poll();

    const onReflow = () => measure();
    window.addEventListener("resize", onReflow);
    window.addEventListener("scroll", onReflow, true);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener("resize", onReflow);
      window.removeEventListener("scroll", onReflow, true);
    };
  }, [targetSelector]);

  if (!mounted) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const holeTop = rect ? rect.top - PADDING : 0;
  const holeLeft = rect ? rect.left - PADDING : 0;
  const holeW = rect ? rect.width + PADDING * 2 : 0;
  const holeH = rect ? rect.height + PADDING * 2 : 0;

  const tooltipStyle: React.CSSProperties = rect
    ? (() => {
        const below = holeTop + holeH + 12;
        const top = vh - below > 180 ? below : Math.max(12, holeTop - 172);
        const left = Math.min(Math.max(12, holeLeft), vw - TOOLTIP_W - 12);
        return {
          position: "fixed",
          top,
          left,
          width: TOOLTIP_W,
          maxWidth: "calc(100vw - 24px)",
        };
      })()
    : {
        position: "fixed",
        top: "50%",
        left: "50%",
        transform: "translate(-50%,-50%)",
        width: TOOLTIP_W,
        maxWidth: "calc(100vw - 24px)",
      };

  return createPortal(
    <div className="fixed inset-0 z-40 pointer-events-none" aria-live="polite">
      {rect ? (
        <>
          <div
            className="fixed bg-black/50 pointer-events-auto"
            style={{ top: 0, left: 0, right: 0, height: Math.max(0, holeTop) }}
          />
          <div
            className="fixed bg-black/50 pointer-events-auto"
            style={{ top: holeTop + holeH, left: 0, right: 0, bottom: 0 }}
          />
          <div
            className="fixed bg-black/50 pointer-events-auto"
            style={{ top: holeTop, left: 0, width: Math.max(0, holeLeft), height: holeH }}
          />
          <div
            className="fixed bg-black/50 pointer-events-auto"
            style={{ top: holeTop, left: holeLeft + holeW, right: 0, height: holeH }}
          />
          <div
            className="fixed rounded-xl ring-2 ring-primary pointer-events-none"
            style={{ top: holeTop, left: holeLeft, width: holeW, height: holeH }}
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-black/50 pointer-events-auto" />
      )}

      <div
        className="rounded-2xl bg-card text-card-foreground shadow-soft-lg border border-border/60 p-4 pointer-events-auto"
        style={tooltipStyle}
      >
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExit}
            className="text-xs text-muted-foreground underline underline-offset-4"
          >
            {exitLabel}
          </button>
          <div className="flex items-center gap-2">{footer}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}
```

- [ ] **Step 2: Type-check**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/components/onboarding/coach-mark.tsx
git commit -m "feat(onboarding): CoachMark spotlight overlay"
```

---

## Task 4: TourProvider + integrazione (nav automatica, CTA, emit)

**Files:**
- Create: `src/components/onboarding/tour-provider.tsx`
- Modify: `src/lib/i18n/dictionaries.ts` (chiavi `onboarding.tour.*`)
- Modify: `src/app/(main)/layout.tsx`
- Modify: `src/lib/store.tsx`
- Modify: `src/app/(main)/accounts/page.tsx:151`
- Modify: `src/app/(main)/categories/page.tsx:294`
- Modify: `src/app/(main)/transactions/page.tsx:691`
- Modify: `src/app/(main)/scan/page.tsx` (bottone camera in `CaptureStage`)

- [ ] **Step 1: Aggiungi le chiavi i18n del tour**

In `src/lib/i18n/dictionaries.ts`, aggiungi questo blocco **prima della `};` che chiude l'oggetto `const it: Dict = {`** (cercala: è la prima graffa di chiusura dopo `const it: Dict = {`):

```ts
  // --- onboarding: tour guidato --------------------------------------------
  "onboarding.tour.accounts.title": "I tuoi conti",
  "onboarding.tour.accounts.body": "Qui trovi il conto Principale e da questo pulsante ne aggiungi altri. Tocca «Avanti».",
  "onboarding.tour.categories.title": "Le categorie",
  "onboarding.tour.categories.body": "Le categorie organizzano le spese: ogni categoria può avere sotto-categorie e fornitori. Tocca «Avanti».",
  "onboarding.tour.transaction.title": "Aggiungi il primo movimento",
  "onboarding.tour.transaction.body": "Tocca «Nuovo movimento», inserisci importo, categoria e conto, poi salva: il tutorial prosegue da solo.",
  "onboarding.tour.scan.title": "Scansiona uno scontrino",
  "onboarding.tour.scan.body": "Puoi compilare un movimento fotografando lo scontrino. Provala ora o salta questo passo.",
  "onboarding.tour.next": "Avanti",
  "onboarding.tour.tryNow": "Prova ora",
  "onboarding.tour.skipStep": "Salta questo passo",
  "onboarding.tour.waiting": "In attesa del salvataggio…",
  "onboarding.tour.exit": "Esci dal tutorial",
```

E la traduzione EN, **prima della `};` che chiude l'oggetto `const en: Dict = {`**:

```ts
  // --- onboarding: guided tour ---------------------------------------------
  "onboarding.tour.accounts.title": "Your accounts",
  "onboarding.tour.accounts.body": "Here is your Main account; use this button to add more. Tap “Next”.",
  "onboarding.tour.categories.title": "Categories",
  "onboarding.tour.categories.body": "Categories organize your spending: each can have sub-categories and vendors. Tap “Next”.",
  "onboarding.tour.transaction.title": "Add your first transaction",
  "onboarding.tour.transaction.body": "Tap “New transaction”, enter amount, category and account, then save: the tutorial continues automatically.",
  "onboarding.tour.scan.title": "Scan a receipt",
  "onboarding.tour.scan.body": "You can fill a transaction by photographing the receipt. Try it now or skip this step.",
  "onboarding.tour.next": "Next",
  "onboarding.tour.tryNow": "Try now",
  "onboarding.tour.skipStep": "Skip this step",
  "onboarding.tour.waiting": "Waiting for save…",
  "onboarding.tour.exit": "Exit tutorial",
```

- [ ] **Step 2: Crea il TourProvider**

```tsx
"use client";

// =============================================================================
// tour-provider.tsx — macchina a stati del tour guidato + Context useTour.
// =============================================================================
// Montato nel layout (main). All'avvio (store pronto) decide se partire/riprendere.
// Naviga da sé alla pagina di ogni passo e mostra il CoachMark sulla CTA. Il
// passo "transaction" avanza sull'evento reale tx-created; gli altri con "Avanti"
// (scan: "Prova ora"/"Salta"). Uscita di sicurezza sempre disponibile.
// =============================================================================

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n/locale-context";
import {
  TOUR_STEPS,
  initialStepId,
  nextStepId,
  stepById,
  onTourAction,
  type TourStepId,
  type TourStep,
} from "@/lib/onboarding/steps";
import {
  getTutorialState,
  setTutorialStep,
  setTutorialCompleted,
  resetTutorial,
} from "@/lib/onboarding/flags";
import { CoachMark } from "./coach-mark";

interface TourContextValue {
  active: boolean;
  startTour: () => void;
}
const TourContext = React.createContext<TourContextValue>({
  active: false,
  startTour: () => {},
});
export function useTour() {
  return React.useContext(TourContext);
}

export function TourProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const store = useStore();
  const t = useT();
  const [stepId, setStepId] = React.useState<TourStepId | null>(null);
  const startedRef = React.useRef(false);

  // Avvio/ripresa una volta che lo store è pronto.
  React.useEffect(() => {
    if (!store.ready || startedRef.current) return;
    startedRef.current = true;
    void (async () => {
      const state = await getTutorialState();
      const first = initialStepId(state);
      if (first === null) return; // completato
      // Veterani (già movimenti) mai iniziato → completa in silenzio, niente nag.
      if (!state.step && store.transactions.length > 0) {
        await setTutorialCompleted();
        return;
      }
      setStepId(first);
    })();
  }, [store.ready, store.transactions.length]);

  const goTo = React.useCallback((id: TourStepId | null) => {
    setStepId(id);
    void setTutorialStep(id);
    if (id === null) void setTutorialCompleted();
  }, []);

  const advance = React.useCallback(() => {
    setStepId((cur) => {
      const next = cur ? nextStepId(cur) : null;
      void setTutorialStep(next);
      if (next === null) void setTutorialCompleted();
      return next;
    });
  }, []);

  const startTour = React.useCallback(() => {
    void (async () => {
      await resetTutorial();
      goTo(TOUR_STEPS[0].id);
    })();
  }, [goTo]);

  const step: TourStep | null = stepId ? stepById(stepId) : null;

  // Navigazione automatica alla pagina del passo attivo.
  React.useEffect(() => {
    if (step && pathname !== step.route) router.push(step.route);
  }, [step, pathname, router]);

  // Ascolta l'azione tx-created per il passo transaction.
  React.useEffect(() => {
    if (!step || step.advance.on !== "action") return;
    const wanted = step.advance.action;
    return onTourAction((a) => {
      if (a === wanted) advance();
    });
  }, [step, advance]);

  const value = React.useMemo<TourContextValue>(
    () => ({ active: step !== null, startTour }),
    [step, startTour]
  );

  let footer: React.ReactNode = null;
  if (step) {
    if (step.id === "scan") {
      footer = (
        <>
          <button
            type="button"
            onClick={() => {
              router.push("/scan");
              advance();
            }}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
          >
            {t("onboarding.tour.tryNow")}
          </button>
          <button
            type="button"
            onClick={advance}
            className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium"
          >
            {t("onboarding.tour.skipStep")}
          </button>
        </>
      );
    } else if (step.advance.on === "manual") {
      footer = (
        <button
          type="button"
          onClick={advance}
          className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
        >
          {t("onboarding.tour.next")}
        </button>
      );
    } else {
      footer = (
        <span className="text-xs text-muted-foreground">
          {t("onboarding.tour.waiting")}
        </span>
      );
    }
  }

  return (
    <TourContext.Provider value={value}>
      {children}
      {step ? (
        <CoachMark
          key={step.id}
          targetSelector={`[data-tour="${step.target}"]`}
          title={t(step.titleKey)}
          body={t(step.bodyKey)}
          footer={footer}
          onExit={() => goTo(null)}
          exitLabel={t("onboarding.tour.exit")}
        />
      ) : null}
    </TourContext.Provider>
  );
}
```

- [ ] **Step 3: Monta il TourProvider nel layout (main)**

In `src/app/(main)/layout.tsx`, aggiungi l'import in cima:

```tsx
import { TourProvider } from "@/components/onboarding/tour-provider";
```

Poi avvolgi `AppLockGate` (dentro `LocaleProvider`). Sostituisci:

```tsx
          <LocaleProvider>
            <AppLockGate>
```
con:
```tsx
          <LocaleProvider>
            <TourProvider>
            <AppLockGate>
```
e la chiusura — sostituisci:
```tsx
            </AppLockGate>
          </LocaleProvider>
```
con:
```tsx
            </AppLockGate>
            </TourProvider>
          </LocaleProvider>
```

- [ ] **Step 4: Emetti tx-created in store.addTransaction**

In `src/lib/store.tsx`, aggiungi l'import con gli altri import in cima al file:

```tsx
import { emitTourAction } from "@/lib/onboarding/steps";
```

Poi in `addTransaction`, sostituisci:

```tsx
    await repo.upsertTransaction(t);
    setState((s) => ({ ...s, transactions: [t, ...s.transactions] }));
    return t;
```
con:
```tsx
    await repo.upsertTransaction(t);
    setState((s) => ({ ...s, transactions: [t, ...s.transactions] }));
    emitTourAction("tx-created");
    return t;
```

- [ ] **Step 5: Aggiungi i data-tour alle CTA delle 4 pagine**

`src/app/(main)/accounts/page.tsx` — sostituisci `<Button onClick={openNew}>` con:
```tsx
          <Button data-tour="page-accounts-add" onClick={openNew}>
```

`src/app/(main)/categories/page.tsx` — sostituisci `<Button onClick={() => openNew()}>` con:
```tsx
            <Button data-tour="page-categories-add" onClick={() => openNew()}>
```

`src/app/(main)/transactions/page.tsx` — sostituisci:
```tsx
            <Button
              size="default"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
```
con:
```tsx
            <Button
              size="default"
              data-tour="new-transaction"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
```

`src/app/(main)/scan/page.tsx` — nel componente `CaptureStage`, sostituisci:
```tsx
            <Button size="xl" onClick={onCameraClick} className="min-w-[180px]">
```
con:
```tsx
            <Button
              size="xl"
              data-tour="page-scan-cta"
              onClick={onCameraClick}
              className="min-w-[180px]"
            >
```

- [ ] **Step 6: Type-check + build web**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: PASS.
Run: `npm run build`
Expected: build completata senza errori.

- [ ] **Step 7: Commit**

```bash
git add src/components/onboarding/tour-provider.tsx src/lib/i18n/dictionaries.ts \
  "src/app/(main)/layout.tsx" src/lib/store.tsx \
  "src/app/(main)/accounts/page.tsx" "src/app/(main)/categories/page.tsx" \
  "src/app/(main)/transactions/page.tsx" "src/app/(main)/scan/page.tsx"
git commit -m "feat(onboarding): guided tour provider + auto-nav + CTA anchors + tx-created emit"
```

---

## Task 5: Benvenuto nativo (WelcomeSlides + WelcomeGate)

**Files:**
- Create: `src/components/onboarding/welcome-slides.tsx`
- Create: `src/components/onboarding/welcome-gate.tsx`
- Modify: `src/lib/i18n/dictionaries.ts` (chiavi `onboarding.welcome.*` + `common.and`)
- Modify: `src/app/login/page.tsx`

- [ ] **Step 1: Aggiungi le chiavi i18n del benvenuto**

In `dictionaries.ts`, nell'oggetto `it` (prima della sua `};`), aggiungi:

```ts
  // --- onboarding: benvenuto (solo nativo) ---------------------------------
  "onboarding.welcome.s1.title": "Tieni tutto sotto controllo",
  "onboarding.welcome.s1.body": "Registra entrate e uscite, imposta budget e vedi dove vanno i tuoi soldi.",
  "onboarding.welcome.s2.title": "Scansiona e investi",
  "onboarding.welcome.s2.body": "Fotografa gli scontrini per compilare i movimenti e segui i tuoi investimenti.",
  "onboarding.welcome.s3.title": "Condividi con la famiglia",
  "onboarding.welcome.s3.body": "Collega altre persone e scegli cosa condividere. Proteggi l'app con il Face ID.",
  "onboarding.welcome.next": "Avanti",
  "onboarding.welcome.consentPre": "Accetto i",
  "onboarding.welcome.terms": "Termini",
  "onboarding.welcome.privacy": "Privacy & Cookie",
  "onboarding.welcome.createAccount": "Crea account",
  "onboarding.welcome.haveAccount": "Ho già un account",
  "common.and": "e",
```

Nell'oggetto `en` (prima della sua `};`), aggiungi:

```ts
  // --- onboarding: welcome (native only) -----------------------------------
  "onboarding.welcome.s1.title": "Stay in control",
  "onboarding.welcome.s1.body": "Track income and expenses, set budgets and see where your money goes.",
  "onboarding.welcome.s2.title": "Scan and invest",
  "onboarding.welcome.s2.body": "Photograph receipts to fill transactions and track your investments.",
  "onboarding.welcome.s3.title": "Share with your family",
  "onboarding.welcome.s3.body": "Link other people and choose what to share. Protect the app with Face ID.",
  "onboarding.welcome.next": "Next",
  "onboarding.welcome.consentPre": "I accept the",
  "onboarding.welcome.terms": "Terms",
  "onboarding.welcome.privacy": "Privacy & Cookies",
  "onboarding.welcome.createAccount": "Create account",
  "onboarding.welcome.haveAccount": "I already have an account",
  "common.and": "and",
```

> Nota: se `common.and` esiste già nell'uno o nell'altro dizionario, NON duplicarla (rimuovi la riga dal blocco che la ridefinisce). Verifica con: `grep -n '"common.and"' src/lib/i18n/dictionaries.ts`.

- [ ] **Step 2: Crea WelcomeSlides**

> `WelcomeSlides` è renderizzato sul `/login`, **fuori dal LocaleProvider**: usa il `t` di **modulo** (`@/lib/i18n/dictionaries`), non il hook `useT` (che lancerebbe).

```tsx
"use client";

// =============================================================================
// welcome-slides.tsx — benvenuto nativo: 2-3 slide + consenso + CTA.
// =============================================================================
// Reso solo dal WelcomeGate nel nativo al primo avvio. Fuori dal LocaleProvider
// → usa il `t` di MODULO. I link legali aprono le pagine (public) sul deployment
// remoto (nel bundle nativo (public) non c'è) via REMOTE_BASE.
// =============================================================================

import * as React from "react";
import { REMOTE_BASE } from "@/lib/native";
import { recordConsent, setWelcomeSeen } from "@/lib/onboarding/flags";
import { t } from "@/lib/i18n/dictionaries";

const SLIDES = [
  { icon: "📊", titleKey: "onboarding.welcome.s1.title", bodyKey: "onboarding.welcome.s1.body" },
  { icon: "🧾", titleKey: "onboarding.welcome.s2.title", bodyKey: "onboarding.welcome.s2.body" },
  { icon: "👨‍👩‍👧", titleKey: "onboarding.welcome.s3.title", bodyKey: "onboarding.welcome.s3.body" },
];

export function WelcomeSlides({
  onDone,
}: {
  onDone: (mode: "signup" | "signin") => void;
}) {
  const [i, setI] = React.useState(0);
  const [accepted, setAccepted] = React.useState(false);
  const last = i === SLIDES.length - 1;

  const openLegal = (path: string) =>
    window.open(`${REMOTE_BASE}${path}`, "_blank");

  const finish = async (mode: "signup" | "signin") => {
    await recordConsent({ terms: "v1", cookie: "v1" });
    await setWelcomeSeen();
    onDone(mode);
  };

  const slide = SLIDES[i];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
        <div className="text-6xl mb-6" aria-hidden>
          {slide.icon}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t(slide.titleKey)}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground max-w-sm">
          {t(slide.bodyKey)}
        </p>
      </div>

      <div className="flex justify-center gap-2 mb-6">
        {SLIDES.map((_, k) => (
          <span
            key={k}
            className={
              "h-2 rounded-full transition-all " +
              (k === i ? "w-6 bg-primary" : "w-2 bg-border")
            }
          />
        ))}
      </div>

      <div className="px-8 pb-10 space-y-4">
        {last ? (
          <>
            <label className="flex items-start gap-2 text-left text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {t("onboarding.welcome.consentPre")}{" "}
                <button
                  type="button"
                  onClick={() => openLegal("/termini")}
                  className="text-primary underline"
                >
                  {t("onboarding.welcome.terms")}
                </button>{" "}
                {t("common.and")}{" "}
                <button
                  type="button"
                  onClick={() => openLegal("/privacy")}
                  className="text-primary underline"
                >
                  {t("onboarding.welcome.privacy")}
                </button>
                .
              </span>
            </label>
            <button
              type="button"
              disabled={!accepted}
              onClick={() => void finish("signup")}
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {t("onboarding.welcome.createAccount")}
            </button>
            <button
              type="button"
              disabled={!accepted}
              onClick={() => void finish("signin")}
              className="w-full text-sm text-muted-foreground underline underline-offset-4 disabled:opacity-50"
            >
              {t("onboarding.welcome.haveAccount")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setI((n) => n + 1)}
            className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
          >
            {t("onboarding.welcome.next")}
          </button>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Crea WelcomeGate**

```tsx
"use client";

// =============================================================================
// welcome-gate.tsx — mostra il benvenuto SOLO nel nativo al primo avvio.
// =============================================================================
// Web o welcome già visto → passthrough (rende children = login). Nativo + non
// visto → WelcomeSlides. Alla fine ricarica /login (nel nativo servito da
// /login/) con la tab giusta: al reload welcome.seen è true → passthrough.
// =============================================================================

import * as React from "react";
import { isNative } from "@/lib/native";
import { getWelcomeSeen } from "@/lib/onboarding/flags";
import { WelcomeSlides } from "./welcome-slides";

export function WelcomeGate({ children }: { children: React.ReactNode }) {
  const [show, setShow] = React.useState<boolean | null>(() =>
    isNative() ? null : false
  );

  React.useEffect(() => {
    if (!isNative()) return;
    let cancelled = false;
    void (async () => {
      const seen = await getWelcomeSeen();
      if (!cancelled) setShow(!seen);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (show === null) {
    return <div className="min-h-dvh bg-background" aria-busy="true" />;
  }
  if (show) {
    return (
      <WelcomeSlides
        onDone={(mode) =>
          window.location.assign(
            mode === "signup" ? "/login/?mode=signup" : "/login/"
          )
        }
      />
    );
  }
  return <>{children}</>;
}
```

- [ ] **Step 4: Avvolgi la pagina login in WelcomeGate**

In `src/app/login/page.tsx`, aggiungi l'import:

```tsx
import { WelcomeGate } from "@/components/onboarding/welcome-gate";
```

Sostituisci il default export:

```tsx
export default function LoginPage() {
  // useSearchParams richiede di essere wrapped in Suspense in Next 14.
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}
```
con:
```tsx
export default function LoginPage() {
  // useSearchParams richiede di essere wrapped in Suspense in Next 14.
  return (
    <WelcomeGate>
      <Suspense fallback={null}>
        <LoginPageInner />
      </Suspense>
    </WelcomeGate>
  );
}
```

- [ ] **Step 5: Type-check + build nativo**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: PASS.
Run: `npm run build:native`
Expected: build statica completata senza errori.

- [ ] **Step 6: Commit**

```bash
git add src/components/onboarding/welcome-slides.tsx src/components/onboarding/welcome-gate.tsx \
  src/lib/i18n/dictionaries.ts src/app/login/page.tsx
git commit -m "feat(onboarding): native welcome slides + consent gate on /login"
```

---

## Task 6: Suggerimenti per-pagina (PageTip)

**Files:**
- Create: `src/components/onboarding/page-tip.tsx`
- Modify: `src/lib/i18n/dictionaries.ts` (chiavi `onboarding.tip.*`)
- Modify: `src/app/(main)/{budget,reports,investments,vendors,import,family}/page.tsx`

- [ ] **Step 1: Aggiungi le chiavi i18n dei tip**

Nell'oggetto `it` (prima della `};`):

```ts
  // --- onboarding: tip per-pagina ------------------------------------------
  "onboarding.tip.budget.title": "Imposta i tuoi budget",
  "onboarding.tip.budget.body": "Definisci un tetto di spesa per categoria (mensile, trimestrale o annuale) e monitora quanto ne resta.",
  "onboarding.tip.reports.title": "Analizza le tue spese",
  "onboarding.tip.reports.body": "Report annuali e mese-per-mese con drill-down per categoria e conto.",
  "onboarding.tip.investments.title": "Segui i tuoi investimenti",
  "onboarding.tip.investments.body": "Crea portafogli, cerca i titoli e registra acquisti e vendite con il movimento di cassa collegato.",
  "onboarding.tip.vendors.title": "I tuoi fornitori",
  "onboarding.tip.vendors.body": "Gestisci i fornitori e assegnali ai movimenti per analizzare dove spendi.",
  "onboarding.tip.import.title": "Importa da Excel",
  "onboarding.tip.import.body": "Carica movimenti, categorie o fornitori da un file Excel/CSV. Il template è scaricabile.",
  "onboarding.tip.family.title": "Collega la famiglia",
  "onboarding.tip.family.body": "Crea un gruppo e scegli quali conti e portafogli condividere, con permesso di sola vista o modifica.",
```

Nell'oggetto `en` (prima della `};`):

```ts
  // --- onboarding: per-page tips -------------------------------------------
  "onboarding.tip.budget.title": "Set your budgets",
  "onboarding.tip.budget.body": "Define a spending cap per category (monthly, quarterly or yearly) and track what's left.",
  "onboarding.tip.reports.title": "Analyze your spending",
  "onboarding.tip.reports.body": "Yearly and month-by-month reports with drill-down by category and account.",
  "onboarding.tip.investments.title": "Track your investments",
  "onboarding.tip.investments.body": "Create portfolios, search assets and record buys and sells with a linked cash transaction.",
  "onboarding.tip.vendors.title": "Your vendors",
  "onboarding.tip.vendors.body": "Manage vendors and assign them to transactions to see where you spend.",
  "onboarding.tip.import.title": "Import from Excel",
  "onboarding.tip.import.body": "Load transactions, categories or vendors from an Excel/CSV file. A template is available.",
  "onboarding.tip.family.title": "Link your family",
  "onboarding.tip.family.body": "Create a group and choose which accounts and portfolios to share, with view or edit permission.",
```

- [ ] **Step 2: Crea PageTip**

```tsx
"use client";

// =============================================================================
// page-tip.tsx — suggerimento "prima visita" per una pagina.
// =============================================================================
// Mostrato una sola volta per pagina (flag per-utente). Soppresso mentre il tour
// guidato è attivo (per non sovrapporre gli overlay).
// =============================================================================

import * as React from "react";
import { Info, X } from "lucide-react";
import { getSeenTips, markTipSeen } from "@/lib/onboarding/flags";
import { useTour } from "./tour-provider";
import { useT } from "@/lib/i18n/locale-context";

export function PageTip({
  pageKey,
  titleKey,
  bodyKey,
}: {
  pageKey: string;
  titleKey: string;
  bodyKey: string;
}) {
  const t = useT();
  const { active } = useTour();
  const [show, setShow] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      const seen = await getSeenTips();
      if (!cancelled && !seen.includes(pageKey)) setShow(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [pageKey]);

  if (!show || active) return null;

  const dismiss = () => {
    setShow(false);
    void markTipSeen(pageKey);
  };

  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-primary/20 bg-accent/60 px-4 py-3">
      <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{t(titleKey)}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{t(bodyKey)}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("common.close")}
        className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Inserisci `<PageTip>` in fondo a ogni PageHeader**

In ognuna delle 6 pagine, aggiungi l'import e inserisci `<PageTip>` **subito dopo l'elemento `<PageHeader ... />`**.

Import da aggiungere (in ognuna delle 6):
```tsx
import { PageTip } from "@/components/onboarding/page-tip";
```

Righe da inserire dopo il `<PageHeader .../>` (cioè dopo la sua `/>` di chiusura):

- `budget/page.tsx`:
```tsx
      <PageTip pageKey="budget" titleKey="onboarding.tip.budget.title" bodyKey="onboarding.tip.budget.body" />
```
- `reports/page.tsx`:
```tsx
      <PageTip pageKey="reports" titleKey="onboarding.tip.reports.title" bodyKey="onboarding.tip.reports.body" />
```
- `investments/page.tsx`:
```tsx
      <PageTip pageKey="investments" titleKey="onboarding.tip.investments.title" bodyKey="onboarding.tip.investments.body" />
```
- `vendors/page.tsx`:
```tsx
      <PageTip pageKey="vendors" titleKey="onboarding.tip.vendors.title" bodyKey="onboarding.tip.vendors.body" />
```
- `import/page.tsx`:
```tsx
      <PageTip pageKey="import" titleKey="onboarding.tip.import.title" bodyKey="onboarding.tip.import.body" />
```
- `family/page.tsx`:
```tsx
      <PageTip pageKey="family" titleKey="onboarding.tip.family.title" bodyKey="onboarding.tip.family.body" />
```

> Suggerimento per trovare il punto esatto in ogni file: `grep -n "<PageHeader" src/app/\(main\)/<pagina>/page.tsx`. Il `<PageHeader>` può essere self-closing (`/>`) o avere figli (`</PageHeader>`): inserisci `<PageTip>` subito dopo la sua chiusura, come primo fratello successivo.

- [ ] **Step 4: Type-check + build web**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: PASS.
Run: `npm run build`
Expected: build completata senza errori.

- [ ] **Step 5: Commit**

```bash
git add src/components/onboarding/page-tip.tsx src/lib/i18n/dictionaries.ts \
  "src/app/(main)/budget/page.tsx" "src/app/(main)/reports/page.tsx" \
  "src/app/(main)/investments/page.tsx" "src/app/(main)/vendors/page.tsx" \
  "src/app/(main)/import/page.tsx" "src/app/(main)/family/page.tsx"
git commit -m "feat(onboarding): first-visit per-page tips"
```

---

## Task 7: Sezione Impostazioni (rivedi tutorial / reimposta tip)

**Files:**
- Create: `src/components/onboarding/tutorial-setting.tsx`
- Modify: `src/lib/i18n/dictionaries.ts` (chiavi `onboarding.settings.*`)
- Modify: `src/app/(main)/settings/page.tsx`

- [ ] **Step 1: Aggiungi le chiavi i18n**

Nell'oggetto `it` (prima della `};`):

```ts
  // --- onboarding: impostazioni --------------------------------------------
  "onboarding.settings.title": "Tutorial e suggerimenti",
  "onboarding.settings.desc": "Rivedi la guida iniziale o fai ricomparire i suggerimenti delle pagine.",
  "onboarding.settings.replayTour": "Rivedi il tutorial",
  "onboarding.settings.resetTips": "Reimposta i suggerimenti",
  "onboarding.settings.tipsReset": "Suggerimenti reimpostati",
```

Nell'oggetto `en` (prima della `};`):

```ts
  // --- onboarding: settings ------------------------------------------------
  "onboarding.settings.title": "Tutorial and tips",
  "onboarding.settings.desc": "Replay the initial guide or bring back the per-page tips.",
  "onboarding.settings.replayTour": "Replay tutorial",
  "onboarding.settings.resetTips": "Reset tips",
  "onboarding.settings.tipsReset": "Tips reset",
```

- [ ] **Step 2: Crea TutorialSetting**

```tsx
"use client";

// =============================================================================
// tutorial-setting.tsx — Card Impostazioni: rivedi il tutorial / reimposta tip.
// =============================================================================

import * as React from "react";
import { GraduationCap, RotateCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTour } from "@/components/onboarding/tour-provider";
import { resetTips } from "@/lib/onboarding/flags";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";

export function TutorialSetting() {
  const t = useT();
  const { startTour } = useTour();
  const toast = useToast();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <GraduationCap className="h-4 w-4" /> {t("onboarding.settings.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {t("onboarding.settings.desc")}
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => startTour()}>
            <GraduationCap className="h-4 w-4" />{" "}
            {t("onboarding.settings.replayTour")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              void resetTips();
              toast.success(t("onboarding.settings.tipsReset"));
            }}
          >
            <RotateCcw className="h-4 w-4" /> {t("onboarding.settings.resetTips")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 3: Monta TutorialSetting nelle Impostazioni**

In `src/app/(main)/settings/page.tsx`, aggiungi l'import:

```tsx
import { TutorialSetting } from "@/components/onboarding/tutorial-setting";
```

Poi inseriscilo subito dopo `<AppLockSetting />`. Sostituisci:

```tsx
        {/* Blocco biometrico (solo nativo + biometria disponibile) */}
        <AppLockSetting />
```
con:
```tsx
        {/* Blocco biometrico (solo nativo + biometria disponibile) */}
        <AppLockSetting />

        {/* Tutorial e suggerimenti */}
        <TutorialSetting />
```

- [ ] **Step 4: Type-check**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/onboarding/tutorial-setting.tsx src/lib/i18n/dictionaries.ts \
  "src/app/(main)/settings/page.tsx"
git commit -m "feat(onboarding): settings card to replay tutorial / reset tips"
```

---

## Task 8: Verifica finale + documentazione

**Files:**
- Modify: `CLAUDE.md` (log §11 + mappa §3)

- [ ] **Step 1: Ri-esegui la fixture del tour**

Run: `node --experimental-strip-types scripts/test-onboarding-steps.ts`
Expected: PASS.

- [ ] **Step 2: Type-check completo**

Run: `node_modules/.bin/tsc --noEmit -p .`
Expected: PASS.

- [ ] **Step 3: Build web**

Run: `npm run build`
Expected: build completata senza errori.

- [ ] **Step 4: Build nativa**

Run: `npm run build:native`
Expected: export statico completato senza errori.

- [ ] **Step 5: Verifica manuale (dev / simulatore)**

Segui la checklist §7 della spec:
1. Nuovo utente nativo → 3 slide → accetto termini → login (tab Crea account su "Crea account").
2. Dopo login → parte il tour: Conti (Avanti) → Categorie (Avanti) → aggiungo un movimento reale (avanza al salvataggio) → Scan ("Salta" o "Prova ora" → fine).
3. Riavvio app → nessun tutorial. Chiudo a metà (passo 2) → riprende dal passo 2.
4. Apro Budget/Report/Investimenti la prima volta → tip → chiudo → non ricompare.
5. Impostazioni → "Rivedi il tutorial" → riparte; "Reimposta i suggerimenti" → i tip ricompaiono.
6. Web: nessuna slide di benvenuto; tour + tip funzionano; `/scarica` invariata.

- [ ] **Step 6: Aggiorna CLAUDE.md**

Aggiungi una riga nella tabella log §11:

```
| 2026-07-06 | **Fase 4 — Onboarding & Tutorial** | Benvenuto solo-nativo (slide + consenso termini/cookie, `WelcomeGate` sul /login) + **tutorial guidato** al primo accesso (coach-mark che naviga da sé: Conti→Categorie→Movimento→Scansiona; il passo movimento avanza su `tx-created` emesso da `store.addTransaction`; auto-completa i veterani con movimenti; ripresa da flag per-utente; uscita di sicurezza) + **tip per-pagina** prima visita + sezione Impostazioni (rivedi/reimposta). `src/lib/onboarding/{flags,steps}.ts` (steps puro + fixture), `src/components/onboarding/*`. i18n `onboarding.*`. |
```

Aggiungi nella mappa §3, sotto `components/`:
```
│   ├── onboarding/          Welcome nativo, tour guidato (coach-mark), tip pagina
```
e sotto `lib/`:
```
│   ├── onboarding/          flags (welcome/tutorial/tip) + steps (modello puro tour)
```

- [ ] **Step 7: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: aggiorna CLAUDE.md — Fase 4 onboarding & tutorial"
```

- [ ] **Step 8: Chiusura branch**

Usa la skill superpowers:finishing-a-development-branch per mergiare/PR il branch `feature/onboarding-tutorial`.

---

## Self-Review (spec coverage)

- Benvenuto nativo (slide + consenso + CTA, device-flag) → Task 5. ✅
- Tutorial forzato interattivo, ordine Conti→Categorie→Movimento→Scan, ripresa, uscita → Task 2 (modello) + Task 4 (provider/CoachMark/emit). ✅
- Nav automatica + spotlight CTA (correzione decisione #1, mobile drawer) → Task 4. ✅
- Passo movimento hard-gated da azione reale (`tx-created`) → Task 4 Step 4. ✅
- Passo scan "mostra + prova/salta" → Task 4 (footer scan). ✅
- Auto-completa veterani (transactions>0) → Task 4 Step 2. ✅
- Tip per-pagina prima visita, soppressi durante il tour → Task 6. ✅
- Sezione Impostazioni (rivedi/reimposta) → Task 7. ✅
- Flag per-utente / device (Preferences+localStorage) → Task 1. ✅
- i18n IT/EN `onboarding.*` → Task 4/5/6/7. ✅
- Z-index 40 < Radix 50 < AppLockGate 100 → Task 3 (CoachMark). ✅
- Fixture pura del modello → Task 2. ✅
- Verifica tsc + build + build:native + manuale → Task 8. ✅

Coerenza tipi: `TourStepId`/`TourStep`/`initialStepId`/`nextStepId`/`stepById`/`emitTourAction`/`onTourAction` (steps.ts) usati identici in tour-provider e store; `useTour()`/`TourProvider` (tour-provider) usati in page-tip e tutorial-setting; flag API (`getTutorialState`/`setTutorialStep`/`setTutorialCompleted`/`resetTutorial`/`getSeenTips`/`markTipSeen`/`resetTips`/`getWelcomeSeen`/`setWelcomeSeen`/`recordConsent`) coerenti tra flags.ts e i consumatori. Nessun placeholder.
