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
  /** «Passo 2 di 4», sopra il titolo. */
  progress?: string;
  /** deprecati (uscita rimossa) — mantenuti opzionali per compatibilità. */
  onExit?: () => void;
  exitLabel?: string;
}

const PADDING = 8;
const TOOLTIP_W = 300;
const SAFE_MAX_W =
  "calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right))";
const ARROW = 30;

// =============================================================================
// Movimento. Prima anello e fumetto scivolavano con transizioni CSS su
// top/left, ma il bersaglio si rimisura a ogni fotogramma: la transizione
// ripartiva sessanta volte al secondo, inseguiva in ritardo e arrivava a
// scatti; fra un passo e l'altro, col bersaglio sparito un istante, tutto si
// smontava e ricompariva altrove («si teletrasporta»). Ora il moto lo calcola
// il ciclo qui sotto e lo scrive direttamente sugli elementi (transform),
// senza ridisegnare React:
//  - un SALTO (bersaglio nuovo, fumetto che passa sopra) si percorre con
//    partenza e arrivo dolci, verso la posizione VIVA del bersaglio;
//  - i piccoli spostamenti continui (la pagina che scorre, la finestra che si
//    apre) si seguono subito, senza ritardo;
//  - bersaglio sparito: l'anello resta dov'era e sfuma, poi riparte da lì.
// =============================================================================

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Oltre questo spostamento in un fotogramma è un salto, non un moto continuo. */
const JUMP = 48;

function isJump(a: Box, b: Box): boolean {
  return (
    Math.abs(a.x - b.x) > JUMP ||
    Math.abs(a.y - b.y) > JUMP ||
    Math.abs(a.w - b.w) > JUMP / 2 ||
    Math.abs(a.h - b.h) > JUMP / 2
  );
}

function apart(a: Box, b: Box): boolean {
  return (
    Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1 || Math.abs(a.w - b.w) > 1 || Math.abs(a.h - b.h) > 1
  );
}

