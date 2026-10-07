// =============================================================================
// onboarding/steps.ts — modello PURO del tour guidato
// =============================================================================
// Nessuna dipendenza da React/DOM: initialStepId/nextStepId/stepById sono
// testabili in Node.
// =============================================================================

export type TourStepId =
  | "accounts"
  | "categories"
  | "vendors"
  | "transaction"
  | "scan"
  | "notifications";

export interface TourStep {
  id: TourStepId;
  route: string;
  target: string; // valore data-tour da evidenziare
  titleKey: string;
  bodyKey: string;
  advance:
    // avanza quando il "menu aggiungi" (dialog) sulla pagina del passo viene
    // APERTO e poi RICHIUSO — creazione fatta O annullata, non importa:
    // l'utente ha visto, si prosegue da soli. Niente bottone «Avanti».
    | { on: "dialogClose" }
    // avanza quando l'utente ha RAGGIUNTO la pagina del passo e poi la LASCIA
    // (per il passo scan, che non ha un dialog "aggiungi": aperta e chiusa la
    // scansione, si prosegue da soli — restano comunque i bottoni).
    | { on: "leaveRoute" }
    | { on: "manual" };
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "accounts",
    route: "/accounts",
    target: "page-accounts-add",
    titleKey: "onboarding.tour.accounts.title",
    bodyKey: "onboarding.tour.accounts.body",
    advance: { on: "dialogClose" },
  },
  {
    id: "categories",
    route: "/categories",
    target: "page-categories-add",
    titleKey: "onboarding.tour.categories.title",
    bodyKey: "onboarding.tour.categories.body",
    advance: { on: "dialogClose" },
  },
  {
    id: "vendors",
    route: "/vendors",
    target: "page-vendors-add",
    titleKey: "onboarding.tour.vendors.title",
    bodyKey: "onboarding.tour.vendors.body",
    advance: { on: "dialogClose" },
  },
  {
    id: "transaction",
    route: "/transactions",
    target: "new-transaction",
    titleKey: "onboarding.tour.transaction.title",
    bodyKey: "onboarding.tour.transaction.body",
    advance: { on: "dialogClose" },
  },
  {
    id: "scan",
    route: "/scan",
    target: "page-scan-cta",
    titleKey: "onboarding.tour.scan.title",
    bodyKey: "onboarding.tour.scan.body",
    advance: { on: "leaveRoute" },
  },
  // ⚠️ ULTIMO DI PROPOSITO, e non al primo avvio: su iOS il permesso per le
  // notifiche si chiede una volta sola, e va chiesto quando si è visto a cosa
  // serve. Arrivati nelle Impostazioni compare subito la richiesta di sistema,
  // senza un nostro schermo davanti (scelta dell'utente, 7 ottobre 2026).
  {
    id: "notifications",
    route: "/settings",
    target: "settings-notifications",
    titleKey: "onboarding.tour.notifications.title",
    bodyKey: "onboarding.tour.notifications.body",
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
