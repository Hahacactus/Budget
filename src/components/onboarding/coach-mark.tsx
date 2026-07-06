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
