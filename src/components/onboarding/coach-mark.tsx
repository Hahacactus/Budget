"use client";

// =============================================================================
// coach-mark.tsx — overlay spotlight "da gioco" + fumetto (presentazione pura).
// =============================================================================
// Evidenzia l'elemento [data-tour="..."] con: un dim LEGGERO attorno (solo in
// modalità `blocking`), un ANELLO che pulsa (ring + effetto ping) e una FRECCIA
// che rimbalza puntata sul target, più un fumetto con l'istruzione.
//  - blocking=true  → dim leggero attorno al buco; solo il target è cliccabile.
//  - blocking=false → nessun dim: pura evidenziazione (per non bloccare un dialog
//    che si aprirà, es. "Nuovo movimento").
// Traccia il target di continuo (rAF) così l'anello segue elementi che si
// muovono (drawer che scorre, cambi pagina). Se il target non si vede — fuori
// schermo, o nascosto dal bordo di un contenitore che scorre — fumetto
// centrato senza anello; con `reveal` il target si porta prima in vista.
// z-[55]: sopra il drawer mobile (z-50), sotto l'AppLockGate (z-100).
// =============================================================================

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp } from "lucide-react";
import { revealInScrollers, scrolls } from "@/lib/utils";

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
  footer?: React.ReactNode;
  /** true (default): dim leggero attorno, solo il target cliccabile. false: nessun dim. */
  blocking?: boolean;
  /** true (default): anello animate-ping. false: solo anello fermo — il ping
   *  scala ×2 e su target LARGHI (sezioni intere, tour Investimenti) invadeva
   *  tutto lo schermo. */
  pulse?: boolean;
  /** true: anche il BUCO è coperto (nessun click sul target). Per i tour
   *  "walkthrough" (Investimenti): cliccare la CTA evidenziata apriva un
   *  dialog SOTTO l'overlay (z-50 < z-55) e sembrava tutto rotto. Con lo
   *  scudo la pagina resta ferma e si naviga solo con Avanti/Indietro. */
  shield?: boolean;
  /** true: un target fuori vista (in fondo al menu che scorre, sotto la
   *  pagina) si porta in vista una volta, all'arrivo. */
  reveal?: boolean;
  /** true: solo anello e freccia, e solo mentre il target si vede — niente
   *  fumetto, nemmeno centrato. Per il «Salva» in fondo al movimento: ci si
   *  arriva compilando dall'alto, e il fumetto centrato copriva categoria e
   *  fornitore. */
  quiet?: boolean;
  /** deprecati (uscita rimossa) — mantenuti opzionali per compatibilità. */
  onExit?: () => void;
  exitLabel?: string;
}

const PADDING = 8;
const TOOLTIP_W = 300;
const SAFE_MAX_W =
  "calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right))";
const ARROW = 30;

// Transizione dolce di posizione/dimensione: quando lo spot passa da un
// target all'altro (voce di menu → CTA della pagina) anello, freccia e
// fumetto SCIVOLANO invece di saltare (su telefono il salto era scattoso).
// Solo top/left/width/height: non tocca transform (usato da animate-bounce).
const GLIDE =
  "top 220ms cubic-bezier(0.22, 0.9, 0.35, 1), left 220ms cubic-bezier(0.22, 0.9, 0.35, 1), width 220ms cubic-bezier(0.22, 0.9, 0.35, 1), height 220ms cubic-bezier(0.22, 0.9, 0.35, 1)";

/** Il rettangolo del target che si VEDE: tagliato dallo schermo e dai
 *  contenitori che scorrono. Senza il taglio, la voce «Impostazioni» scorsa
 *  sotto il fondo del menu risultava a schermo, e l'anello finiva sulla riga
 *  del tema che le sta sopra. null se non se ne vede niente. */
