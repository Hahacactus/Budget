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
import { CHART_COLORS } from "./colors";
import { formatMoney, MONTHS_IT } from "@/lib/utils";
import type { MonthSummary } from "@/lib/analytics";

interface YearOverlapChartProps {
  /** 12 mesi del primo anno */
  yearA: MonthSummary[];
  /** 12 mesi del secondo anno */
  yearB: MonthSummary[];
  labelA: string;
  labelB: string;
  /** "income" | "expense" | "balance" — quale serie confrontare */
  metric: "income" | "expense" | "balance";
}

/** Grafico a barre raggruppate, una coppia per mese (gen→dic) con il valore
 *  della metric scelta per i due anni a confronto. Versione mese-per-mese
 *  che permette di vedere stagionalità e variazioni anno su anno. */
export function YearOverlapChart({
  yearA,
  yearB,
  labelA,
  labelB,
  metric,
}: YearOverlapChartProps) {
  const data = MONTHS_IT.map((label, i) => ({
    name: label.slice(0, 3),
    A: yearA[i]?.[metric] ?? 0,
    B: yearB[i]?.[metric] ?? 0,
  }));

  const colorA =
    metric === "income"
      ? CHART_COLORS.income
      : metric === "expense"
        ? CHART_COLORS.expense
        : CHART_COLORS.primary;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid
          stroke={CHART_COLORS.grid}
          strokeDasharray="4 4"
          vertical={false}
        />
        <XAxis
          dataKey="name"
          stroke={CHART_COLORS.axis}
          fontSize={11}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke={CHART_COLORS.axis}
          fontSize={11}
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
        />
        <Tooltip
          cursor={{ fill: CHART_COLORS.grid, opacity: 0.3 }}
          contentStyle={{
            borderRadius: 12,
            border: "1px solid hsl(220 18% 90%)",
            boxShadow: "0 12px 24px -8px rgb(15 23 42 / 0.12)",
            fontSize: 12,
          }}
          formatter={(value: number, name) => [formatMoney(value), name]}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
        />
        <Bar dataKey="A" name={labelA} fill={colorA} radius={[4, 4, 0, 0]} />
        <Bar
          dataKey="B"
          name={labelB}
          fill={CHART_COLORS.axis}
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
