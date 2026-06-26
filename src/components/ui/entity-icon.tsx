"use client";

import * as React from "react";
import { ArrowUpRight, ArrowDownRight, Store } from "lucide-react";
import { pickColor } from "@/components/charts/colors";
import { getIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import type { TransactionKind } from "@/lib/types";

// =============================================================================
// EntityIcon — icona di una categoria/fornitore in una tessera col suo colore.
// SENZA icona scelta la visualizzazione resta quella storica: freccia su/giù
// (entrata/uscita) per le CATEGORIE, icona negozio per i FORNITORI — niente
// iniziale del nome. CON un'icona custom su una categoria, la freccia passa in
// alto a sinistra come badge (così il tipo entrata/uscita resta sempre indicato).
// =============================================================================

const SIZES = {
  sm: {
    tile: "h-7 w-7 rounded-lg",
    icon: "h-4 w-4",
    badge: "h-3 w-3 -top-1 -left-1",
    badgeIcon: "h-2 w-2",
  },
  md: {
    tile: "h-9 w-9 rounded-xl",
    icon: "h-[18px] w-[18px]",
    badge: "h-3.5 w-3.5 -top-1 -left-1",
    badgeIcon: "h-2.5 w-2.5",
  },
  lg: {
    tile: "h-10 w-10 rounded-xl",
    icon: "h-5 w-5",
    badge: "h-4 w-4 -top-1 -left-1",
    badgeIcon: "h-2.5 w-2.5",
  },
} as const;

export function EntityIcon({
  id,
  icon,
  color,
  kind,
  size = "md",
  className,
}: {
  id: string;
  /** Tenuto per compatibilità con i call-site; non più usato (no iniziale). */
  name?: string;
  icon?: string | null;
  color?: string | null;
  /** Se presente, mostra la freccia su/giù (usare SOLO per le categorie). */
  kind?: TransactionKind;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const c = pickColor(id, color ?? undefined);
  const Custom = getIcon(icon);
  const s = SIZES[size];
  // Glyph centrale: icona scelta, altrimenti il default storico.
  const Glyph =
    Custom ?? (kind ? (kind === "income" ? ArrowUpRight : ArrowDownRight) : Store);
  // Badge freccia in alto a sx SOLO con icona custom su una categoria (senza
  // icona la freccia è già il glyph centrale → niente badge doppione).
  const showBadge = !!Custom && !!kind;
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 text-white",
        s.tile,
        className
      )}
      style={{ background: c }}
      aria-hidden="true"
    >
      <Glyph className={s.icon} strokeWidth={2.3} />
      {showBadge ? (
        <span
          className={cn(
            "absolute flex items-center justify-center rounded-full text-white ring-2 ring-card",
            s.badge
          )}
          style={{
            background:
              kind === "income" ? "hsl(var(--income))" : "hsl(var(--expense))",
          }}
        >
          {kind === "income" ? (
            <ArrowUpRight className={s.badgeIcon} strokeWidth={3} />
          ) : (
            <ArrowDownRight className={s.badgeIcon} strokeWidth={3} />
          )}
        </span>
      ) : null}
    </span>
  );
}
