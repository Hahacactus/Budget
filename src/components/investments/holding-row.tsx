"use client";

import * as React from "react";
import { pickColor } from "@/components/charts/colors";
import { useT } from "@/lib/i18n/locale-context";
import type { Holding } from "@/lib/investments/holdings";

/** Formatta un numero in valuta NATIVA dello strumento (senza simbolo valuta
 *  base): mostriamo il codice valuta accanto per non confondere con la base. */
const fmt = (n: number) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface Props {
  holding: Holding;
  onClick: () => void;
}

export function HoldingRow({ holding, onClick }: Props) {
  const t = useT();
  const h = holding;
  const color = pickColor(h.assetId);
  const un = h.unrealizedNative;
  const ccy = h.asset.currency;
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3 text-left hover:border-primary/40 transition-colors"
    >
      <span className="h-3 w-3 rounded-full shrink-0" style={{ background: color }} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{h.asset.name}</p>
        <p className="text-[11px] text-muted-foreground">
          {h.asset.symbol} · {fmt(h.result.quantity)} @ {fmt(h.result.avgCost)} {ccy}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className="font-numeric text-sm font-semibold">
          {h.currentPrice != null && h.marketValueNative != null
            ? `${fmt(h.marketValueNative)} ${ccy}`
            : t("investments.noPrice")}
        </p>
        {un != null ? (
          <p
            className={`font-numeric text-xs ${un >= 0 ? "text-income" : "text-expense"}`}
          >
            {un >= 0 ? "+" : ""}
            {fmt(un)} {ccy}
          </p>
        ) : null}
      </div>
    </button>
  );
}
