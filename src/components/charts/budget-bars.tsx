"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";
import { CHART_COLORS_THEMED } from "./colors";
import type { BudgetVsActual } from "@/lib/analytics";
import { formatMoney } from "@/lib/utils";

interface BudgetBarsProps {
  data: BudgetVsActual[];
}

/** Tooltip custom per Budget vs Reale.
 *  Motivo: il tooltip default di Recharts usa i colori delle Bar (chiari su
 *  sfondo chiaro) e la `Budget` bar è grigia chiarissima → testo illeggibile.
 *  Qui forziamo: nome categoria scuro, label "Budget" con colore primary,
 *  label "Speso" con tone semantico (income/warn/expense) in base alla ratio. */
function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; payload: { ratio: number } }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const ratio = payload[0]?.payload?.ratio ?? 0;
  const spentColor =
    ratio > 1
      ? "hsl(var(--expense))"
      : ratio > 0.85
        ? "hsl(var(--warn))"
        : "hsl(var(--income))";
  // Per la riga "Budget": colore primary forte (non il grigio che la barra usa)
  const budgetColor = "hsl(var(--primary))";
  return (
    <div
      className="rounded-xl border border-border bg-popover px-3 py-2 text-popover-foreground shadow-soft-lg"
      style={{ fontSize: 12 }}
    >
      <p className="font-semibold text-sm mb-1.5">{label}</p>
      {payload.map((p) => {
        const isSpent = p.name === "Speso";
        return (
          <div
            key={p.name}
            className="flex items-center justify-between gap-4 py-0.5"
          >
            <span className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: isSpent ? spentColor : budgetColor }}
              />
              <span
                className="font-medium"
                style={{ color: isSpent ? spentColor : budgetColor }}
              >
                {p.name}
              </span>
            </span>
            <span className="font-numeric font-semibold">
              {formatMoney(p.value)}
            </span>
          </div>
        );
      })}
      {ratio > 0 ? (
        <p className="mt-1.5 pt-1.5 border-t border-border/60 text-[11px] text-muted-foreground">
          Ratio: <span className="font-medium text-foreground">{(ratio * 100).toFixed(0)}%</span>
        </p>
      ) : null}
    </div>
  );
}

export function BudgetBars({ data }: BudgetBarsProps) {
  if (!data.length) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
        Imposta un budget per vedere lo scostamento
      </div>
    );
  }
  const chartData = data.map((d) => ({
    name: d.name,
    Speso: d.actual,
    Budget: d.budget,
    ratio: d.ratio,
  }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 44)}>
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
      >
        <CartesianGrid
          stroke={CHART_COLORS_THEMED.grid}
          strokeDasharray="4 4"
          horizontal={false}
        />
        <XAxis
          type="number"
          stroke={CHART_COLORS_THEMED.axis}
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k`}
        />
        <YAxis
          type="category"
          dataKey="name"
          stroke={CHART_COLORS_THEMED.axis}
          fontSize={11}
          width={120}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          cursor={{ fill: CHART_COLORS_THEMED.cursor, fillOpacity: 0.4 }}
          content={<CustomTooltip />}
        />
        <Bar
          dataKey="Budget"
          fill={CHART_COLORS_THEMED.grid}
          radius={[6, 6, 6, 6]}
          barSize={12}
        />
        <Bar dataKey="Speso" radius={[6, 6, 6, 6]} barSize={12}>
          {chartData.map((d, idx) => (
            <Cell
              key={idx}
              fill={
                d.ratio > 1
                  ? CHART_COLORS_THEMED.expense
                  : d.ratio > 0.85
                    ? CHART_COLORS_THEMED.warn
                    : CHART_COLORS_THEMED.income
              }
            />
          ))}
        </Bar>
        <ReferenceLine x={0} stroke={CHART_COLORS_THEMED.axis} />
      </BarChart>
    </ResponsiveContainer>
  );
}
