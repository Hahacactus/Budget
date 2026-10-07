"use client";

// =============================================================================
// tour-provider.tsx — tour guidato "da gioco": mostra i CLICK per navigare.
// =============================================================================
// Montato nel layout (main). NON teletrasporta più: guida l'utente a
//  - aprire il menu (mobile) → toccare la voce → arrivare sulla pagina,
//  - oppure cliccare la voce nella sidebar (desktop),
// e poi evidenzia la CTA della pagina. Lo "spot" corrente è una funzione pura di
// (passo, pathname, mobile?, drawer aperto?): appena l'utente naviga davvero, lo
// spot passa da "voce di menu" a "CTA della pagina". I passi conto/categoria/
// fornitore/movimento avanzano DA SOLI quando il dialog "aggiungi" viene chiuso
// (creazione fatta o annullata). Nessun bottone di uscita (tutorial
// obbligatorio); ripresa da flag per-utente; auto-completa chi ha già movimenti.
// =============================================================================

import * as React from "react";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n/locale-context";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import {
  TOUR_STEPS,
  initialStepId,
  nextStepId,
  stepById,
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
import { enableNotificationsFromTour } from "@/lib/notifications/notify";
import { isNavRight } from "@/lib/nav-side";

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

interface Spot {
  key: string;
  target: string;
  title: string;
  body: string;
  blocking: boolean;
  footer: React.ReactNode;
  /** Solo anello e freccia, e solo mentre il target si vede (CoachMark). */
  quiet?: boolean;
}

/** L'utente è sulla pagina del passo? Match tollerante come la nav dell'app
 *  (la build nativa ha trailingSlash: true → pathname "/accounts/"). */
function onRoute(pathname: string, route: string): boolean {
  return (
    pathname === route ||
    pathname === `${route}/` ||
    pathname.startsWith(`${route}/`)
  );
}

