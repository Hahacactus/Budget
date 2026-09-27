"use client";

import * as React from "react";
import { formatMoney, formatPct } from "@/lib/utils";

// =============================================================================
// DeltaCard / Row helpers (invariati)
// =============================================================================

export function DeltaCard({
  label,
  a,
  b,
  labelA,
  labelB,
  betterIfHigher,
}: {
  label: string;
  a: number;
  b: number;
  labelA: string;
  labelB: string;
  betterIfHigher: boolean;
}) {
  const delta = a - b;
  const pct = b !== 0 ? (delta / Math.abs(b)) * 100 : 0;
  const positive = delta >= 0;
  const isGood = betterIfHigher ? positive : !positive;
  const tint = delta === 0 ? "neutral" : isGood ? "good" : "bad";
  const tintCls =
    tint === "good"
      ? "bg-income-soft text-income-foreground"
      : tint === "bad"
        ? "bg-expense-soft text-expense-foreground"
        : "bg-secondary text-foreground";
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-numeric text-xl font-semibold">
          {formatMoney(a)}
        </span>
        <span className="text-xs text-muted-foreground">{labelA}</span>
      </div>
      <div className="mt-0.5 flex items-baseline gap-2">
        <span className="font-numeric text-sm text-muted-foreground">
          {formatMoney(b)}
        </span>
        <span className="text-xs text-muted-foreground">{labelB}</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tintCls}`}
        >
          {delta >= 0 ? "+" : ""}
          {formatMoney(delta)}
        </span>
        {b !== 0 ? (
          <span className="text-xs text-muted-foreground">
            ({pct >= 0 ? "+" : ""}
            {formatPct(pct)}%)
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function Row({
  label,
  amount,
  tone,
  icon,
}: {
  label: string;
  amount: number;
  tone: "income" | "expense";
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2">
      <div className="flex items-center gap-2 text-sm">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg ${tone === "income" ? "bg-income-soft text-income-foreground" : "bg-expense-soft text-expense-foreground"}`}
        >
          {icon}
        </span>
        <span className="font-medium">{label}</span>
      </div>
      <span
        className={`font-numeric font-semibold ${tone === "income" ? "text-income" : "text-expense"}`}
      >
        {formatMoney(amount)}
      </span>
    </div>
  );
}
