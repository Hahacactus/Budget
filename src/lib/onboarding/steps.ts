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
