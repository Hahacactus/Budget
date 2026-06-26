"use client";

import * as React from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { pickColor } from "@/components/charts/colors";
import { getIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import type { TransactionKind } from "@/lib/types";

// =============================================================================
// EntityIcon — icona di una categoria/fornitore in una "tessera" tinta col suo
// colore. Per le CATEGORIE mostra in alto a sinistra una freccia su/giù
// (entrata/uscita); i fornitori non hanno un tipo, quindi niente freccia.
// Se non c'è un'icona scelta, fallback all'iniziale del nome (così non è mai
// vuota). Il colore passa sempre da pickColor → niente "bianco" in dark.
// =============================================================================

const SIZES = {
  sm: {
    tile: "h-7 w-7 rounded-lg",
    icon: "h-4 w-4",
    badge: "h-3 w-3 -top-1 -left-1",
    badgeIcon: "h-2 w-2",
    initial: "text-[10px]",
  },
  md: {
    tile: "h-9 w-9 rounded-xl",
    icon: "h-[18px] w-[18px]",
    badge: "h-3.5 w-3.5 -top-1 -left-1",
    badgeIcon: "h-2.5 w-2.5",
    initial: "text-xs",
  },
  lg: {
    tile: "h-11 w-11 rounded-xl",
    icon: "h-5 w-5",
    badge: "h-4 w-4 -top-1 -left-1",
    badgeIcon: "h-3 w-3",
    initial: "text-sm",
  },
} as const;

export function EntityIcon({
  id,
  name,
  icon,
  color,
  kind,
  size = "md",
  className,
}: {
  id: string;
  name?: string;
  icon?: string | null;
  color?: string | null;
  /** Se presente, mostra la freccia su/giù (usare SOLO per le categorie). */
  kind?: TransactionKind;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const c = pickColor(id, color ?? undefined);
  const Icon = getIcon(icon);
  const s = SIZES[size];
  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 border",
        s.tile,
        className
      )}
      style={{ background: `${c}1f`, borderColor: `${c}40`, color: c }}
      aria-hidden="true"
    >
      {Icon ? (
        <Icon className={s.icon} strokeWidth={2.1} />
      ) : (
        <span className={cn("font-semibold uppercase", s.initial)}>
          {(name ?? "?").trim().slice(0, 1) || "?"}
        </span>
      )}
      {kind ? (
        <span
          className={cn(
            "absolute flex items-center justify-center rounded-full text-white ring-1 ring-card",
            s.badge
          )}
          style={{
            background:
              kind === "income" ? "hsl(var(--income))" : "hsl(var(--expense))",
          }}
        >
          {kind === "income" ? (
            <ArrowUp className={s.badgeIcon} strokeWidth={3.5} />
          ) : (
            <ArrowDown className={s.badgeIcon} strokeWidth={3.5} />
          )}
        </span>
      ) : null}
    </span>
  );
}
