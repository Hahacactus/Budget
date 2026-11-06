"use client";

// =============================================================================
// tour-provider.tsx — tour guidato "da gioco": mostra i CLICK per navigare.
// =============================================================================
// Montato nel layout (main). NON teletrasporta più: guida l'utente a
//  - aprire il menu (mobile) → toccare la voce → arrivare sulla pagina,
//  - oppure cliccare la voce nella sidebar (desktop),
// e poi evidenzia la CTA della pagina. Il menu si insegna al primo passo; dal
// secondo l'app porta da sola alla pagina (MENU_OGNI_PASSO). Lo "spot" corrente è una funzione pura di
// (passo, pathname, mobile?, drawer aperto?): appena l'utente naviga davvero, lo
// spot passa da "voce di menu" a "CTA della pagina". I passi conto/categoria/
// fornitore/movimento avanzano DA SOLI quando il dialog "aggiungi" viene chiuso
// (creazione fatta o annullata). Nessun bottone di uscita (tutorial
// obbligatorio); ripresa da flag per-utente; auto-completa chi ha già movimenti.
// Finito il tutorial, la richiesta di sistema per le notifiche.
// =============================================================================

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n/locale-context";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import {
  TOUR_STEPS,
  initialStepId,
  nextStepId,
  stepById,
  TOUR_TX_DEMO,
  type TourStepId,
  type TourStep,
  type TourTxDemo,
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
import { byName as sortByName } from "@/lib/utils";

// Il tutorial era troppo lungo: aprire il menu e toccare la voce a ogni passo
// raddoppiava i fumetti. Ora si insegna una volta, al primo passo, e poi l'app
// cambia pagina da sola (scelta dell'utente, 4 novembre 2026, «da provare»).
// `true` rimette il menu a ogni passo, come prima.
const MENU_OGNI_PASSO = false;

// Davanti a «Nuovo conto» la gente non sapeva cosa fare: si aspettava di
// essere guidata. Ora il tutorial compila da solo, con calma, conto, categoria,
// fornitore e il primo movimento, e poi dice quale bottone premere (scelta
// dell'utente, 4 novembre). Il movimento resta, con una nota che dice che è
// un esempio.
const TYPE_MS = 110;
const START_MS = 600;
const PICK_MS = 700;
const DEMO_AMOUNT = "1.99";
const OPEN_DIALOG = '[role="dialog"][data-state="open"]';

const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Un nome libero: «Carta», poi «Carta 2»… (i fornitori hanno il nome unico,
 *  e rivedendo il tutorial gli esempi ci sono già). */
function freeName(base: string, taken: ReadonlyArray<{ name: string }>): string {
  const used = new Set(taken.map((x) => x.name.trim().toLowerCase()));
  for (let n = 1; ; n++) {
    const name = n === 1 ? base : `${base} ${n}`;
    if (!used.has(name.toLowerCase())) return name;
  }
}

/** Scrive come una persona, una lettera alla volta, dal setter nativo: così
 *  React vede l'`input` e aggiorna il suo stato. Si ferma se la finestra
 *  si chiude. */
async function typeInto(
  el: HTMLInputElement | HTMLTextAreaElement,
  text: string,
  alive: () => boolean
): Promise<boolean> {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const set = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  for (let i = 1; i <= text.length; i++) {
    if (!alive() || !el.isConnected) return false;
    set?.call(el, text.slice(0, i));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    await sleep(TYPE_MS);
  }
  return true;
}

