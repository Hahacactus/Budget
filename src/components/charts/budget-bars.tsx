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
import { CHART_COLORS } from "./colors";
import type { BudgetVsActual } from "@/lib/analytics";
import { formatMoney } from "@/lib/utils";

interface BudgetBarsProps {
  data: BudgetVsActual[];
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
        <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="4 4" horizontal={false} />
        <XAxis
          type="number"
          stroke={CHART_COLORS.axis}
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k`}
        />
        <YAxis
          type="category"
          dataKey="name"
          stroke={CHART_COLORS.axis}
          fontSize={11}
          width={120}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          cursor={{ fill: "hsl(220 22% 95%)" }}
          contentStyle={{
            borderRadius: 12,
            border: "1px solid hsl(220 18% 90%)",
            boxShadow: "0 12px 24px -8px rgb(15 23 42 / 0.12)",
            fontSize: 12,
          }}
          formatter={(value: number, name) => [formatMoney(value), name]}
        />
        <Bar dataKey="Budget" fill={CHART_COLORS.grid} radius={[6, 6, 6, 6]} barSize={12} />
        <Bar dataKey="Speso" radius={[6, 6, 6, 6]} barSize={12}>
          {chartData.map((d, idx) => (
            <Cell
              key={idx}
              fill={
                d.ratio > 1
                  ? CHART_COLORS.expense
                  : d.ratio > 0.85
                    ? CHART_COLORS.warn
                    : CHART_COLORS.income
              }
            />
          ))}
        </Bar>
        <ReferenceLine x={0} stroke={CHART_COLORS.axis} />
      </BarChart>
    </ResponsiveContainer>
  );
}