/** Lenta a partire, lenta ad arrivare. */
function ease(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Porta ciò che si vede verso il bersaglio: vedi il commento sopra. */
class Follower {
  shown: Box | null;
  private goal: Box | null = null;
  private tween: { from: Box; start: number; dur: number } | null = null;

  constructor(start: Box | null) {
    this.shown = start;
  }

  step(goal: Box, now: number, still: boolean): Box {
    const prev = this.goal;
    this.goal = goal;
    if (!this.shown || still) {
      this.tween = null;
      return (this.shown = goal);
    }
    if ((!prev || isJump(prev, goal)) && apart(this.shown, goal)) {
      const d = Math.hypot(goal.x - this.shown.x, goal.y - this.shown.y, goal.w - this.shown.w);
      this.tween = { from: this.shown, start: now, dur: 300 + Math.min(d, 900) * 0.3 };
    }
    if (!this.tween) return (this.shown = goal);
    const k = Math.min(1, (now - this.tween.start) / this.tween.dur);
    const e = ease(k);
    const f = this.tween.from;
    if (k >= 1) this.tween = null;
    return (this.shown = {
      x: f.x + (goal.x - f.x) * e,
      y: f.y + (goal.y - f.y) * e,
      w: f.w + (goal.w - f.w) * e,
      h: f.h + (goal.h - f.h) * e,
    });
  }

  /** Bersaglio sparito: si resta dove si è, e al ritorno è un salto. */
  pause(): void {
    this.goal = null;
    this.tween = null;
  }
}

// Dove stavano anello e fumetto un attimo fa: fra un passo e l'altro la
// CoachMark può smontarsi (pagina che cambia, finestra aperta) e la nuova
// riparte da lì invece di comparire dal nulla.
let last: { hole: Box | null; tip: Box | null; at: number } = { hole: null, tip: null, at: 0 };
const MEMORY_MS = 1500;

const place = (el: HTMLElement | null, b: Box) => {
  if (!el) return;
  el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
  el.style.width = `${Math.max(0, b.w)}px`;
  el.style.height = `${Math.max(0, b.h)}px`;
};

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
  progress,
}: CoachMarkProps) {
  const [mounted, setMounted] = React.useState(false);
  const [arrowAbove, setArrowAbove] = React.useState(true);
  // Elementi mossi dal ciclo: React li disegna una volta, il moto lo scrive
  // il ciclo direttamente su transform e misure.
  const ringsRef = React.useRef<HTMLDivElement>(null);
  const pingRef = React.useRef<HTMLDivElement>(null);
  const ringRef = React.useRef<HTMLDivElement>(null);
  const arrowRef = React.useRef<HTMLDivElement>(null);
  const shieldRef = React.useRef<HTMLDivElement>(null);
  const dimRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const fullDimRef = React.useRef<HTMLDivElement>(null);
  // Il fumetto: si misura dal vivo (i testi lunghi sforavano il fondo dello
  // schermo e i bottoni diventavano incliccabili) e resta dentro lo schermo.
  const tipRef = React.useRef<HTMLDivElement>(null);
  // Safe area laterali in pixel: `env()` lo sa solo il CSS.
  const insetRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => setMounted(true), []);

  React.useLayoutEffect(() => {
    if (!mounted) return;
    const fresh = performance.now() - last.at < MEMORY_MS;
    const hole = new Follower(fresh ? last.hole : null);
    const tip = new Follower(fresh ? last.tip : null);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let revealed = !reveal;
    let above = true;
    let raf = 0;

    const frame = () => {
      const now = performance.now();
      // Prima tutte le letture, poi le scritture: una sola misura per fotogramma.
      const el = document.querySelector(targetSelector) as HTMLElement | null;
      if (el && !revealed && el.offsetHeight > 0) {
        // Una volta sola: poi l'utente scorre dove vuole.
        revealed = true;
        bringIntoView(el);
      }
      const r = el ? visibleRect(el) : null;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tipEl = tipRef.current;
      const tipH = tipEl?.offsetHeight ?? 176;
      const tipW = tipEl?.offsetWidth ?? TOOLTIP_W;
      const inset = insetRef.current ? getComputedStyle(insetRef.current) : null;
      const sl = inset ? parseFloat(inset.paddingLeft) || 0 : 0;
      const sr = inset ? parseFloat(inset.paddingRight) || 0 : 0;

      const goal: Box | null = r
        ? { x: r.left - PADDING, y: r.top - PADDING, w: r.width + PADDING * 2, h: r.height + PADDING * 2 }
        : null;
      if (goal) hole.step(goal, now, still);
      else hole.pause();
      const h = hole.shown;

      // Il fumetto: sotto il bersaglio se c'entra tutto, sennò sopra, e
      // sempre dentro lo schermo e le safe area laterali (Dynamic Island in
      // orizzontale, barra del Duo a destra); se lo spazio non basta vince il
      // bordo sinistro. Senza bersaglio, al centro. Si calcola dal bersaglio
      // vero, non dall'anello in viaggio, così fa un viaggio solo.
      let tipGoal: Box;
      if (goal) {
        const below = goal.y + goal.h + ARROW + 8;
        let y = below + tipH + 12 <= vh ? below : goal.y - ARROW - tipH - 8;
        y = Math.min(Math.max(12, y), Math.max(12, vh - tipH - 12));
        const x = Math.max(sl + 12, Math.min(goal.x, vw - sr - tipW - 12));
        tipGoal = { x, y, w: 0, h: 0 };
      } else {
        tipGoal = { x: sl + (vw - sl - sr - tipW) / 2, y: (vh - tipH) / 2, w: 0, h: 0 };
      }
      const tp = tip.step(tipGoal, now, still);
      last = { hole: h, tip: tp, at: now };

      // Scritture.
      const on = !!goal && !!h;
      if (h) {
        place(pingRef.current, h);
        place(ringRef.current, h);
        place(shieldRef.current, h);
        const up = h.y - ARROW - 2 > 8;
        if (up !== above) {
          above = up;
          setArrowAbove(up);
        }
        const ax = Math.min(Math.max(8, h.x + h.w / 2 - ARROW / 2), vw - ARROW - 8);
        const ay = up ? h.y - ARROW - 2 : h.y + h.h + 2;
        if (arrowRef.current) arrowRef.current.style.transform = `translate3d(${ax}px, ${ay}px, 0)`;
        const [top, bottom, left, right] = dimRefs.current;
        place(top, { x: 0, y: 0, w: vw, h: Math.max(0, h.y) });
        place(bottom, { x: 0, y: h.y + h.h, w: vw, h: vh - h.y - h.h });
        place(left, { x: 0, y: h.y, w: Math.max(0, h.x), h: h.h });
        place(right, { x: h.x + h.w, y: h.y, w: vw - h.x - h.w, h: h.h });
      }
      if (ringsRef.current) ringsRef.current.style.opacity = on ? "1" : "0";
      for (const d of dimRefs.current) if (d) d.style.pointerEvents = on && blocking ? "auto" : "none";
      if (shieldRef.current) shieldRef.current.style.pointerEvents = on ? "auto" : "none";
      if (fullDimRef.current) {
        const full = blocking && !on && !quiet;
        fullDimRef.current.style.opacity = full ? "1" : "0";
        fullDimRef.current.style.pointerEvents = full ? "auto" : "none";
      }
      if (tipEl) tipEl.style.transform = `translate3d(${tp.x}px, ${tp.y}px, 0)`;

      raf = requestAnimationFrame(frame);
    };
    // Il primo fotogramma subito, prima che il browser dipinga: niente
    // anello fermo nell'angolo per un istante.
    frame();
    return () => cancelAnimationFrame(raf);
  }, [mounted, targetSelector, reveal, blocking, quiet]);

  if (!mounted) return null;

  const box = "fixed left-0 top-0 will-change-transform";
  const fade = { transition: "opacity 180ms ease-out", opacity: 0 } as const;
  const ArrowIcon = arrowAbove ? ArrowDown : ArrowUp;

  return createPortal(
    <div className="fixed inset-0 z-[55] pointer-events-none" aria-live="polite">
      <div
        ref={insetRef}
        aria-hidden
        className="invisible fixed"
        style={{ paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}
      />
      {blocking ? (
        <>
          {/* Dim LEGGERO attorno al buco: solo il target resta cliccabile. */}
          <div ref={fullDimRef} className="fixed inset-0 bg-black/25" style={fade} />
          <div ref={ringsRef} style={fade}>
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                ref={(d) => {
                  dimRefs.current[i] = d;
                }}
                className={box + " bg-black/25"}
              />
            ))}
            {/* Scudo sul buco: il target resta visibile ma NON cliccabile. */}
            {shield ? <div ref={shieldRef} className={box} /> : null}
            <Rings pulse={pulse} pingRef={pingRef} ringRef={ringRef} arrowRef={arrowRef} Icon={ArrowIcon} />
          </div>
        </>
      ) : (
        <div ref={ringsRef} style={fade}>
          <Rings pulse={pulse} pingRef={pingRef} ringRef={ringRef} arrowRef={arrowRef} Icon={ArrowIcon} />
        </div>
      )}

      {/* Fumetto: contenitore non-bloccante, solo il footer è cliccabile. */}
      {quiet ? null : (
        <div
          ref={tipRef}
          className={box + " rounded-2xl bg-card text-card-foreground shadow-soft-lg border-2 border-primary/50 p-4 pointer-events-none"}
          style={{ width: TOOLTIP_W, maxWidth: SAFE_MAX_W }}
        >
          {/* Testo grande e scuro: in grigio piccolo non lo leggeva nessuno
              (4 novembre). */}
          {progress ? <p className="text-xs font-semibold text-primary">{progress}</p> : null}
          <p className="text-base font-semibold leading-snug">{title}</p>
          {body ? <p className="mt-1 text-[15px] leading-snug text-card-foreground/90">{body}</p> : null}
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

/** Anello che pulsa, anello fermo e freccia che rimbalza. Il moto sta sul
 *  contenitore, ping e rimbalzo sull'elemento dentro: tutti e due usano
 *  `transform` e non devono pestarsi. */
function Rings({
  pulse,
  pingRef,
  ringRef,
  arrowRef,
  Icon,
}: {
  pulse: boolean;
  pingRef: React.RefObject<HTMLDivElement>;
  ringRef: React.RefObject<HTMLDivElement>;
  arrowRef: React.RefObject<HTMLDivElement>;
  Icon: typeof ArrowDown;
}) {
  const box = "fixed left-0 top-0 will-change-transform pointer-events-none";
  return (
    <>
      {pulse ? (
        <div ref={pingRef} className={box}>
          <div className="h-full w-full rounded-xl ring-4 ring-primary/60 animate-ping" />
        </div>
      ) : null}
      <div ref={ringRef} className={box + " rounded-xl ring-2 ring-primary"} />
      <div ref={arrowRef} className={box} aria-hidden>
        <div className="animate-bounce text-primary drop-shadow-md">
          <Icon size={ARROW} strokeWidth={3} />
        </div>
      </div>
    </>
  );
}
