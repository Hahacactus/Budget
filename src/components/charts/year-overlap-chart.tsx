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
import { formatMoney, MONTHS_IT } from "@/lib/utils";
import type { MonthSummary } from "@/lib/analytics";

interface YearOverlapChartProps {
  /** 12 mesi del primo anno */
  yearA: MonthSummary[];
  /** 12 mesi del secondo anno */
  yearB: MonthSummary[];
  /** 12 mesi del terzo anno (opzionale, per confronto a 3 vie) */
  yearC?: MonthSummary[];
  labelA: string;
  labelB: string;
  labelC?: string;
  /** "income" | "expense" | "balance" — quale serie confrontare */
  metric: "income" | "expense" | "balance";
}

/** Grafico a barre raggruppate, una coppia (o terzina) per mese con il valore
 *  della metric scelta. Versione mese-per-mese che permette di vedere
 *  stagionalità e variazioni anno su anno tra 2 o 3 anni. */
export function YearOverlapChart({
  yearA,
  yearB,
  yearC,
  labelA,
  labelB,
  labelC,
  metric,
}: YearOverlapChartProps) {
  const hasC = !!yearC && !!labelC;
  const data = MONTHS_IT.map((label, i) => ({
    name: label.slice(0, 3),
    A: yearA[i]?.[metric] ?? 0,
    B: yearB[i]?.[metric] ?? 0,
    ...(hasC ? { C: yearC![i]?.[metric] ?? 0 } : {}),
  }));

  const colorA =
    metric === "income"
      ? CHART_COLORS_THEMED.income
      : metric === "expense"
        ? CHART_COLORS_THEMED.expense
        : CHART_COLORS_THEMED.primary;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid
          stroke={CHART_COLORS_THEMED.grid}
          strokeDasharray="4 4"
          vertical={false}
        />
        <XAxis
          dataKey="name"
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
        <Bar dataKey="A" name={labelA} fill={colorA} radius={[4, 4, 0, 0]} />
        <Bar
          dataKey="B"
          name={labelB}
          fill={CHART_COLORS_THEMED.axis}
          radius={[4, 4, 0, 0]}
        />
        {hasC ? (
          <Bar
            dataKey="C"
            name={labelC}
            fill={CHART_COLORS_THEMED.warn}
            radius={[4, 4, 0, 0]}
          />
        ) : null}
      </BarChart>
    </ResponsiveContainer>
  );
}