export function TourProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const store = useStore();
  const t = useT();
  const [stepId, setStepId] = React.useState<TourStepId | null>(null);
  const [isMobile, setIsMobile] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  // La finestra dei Termini (TermsGate) viene prima del tour: finché è aperta
  // il fumetto non si mostra. Il 7 ottobre si sovrapponevano e non si
  // riusciva a toccare nessuno dei due.
  const [termsOpen, setTermsOpen] = React.useState(false);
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

  // Breakpoint: mobile = nav nel drawer; desktop = sidebar.
  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Stato del drawer mobile (la Topbar emette 'ivault:drawer' a ogni cambio).
  React.useEffect(() => {
    const handler = (e: Event) =>
      setDrawerOpen(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener("ivault:drawer", handler);
    return () => window.removeEventListener("ivault:drawer", handler);
  }, []);

  // È aperto un dialog modale (es. "Nuovo movimento")? Escludiamo il drawer di
  // navigazione E i popover Radix (role="dialog" anche loro, dentro il wrapper
  // popper: tema, quick-create, lente — non sono il "menu aggiungi" e non
  // devono far avanzare il tour). Serve a non ingombrare il dialog col
  // coach-mark, a spostare la freccia sul Salva del movimento e ad AVANZARE
  // alla chiusura (vedi effetto dialogClose sotto).
  React.useEffect(() => {
    if (!stepId) {
      setDialogOpen(false);
      return;
    }
    const check = () => {
      setTermsOpen(document.getElementById("terms-gate") !== null);
      setDialogOpen(
        Array.from(
          document.querySelectorAll('[role="dialog"][data-state="open"]')
        ).some(
          (d) =>
            d.getAttribute("aria-label") !== "Menu di navigazione" &&
            !d.closest("[data-radix-popper-content-wrapper]")
        )
      );
    };
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
    return () => mo.disconnect();
  }, [stepId]);

  const advance = React.useCallback(() => {
    setStepId((cur) => {
      const next = cur ? nextStepId(cur) : null;
      void setTutorialStep(next);
      if (next === null) void setTutorialCompleted();
      return next;
    });
  }, []);

  const complete = React.useCallback(() => {
    setStepId(null);
    void setTutorialCompleted();
  }, []);

  const startTour = React.useCallback(() => {
    void (async () => {
      await resetTutorial();
      setStepId(TOUR_STEPS[0].id);
      void setTutorialStep(TOUR_STEPS[0].id);
    })();
  }, []);

  const step: TourStep | null = stepId ? stepById(stepId) : null;

  // Avanzamento automatico: il "menu aggiungi" (dialog) sulla PAGINA del passo
  // è stato aperto e poi RICHIUSO — che l'utente abbia creato l'entità o solo
  // chiuso, ha capito: si prosegue. Vale per conto/categoria/fornitore/
  // movimento. La transizione aperto→chiuso è tracciata con un ref.
  const prevDialogOpen = React.useRef(false);
  React.useEffect(() => {
    const was = prevDialogOpen.current;
    prevDialogOpen.current = dialogOpen;
    if (!was || dialogOpen) return; // solo aperto→chiuso
    if (!step || step.advance.on !== "dialogClose") return;
    if (!onRoute(pathname, step.route)) return; // dialog di un'altra pagina
    advance();
  }, [dialogOpen, step, pathname, advance]);

  // Avanzamento "leaveRoute" (passo scan): l'utente ha RAGGIUNTO la pagina del
  // passo e poi l'ha lasciata → ha visto, si prosegue da soli (prima era
  // obbligatorio premere «Salta»). Il ref ricorda il passaggio sulla pagina;
  // si azzera al cambio passo.
  const reachedRouteRef = React.useRef<TourStepId | null>(null);
  React.useEffect(() => {
    if (!step || step.advance.on !== "leaveRoute") return;
    if (onRoute(pathname, step.route)) {
      reachedRouteRef.current = step.id;
      return;
    }
    if (reachedRouteRef.current === step.id) {
      reachedRouteRef.current = null;
      advance();
    }
  }, [pathname, step, advance]);

  // …e sempre per "leaveRoute": TOCCARE la CTA della pagina (aprire fotocamera
  // o galleria nella scansione) completa il passo — la fotocamera è un foglio
  // NATIVO, non cambia route né apre un dialog DOM, quindi al ritorno il tour
  // sembrava ignorare l'azione e richiedeva ancora il click (bug segnalato).
  // Listener in capture: parte anche se il click apre subito il picker.
  React.useEffect(() => {
    if (!step || step.advance.on !== "leaveRoute") return;
    if (!onRoute(pathname, step.route)) return;
    const sel = `[data-tour="${step.target}"], [data-tour="${step.target}-alt"]`;
    const onTap = (e: Event) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest(sel)) advance();
    };
    document.addEventListener("click", onTap, true);
    return () => document.removeEventListener("click", onTap, true);
  }, [step, pathname, advance]);

  // Ultimo passo: appena si è nelle Impostazioni compare la richiesta di
  // sistema per le notifiche, senza un nostro «Vuoi le notifiche?» davanti
  // (deciso con l'utente il 7 ottobre). È nel contesto giusto, come chiede
  // Apple: la sezione Notifiche è lì. Un rifiuto si cambia poi dalle
  // impostazioni del telefono.
  React.useEffect(() => {
    if (step?.id !== "notifications" || drawerOpen || termsOpen) return;
    if (!onRoute(pathname, step.route)) return;
    const timer = window.setTimeout(() => {
      void enableNotificationsFromTour(store);
      complete();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [step, pathname, drawerOpen, termsOpen, store, complete]);

  const value = React.useMemo<TourContextValue>(
    () => ({ active: step !== null, startTour }),
    [step, startTour]
  );

  // ---- Calcolo dello spot corrente (puro) ----------------------------------
  let spot: Spot | null = null;
  if (step) {
    const navItem = NAV_ITEMS.find((i) => i.href === step.route);
    const page = navItem ? t(navItem.key) : step.route;

    if (!onRoute(pathname, step.route)) {
      // Fase navigazione: mostra dove cliccare per cambiare pagina.
      if (isMobile && !drawerOpen) {
        spot = {
          key: `${step.id}-menu`,
          target: `[data-tour="nav-menu"]`,
          title: t("onboarding.tour.goto", { page }),
          body: t(
            isNavRight() ? "onboarding.tour.openMenuRight" : "onboarding.tour.openMenu"
          ),
          blocking: false,
          footer: null,
        };
      } else if (isMobile) {
        spot = {
          key: `${step.id}-draweritem`,
          target: `[data-tour="drawer-nav-${step.route}"]`,
          title: t("onboarding.tour.goto", { page }),
          body: t("onboarding.tour.tapHere", { page }),
          blocking: false,
          footer: null,
        };
      } else {
        spot = {
          key: `${step.id}-sideitem`,
          target: `[data-tour="side-nav-${step.route}"]`,
          title: t("onboarding.tour.goto", { page }),
          body: t("onboarding.tour.clickHere", { page }),
          blocking: false,
          footer: null,
        };
      }
    } else if (isMobile && drawerOpen) {
      // 🔴 SEI SULLA PAGINA GIUSTA MA HAI APERTO IL MENU.
      // Prima il tour restava in «fase pagina»: l'anello continuava a puntare
      // il bottone della pagina, che ora sta DIETRO al menu, e il fumetto
      // diceva di toccarlo. Indicava una cosa coperta, ed è il difetto
      // segnalato — «i riquadri rimangono dov'erano indicando cose sbagliate».
      // Qui il tour si accorge del menu e dice l'unica cosa utile: sei già
      // dove devi essere, chiudilo.
      spot = {
        key: `${step.id}-drawer-here`,
        target: `[data-tour="drawer-nav-${step.route}"]`,
        title: t("onboarding.tour.alreadyHere", { page }),
        body: t("onboarding.tour.closeMenu"),
        blocking: false,
        footer: null,
      };
    } else {
      // Fase pagina: evidenzia la CTA.
      const target = `[data-tour="${step.target}"]`;
      const title = t(step.titleKey);
      const body = t(step.bodyKey);
      if (step.id === "transaction") {
        // Dialog aperto → anello sul «Salva» DENTRO il dialog, e solo quando
        // ci si arriva scorrendo: sul telefono il Salva sta sotto il bordo, e
        // il fumetto finiva centrato sopra categoria e fornitore. Chiuso →
        // indica "Nuovo movimento" + «In seguito» per rimandare. Sempre
        // non-bloccante (dialog usabile).
        spot = dialogOpen
          ? {
              key: `${step.id}-save`,
              target: `[data-tour="tx-save"]`,
              title,
              body: "",
              blocking: false,
              footer: null,
              quiet: true,
            }
          : {
              key: `${step.id}-cta`,
              target,
              title,
              body,
              blocking: false,
              footer: (
                <button
                  type="button"
                  onClick={advance}
                  className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium"
                >
                  {t("onboarding.tour.later")}
                </button>
              ),
            };
      } else if (step.id === "scan") {
        // Non-bloccante: la nav resta usabile, così uscire dalla pagina completa
        // il passo da solo (advance "leaveRoute") senza dover premere «Salta».
        spot = {
          key: `${step.id}-cta`,
          target,
          title,
          body,
          blocking: false,
          footer: (
            <>
              <button
                type="button"
                onClick={advance}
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
          ),
        };
      } else if (step.id === "notifications") {
        // Arrivati nelle Impostazioni chiede direttamente il sistema (effetto
        // qui sopra): niente fumetto nostro davanti.
        spot = null;
      } else if (dialogOpen) {
        // Conto/categoria/fornitore: se l'utente apre il dialog, non ingombrarlo.
        spot = null;
      } else {
        // Conto/categoria/fornitore: SOLA evidenziazione della CTA. Nessun
        // bottone «Avanti»: il passo avanza da solo alla CHIUSURA del dialog
        // di creazione (vedi effetto dialogClose sopra). Non-bloccante:
        // l'app resta usabile attorno al coach-mark.
        spot = {
          key: `${step.id}-cta`,
          target,
          title,
          body,
          blocking: false,
          footer: null,
        };
      }
    }
  }

  if (termsOpen) spot = null;
  // Una finestra aperta (un «Nuovo conto», un «Nuovo movimento») mentre il
  // fumetto indica il menu: il fumetto le finiva sopra e copriva il titolo
  // (7 ottobre). Resta solo l'anello sul «Salva» del movimento.
  if (dialogOpen && !spot?.quiet) spot = null;

  return (
    <TourContext.Provider value={value}>
      {children}
      {spot ? (
        // NIENTE key per-spot: la CoachMark resta montata quando cambia lo
        // spot e anello/freccia/fumetto SCIVOLANO sul nuovo target (transizioni
        // CSS in coach-mark.tsx) invece di smontare/rimontare a scatti.
        <CoachMark
          targetSelector={spot.target}
          title={spot.title}
          body={spot.body}
          blocking={spot.blocking}
          footer={spot.footer}
          // Il bersaglio può stare in fondo al menu che scorre (sul Duo
          // chiuso «Impostazioni» restava sotto il bordo): lo si porta in
          // vista. Non il «Salva», che si raggiunge compilando.
          reveal={!spot.quiet}
          quiet={spot.quiet}
        />
      ) : null}
    </TourContext.Provider>
  );
}
