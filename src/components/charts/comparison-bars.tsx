"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS_THEMED } from "./colors";
import { formatMoney } from "@/lib/utils";

export interface ComparisonDatum {
  /** Etichetta sull'asse X (es. "Entrate", "Uscite", "Saldo") */
  metric: string;
  /** Valore del periodo A (es. mese A o anno A) */
  A: number;
  /** Valore del periodo B (di confronto) */
  B: number;
}

interface ComparisonBarsProps {
  data: ComparisonDatum[];
  labelA: string;
  labelB: string;
  /** colori opzionali per A/B (default: primary + axis) */
  colorA?: string;
  colorB?: string;
}

/** Bar chart raggruppato per confronto fianco-a-fianco di due periodi.
 *  Per ogni metric (es. Entrate / Uscite / Saldo) mostra due barre. */
export function ComparisonBars({
  data,
  labelA,
  labelB,
  colorA = CHART_COLORS_THEMED.primary,
  colorB = CHART_COLORS_THEMED.axis,
}: ComparisonBarsProps) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart
        data={data}
        margin={{ top: 16, right: 8, bottom: 0, left: 0 }}
      >
        <CartesianGrid
          stroke={CHART_COLORS_THEMED.grid}
          strokeDasharray="4 4"
          vertical={false}
        />
        <XAxis
          dataKey="metric"
          stroke={CHART_COLORS_THEMED.axis}
          fontSize={11}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke={CHART_COLORS_THEMED.axis}
          fontSize={11}
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
        />
        <Tooltip
          cursor={{ fill: CHART_COLORS_THEMED.cursor, opacity: 0.4 }}
          contentStyle={{
            borderRadius: 12,
            border: `1px solid ${CHART_COLORS_THEMED.border}`,
            background: CHART_COLORS_THEMED.popover,
            color: CHART_COLORS_THEMED.popoverFg,
            boxShadow: "0 12px 24px -8px rgb(0 0 0 / 0.25)",
            fontSize: 12,
          }}
          itemStyle={{ color: CHART_COLORS_THEMED.popoverFg }}
          labelStyle={{ color: CHART_COLORS_THEMED.popoverFg, fontWeight: 600 }}
          formatter={(value: number, name) => [formatMoney(value), name]}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
        />
        <Bar dataKey="A" name={labelA} fill={colorA} radius={[6, 6, 0, 0]} />
        <Bar dataKey="B" name={labelB} fill={colorB} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
