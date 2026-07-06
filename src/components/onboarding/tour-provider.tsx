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