function visibleRect(el: HTMLElement): Rect | null {
  const r = el.getBoundingClientRect();
  let top = Math.max(r.top, 0);
  let bottom = Math.min(r.bottom, window.innerHeight);
  const left = Math.max(r.left, 0);
  const right = Math.min(r.right, window.innerWidth);
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
    if (!scrolls(a)) continue;
    const view = a.getBoundingClientRect().top + a.clientTop;
    top = Math.max(top, view);
    bottom = Math.min(bottom, view + a.clientHeight);
  }
  if (bottom - top < 1 || right - left < 1) return null;
  return { top, left, width: right - left, height: bottom - top };
}

/** Porta il target in vista: prima dentro i contenitori che scorrono (il
 *  menu, la barra laterale), poi la pagina. A mano, contenitore per
 *  contenitore: `scrollIntoView` su iOS sposta anche gli antenati e fa
 *  saltare la pagina. */
function bringIntoView(el: HTMLElement): void {
  revealInScrollers(el);
  const r = el.getBoundingClientRect();
  if (r.top < 0 || r.bottom > window.innerHeight)
    window.scrollBy({ top: r.top + r.height / 2 - window.innerHeight / 2, behavior: "smooth" });
}

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
  );
}

export function CoachMark({
  targetSelector,
  title,
  body,
  footer,
  blocking = true,
  pulse = true,
  shield = false,
  reveal = false,
  quiet = false,
}: CoachMarkProps) {
  const [rect, setRect] = React.useState<Rect | null>(null);
  const [mounted, setMounted] = React.useState(false);
  // Altezza REALE del fumetto: i testi lunghi (tour Investimenti) sforavano il
  // fondo dello schermo e i bottoni diventavano incliccabili. Si misura e si
  // clampa la posizione dentro la viewport.
  const tipRef = React.useRef<HTMLDivElement>(null);
  const [tipH, setTipH] = React.useState(176);

  React.useEffect(() => setMounted(true), []);

  React.useLayoutEffect(() => {
    const el = tipRef.current;
    if (el && el.offsetHeight > 0) setTipH(el.offsetHeight);
    // l'altezza dipende dal CONTENUTO del fumetto (footer incluso).
  }, [title, body, footer]);

  // Tracciamento continuo: il target può muoversi (drawer che scorre, cambi
  // pagina). rAF rimisura ogni frame e azzera quando esce dalla vista.
  React.useEffect(() => {
    let raf = 0;
    let stopped = false;
    let revealed = !reveal;
    const loop = () => {
      if (stopped) return;
      const el = document.querySelector(targetSelector) as HTMLElement | null;
      if (el && !revealed && el.offsetHeight > 0) {
        // Una volta sola: poi l'utente scorre dove vuole.
        revealed = true;
        bringIntoView(el);
      }
      const next = el ? visibleRect(el) : null;
      setRect((prev) => (sameRect(prev, next) ? prev : next));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
  }, [targetSelector, reveal]);

  if (!mounted || (quiet && !rect)) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const holeTop = rect ? rect.top - PADDING : 0;
  const holeLeft = rect ? rect.left - PADDING : 0;
  const holeW = rect ? rect.width + PADDING * 2 : 0;
  const holeH = rect ? rect.height + PADDING * 2 : 0;
  const holeBox: React.CSSProperties = {
    top: holeTop,
    left: holeLeft,
    width: holeW,
    height: holeH,
    transition: GLIDE,
  };

  const arrowAbove = holeTop - ARROW - 2 > 8;
  const arrowStyle: React.CSSProperties = {
    position: "fixed",
    left: Math.min(Math.max(8, holeLeft + holeW / 2 - ARROW / 2), vw - ARROW - 8),
    top: arrowAbove ? holeTop - ARROW - 2 : holeTop + holeH + 2,
    transition: GLIDE,
  };
  const ArrowIcon = arrowAbove ? ArrowDown : ArrowUp;

  const tooltipStyle: React.CSSProperties = rect
    ? (() => {
        // Sotto il target se c'entra TUTTO il fumetto (altezza misurata),
        // sennò sopra; in ogni caso CLAMP dentro la viewport: i bottoni del
        // footer devono restare sempre raggiungibili.
        const below = holeTop + holeH + ARROW + 8;
        let top =
          below + tipH + 12 <= vh ? below : holeTop - ARROW - tipH - 8;
        top = Math.min(Math.max(12, top), Math.max(12, vh - tipH - 12));
        // In orizzontale la Dynamic Island sta di lato, e sull'iPhone Duo la
        // barra del sistema occupa ~84 pt a destra: il fumetto resta dentro
        // le safe area laterali. `clamp()` in CSS perché gli inset li conosce
        // solo `env()`; se lo spazio non basta vince il bordo sinistro.
        const left = `clamp(calc(env(safe-area-inset-left) + 12px), ${holeLeft}px, calc(100vw - env(safe-area-inset-right) - ${TOOLTIP_W + 12}px))`;
        return {
          position: "fixed",
          top,
          left,
          width: TOOLTIP_W,
          maxWidth: SAFE_MAX_W,
          transition: GLIDE,
        };
      })()
    : {
        position: "fixed",
        top: "50%",
        left: "calc(50% + (env(safe-area-inset-left) - env(safe-area-inset-right)) / 2)",
        transform: "translate(-50%,-50%)",
        width: TOOLTIP_W,
        maxWidth: SAFE_MAX_W,
      };

  return createPortal(
    <div className="fixed inset-0 z-[55] pointer-events-none" aria-live="polite">
      {/* Dim LEGGERO (solo in modalità blocking). */}
      {blocking && rect ? (
        <>
          <div
            className="fixed bg-black/25 pointer-events-auto"
            style={{ top: 0, left: 0, right: 0, height: Math.max(0, holeTop) }}
          />
          <div
            className="fixed bg-black/25 pointer-events-auto"
            style={{ top: holeTop + holeH, left: 0, right: 0, bottom: 0 }}
          />
          <div
            className="fixed bg-black/25 pointer-events-auto"
            style={{ top: holeTop, left: 0, width: Math.max(0, holeLeft), height: holeH }}
          />
          <div
            className="fixed bg-black/25 pointer-events-auto"
            style={{ top: holeTop, left: holeLeft + holeW, right: 0, height: holeH }}
          />
        </>
      ) : null}
      {blocking && !rect ? (
        <div className="fixed inset-0 bg-black/25 pointer-events-auto" />
      ) : null}
      {/* Scudo sul buco: il target resta visibile ma NON cliccabile. */}
      {blocking && shield && rect ? (
        <div className="fixed pointer-events-auto" style={holeBox} />
      ) : null}

      {/* Anello che pulsa + freccia che rimbalza sul target. */}
      {rect ? (
        <>
          {pulse ? (
            <div
              className="fixed rounded-xl ring-4 ring-primary/60 animate-ping pointer-events-none"
              style={holeBox}
            />
          ) : null}
          <div
            className="fixed rounded-xl ring-2 ring-primary shadow-[0_0_0_9999px_rgba(0,0,0,0)] pointer-events-none"
            style={holeBox}
          />
          <div
            className="fixed animate-bounce text-primary drop-shadow-md pointer-events-none"
            style={arrowStyle}
            aria-hidden
          >
            <ArrowIcon size={ARROW} strokeWidth={3} />
          </div>
        </>
      ) : null}

      {/* Fumetto: contenitore non-bloccante, solo il footer è cliccabile. */}
      {quiet ? null : (
        <div
          ref={tipRef}
          className="rounded-2xl bg-card text-card-foreground shadow-soft-lg border border-border/60 p-4 pointer-events-none"
          style={tooltipStyle}
        >
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{body}</p>
          {footer ? (
            <div className="mt-4 flex items-center justify-end gap-2 pointer-events-auto">
              {footer}
            </div>
          ) : null}
        </div>
      )}
    </div>,
    document.body
  );
}
