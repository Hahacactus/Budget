"use client";

// =============================================================================
// investments-tour.tsx — tutorial APPROFONDITO della sezione Investimenti.
// =============================================================================
// Separato dal tour principale: parte alla PRIMA visita di /investments (mai
// insieme all'onboarding iniziale — se il tour principale è attivo aspetta che
// finisca). Passo-passo con Avanti/Indietro, riusa la CoachMark: i passi con
// un'ancora `[data-invtour="…"]` evidenziano il punto della pagina (con scroll
// automatico), quelli senza (o con l'ancora assente, es. nessun portafoglio o
// scope condiviso) mostrano il fumetto centrato. Nessun inserimento richiesto:
// si può chiudere in ogni momento («Chiudi») — comunque segnato come visto.
// Si azzera con «Rivedi il tutorial» nelle Impostazioni (resetInvTour).
// =============================================================================

import * as React from "react";
import { CoachMark } from "./coach-mark";
import { useTour } from "./tour-provider";
import { getInvTourSeen, setInvTourSeen } from "@/lib/onboarding/flags";
import { useT } from "@/lib/i18n/locale-context";

interface InvTourStep {
  /** Selettore dell'ancora nella pagina; null = fumetto centrato. */
  target: string | null;
  titleKey: string;
  bodyKey: string;
}

const STEPS: InvTourStep[] = [
  { target: null, titleKey: "onboarding.invtour.intro.title", bodyKey: "onboarding.invtour.intro.body" },
  { target: '[data-invtour="new-portfolio"]', titleKey: "onboarding.invtour.portfolios.title", bodyKey: "onboarding.invtour.portfolios.body" },
  { target: '[data-invtour="portfolios"]', titleKey: "onboarding.invtour.operations.title", bodyKey: "onboarding.invtour.operations.body" },
  { target: '[data-invtour="refresh"]', titleKey: "onboarding.invtour.prices.title", bodyKey: "onboarding.invtour.prices.body" },
  { target: '[data-invtour="summary"]', titleKey: "onboarding.invtour.summary.title", bodyKey: "onboarding.invtour.summary.body" },
  { target: null, titleKey: "onboarding.invtour.where.title", bodyKey: "onboarding.invtour.where.body" },
  { target: null, titleKey: "onboarding.invtour.done.title", bodyKey: "onboarding.invtour.done.body" },
];

export function InvestmentsTour() {
  const t = useT();
  const { active: mainTourActive } = useTour();
  const [idx, setIdx] = React.useState<number | null>(null);
  const startedRef = React.useRef(false);

  // Prima visita: parte solo se non già visto e col tour principale FERMO
  // (se è attivo, l'effetto riparte quando finisce e il tour parte allora).
  React.useEffect(() => {
    if (mainTourActive || startedRef.current) return;
    let cancelled = false;
    void (async () => {
      const seen = await getInvTourSeen();
      if (!cancelled && !seen && !startedRef.current) {
        startedRef.current = true;
        setIdx(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mainTourActive]);

  const step = idx != null ? STEPS[idx] : null;

  // Porta l'ancora del passo in vista (la CoachMark centra il fumetto solo
  // se il target resta fuori schermo).
  React.useEffect(() => {
    if (!step?.target) return;
    const el = document.querySelector(step.target);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [step]);

  const finish = React.useCallback(() => {
    setIdx(null);
    void setInvTourSeen();
  }, []);

  if (idx == null || !step) return null;
  const last = idx === STEPS.length - 1;

  return (
    <CoachMark
      // Selettore che non matcha nulla = fumetto centrato (passi senza ancora).
      targetSelector={step.target ?? '[data-invtour="__none__"]'}
      title={t(step.titleKey)}
      body={t(step.bodyKey)}
      blocking
      // Niente animate-ping: qui i target sono SEZIONI larghe e l'anello che
      // scala ×2 invadeva tutto lo schermo (visto su Mac). Anello fermo.
      pulse={false}
      // Scudo sul target: durante il walkthrough i click sulla CTA evidenziata
      // sono BLOCCATI (cliccare "Nuovo portafoglio" apriva il dialog sotto
      // l'overlay e sembrava tutto rotto). La pagina resta ferma; si va avanti
      // solo coi bottoni del fumetto.
      shield
      footer={
        <>
          <span className="mr-auto text-xs text-muted-foreground">
            {idx + 1}/{STEPS.length}
          </span>
          {idx > 0 ? (
            <button
              type="button"
              onClick={() => setIdx(idx - 1)}
              className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium"
            >
              {t("onboarding.invtour.back")}
            </button>
          ) : null}
          {!last ? (
            <button
              type="button"
              onClick={finish}
              className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium"
            >
              {t("onboarding.invtour.close")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={last ? finish : () => setIdx(idx + 1)}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
          >
            {last ? t("onboarding.invtour.finish") : t("onboarding.invtour.next")}
          </button>
        </>
      }
    />
  );
}
