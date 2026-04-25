"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS } from "./colors";
import { formatMoney } from "@/lib/utils";
import type { MonthSummary } from "@/lib/analytics";

interface CashflowChartProps {
  data: MonthSummary[];
}

export function CashflowChart({ data }: CashflowChartProps) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart
        data={data.map((d) => ({
          name: d.label.slice(0, 3),
          Entrate: d.income,
          Uscite: d.expense,
        }))}
        margin={{ top: 10, right: 8, bottom: 0, left: 0 }}
      >
        <defs>
          <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART_COLORS.income} stopOpacity={0.35} />
            <stop offset="100%" stopColor={CHART_COLORS.income} stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART_COLORS.expense} stopOpacity={0.30} />
            <stop offset="100%" stopColor={CHART_COLORS.expense} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="4 4" vertical={false} />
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
          cursor={{ stroke: CHART_COLORS.grid, strokeWidth: 1 }}
          contentStyle={{
            borderRadius: 12,
            border: "1px solid hsl(220 18% 90%)",
            boxShadow: "0 12px 24px -8px rgb(15 23 42 / 0.12)",
            fontSize: 12,
          }}
          formatter={(value: number, name) => [formatMoney(value), name]}
        />
        <Area
          type="monotone"
          dataKey="Entrate"
          stroke={CHART_COLORS.income}
          fill="url(#incomeGrad)"
          strokeWidth={2.2}
        />
        <Area
          type="monotone"
          dataKey="Uscite"
          stroke={CHART_COLORS.expense}
          fill="url(#expenseGrad)"
          strokeWidth={2.2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