function field(selector: string): HTMLInputElement | HTMLTextAreaElement | null {
  return document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `${OPEN_DIALOG} ${selector}`
  );
}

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
  /** «Passo 2 di 4»: un tutorial che dice quanto manca sembra più corto. */
  progress?: string;
  /** Sta sopra una finestra aperta (il bottone da premere dopo l'esempio). */
  overDialog?: boolean;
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
  const router = useRouter();
  const store = useStore();
  const storeRef = React.useRef(store);
  storeRef.current = store;
  const t = useT();
  const tRef = React.useRef(t);
  tRef.current = t;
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
    const next = stepId ? nextStepId(stepId) : null;
    setStepId(next);
    void setTutorialStep(next);
    if (next !== null) return;
    void setTutorialCompleted();
    // Tutorial finito: la richiesta di sistema per le notifiche, subito, senza
    // dover andare nelle Impostazioni (scelta dell'utente, 4 novembre). Dopo
    // che la finestra appena chiusa è sparita.
    window.setTimeout(() => void enableNotificationsFromTour(storeRef.current), 600);
  }, [stepId]);

  // Dal secondo passo l'app porta da sola alla pagina: una volta per passo,
  // all'inizio. Se poi l'utente se ne va, tornano le indicazioni del menu.
  const autoNavDone = React.useRef<TourStepId | null>(null);
  const [navigating, setNavigating] = React.useState<TourStepId | null>(null);
  React.useEffect(() => {
    if (MENU_OGNI_PASSO || !stepId || stepId === TOUR_STEPS[0].id) return;
    if (autoNavDone.current === stepId) return;
    autoNavDone.current = stepId;
    const route = stepById(stepId).route;
    if (onRoute(pathname, route)) return;
    setNavigating(stepId);
    // Il tempo di vedere chiudersi la finestra del passo prima.
    window.setTimeout(() => router.push(route), 400);
    // Solo al cambio di passo: `pathname` letto e basta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepId, router]);
  React.useEffect(() => {
    if (navigating && stepId && onRoute(pathname, stepById(stepId).route)) setNavigating(null);
  }, [navigating, stepId, pathname]);

  // Riempimento dell'esempio (più sotto): rivedendo il tutorial si riparte.
  const demoRun = React.useRef<TourStepId | null>(null);
  const demoNames = React.useRef<{ account?: string; category?: string; vendor?: string }>({});
  const startTour = React.useCallback(() => {
    autoNavDone.current = null;
    demoRun.current = null;
    demoNames.current = {};
    void (async () => {
      await resetTutorial();
      setStepId(TOUR_STEPS[0].id);
      void setTutorialStep(TOUR_STEPS[0].id);
    })();
  }, []);

  const step: TourStep | null = stepId ? stepById(stepId) : null;

  // ---- L'esempio compilato da solo ------------------------------------------
  // Aperta la finestra del passo, dopo un attimo si scrive il nome (o si
  // sceglie tutto il movimento); finito, il fumetto indica il bottone.
  const [filled, setFilled] = React.useState<{ step: TourStepId; label: string } | null>(null);
  React.useEffect(() => {
    if (!step || !dialogOpen || termsOpen || !onRoute(pathname, step.route)) return;
    if (demoRun.current === step.id) return;
    demoRun.current = step.id;
    let alive = true;
    const live = () => alive;
    void (async () => {
      await sleep(START_MS);
      if (!alive) return;
      const s = storeRef.current;
      const t = tRef.current;
      const create = (sel: string) =>
        document.querySelector(`${OPEN_DIALOG} ${sel}`)?.textContent?.trim() ?? "";
      if (step.id === "transaction") {
        if (!field("#amount")) {
          demoRun.current = null; // non è la finestra del movimento: si riprova
          return;
        }
        const n = demoNames.current;
        const byName = <T extends { id: string; name: string }>(list: T[], name: string) =>
          list.find((x) => x.name === name)?.id;
        const picks: TourTxDemo[] = [
          { accountId: byName(s.accounts, n.account ?? t("onboarding.demo.account")) },
          {
            // Se la categoria d'esempio non c'è (finestra chiusa senza
            // salvare), una qualsiasi di uscita: il movimento la vuole.
            categoryId:
              byName(s.categories, n.category ?? t("onboarding.demo.category")) ??
              s.categories.filter((c) => c.kind === "expense").sort(sortByName)[0]?.id,
          },
          { vendorId: byName(s.vendors, n.vendor ?? t("onboarding.demo.vendor")) },
        ];
        for (const pick of picks) {
          if (!alive) return;
          if (Object.values(pick)[0]) {
            window.dispatchEvent(new CustomEvent<TourTxDemo>(TOUR_TX_DEMO, { detail: pick }));
            await sleep(PICK_MS);
          }
        }
        const amount = field("#amount");
        if (!amount || !(await typeInto(amount, DEMO_AMOUNT, live))) return;
        const notes = field("#notes");
        if (notes && !notes.value) await typeInto(notes, t("onboarding.demo.note"), live);
        if (alive) setFilled({ step: step.id, label: create('[data-tour="tx-save"]') });
        return;
      }
      const input = field('[data-tour="fill-name"]');
      if (!input) {
        demoRun.current = null;
        return;
      }
      // Una finestra di modifica ha già il nome: niente esempio.
      if (input.value) return;
      const [key, list] =
        step.id === "accounts"
          ? (["account", s.accounts] as const)
          : step.id === "categories"
            ? (["category", s.categories] as const)
            : (["vendor", s.vendors] as const);
      const name = freeName(t(`onboarding.demo.${key}`), list);
      demoNames.current[key] = name;
      if (!(await typeInto(input, name, live))) return;
      // Il conto d'esempio è blu: l'app prende il colore del conto scelto, e
      // l'arancio proposto di solito non piaceva (4 novembre).
      const blue = document.querySelector<HTMLElement>(`${OPEN_DIALOG} [data-tour="fill-color"]`);
      if (blue && alive) {
        await sleep(PICK_MS / 2);
        blue.click();
      }
      if (alive) setFilled({ step: step.id, label: create('[data-tour="dialog-create"]') });
    })();
    return () => {
      alive = false;
    };
  }, [step, dialogOpen, termsOpen, pathname]);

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

  const value = React.useMemo<TourContextValue>(
    () => ({ active: step !== null, startTour }),
    [step, startTour]
  );

  // ---- Calcolo dello spot corrente (puro) ----------------------------------
  let spot: Spot | null = null;
  const createSpot = (target: string): Spot => ({
    key: `${step?.id}-create`,
    target,
    title: t("onboarding.tour.pressCreate", { label: filled?.label ?? "" }),
    body: t("onboarding.tour.demoBody"),
    blocking: false,
    footer: null,
    overDialog: true,
  });
  if (step) {
    const navItem = NAV_ITEMS.find((i) => i.href === step.route);
    const page = navItem ? t(navItem.key) : step.route;

    if (navigating === step.id && !onRoute(pathname, step.route)) {
      // L'app sta cambiando pagina da sola: niente indicazioni del menu.
      spot = null;
    } else if (!onRoute(pathname, step.route)) {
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
          ? filled?.step === step.id
            ? createSpot(`[data-tour="tx-save"]`)
            : {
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
      } else if (dialogOpen) {
        // Conto/categoria/fornitore: finché si compila l'esempio niente
        // fumetto; poi indica il bottone che crea.
        spot =
          filled?.step === step.id
            ? createSpot(`${OPEN_DIALOG} [data-tour="dialog-create"]`)
            : null;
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

  if (spot && step) {
    spot.progress = t("onboarding.tour.progress", {
      n: TOUR_STEPS.findIndex((s) => s.id === step.id) + 1,
      total: TOUR_STEPS.length,
    });
  }
  if (termsOpen) spot = null;
  // Una finestra aperta (un «Nuovo conto», un «Nuovo movimento») mentre il
  // fumetto indica il menu: il fumetto le finiva sopra e copriva il titolo
  // (7 ottobre). Resta solo l'anello sul «Salva» del movimento.
  if (dialogOpen && !spot?.quiet && !spot?.overDialog) spot = null;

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
          progress={spot.progress}
        />
      ) : null}
    </TourContext.Provider>
  );
}
