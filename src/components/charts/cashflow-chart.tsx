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
import { CHART_COLORS_THEMED } from "./colors";
import { formatMoney } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import type { MonthSummary } from "@/lib/analytics";

interface CashflowChartProps {
  data: MonthSummary[];
}

export function CashflowChart({ data }: CashflowChartProps) {
  const t = useT();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart
        data={data.map((d) => ({
          name: d.label.slice(0, 3),
          income: d.income,
          expense: d.expense,
        }))}
        margin={{ top: 10, right: 8, bottom: 0, left: 0 }}
      >
        <defs>
          <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART_COLORS_THEMED.income} stopOpacity={0.35} />
            <stop offset="100%" stopColor={CHART_COLORS_THEMED.income} stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART_COLORS_THEMED.expense} stopOpacity={0.30} />
            <stop offset="100%" stopColor={CHART_COLORS_THEMED.expense} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={CHART_COLORS_THEMED.grid} strokeDasharray="4 4" vertical={false} />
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
          cursor={{ stroke: CHART_COLORS_THEMED.grid, strokeWidth: 1 }}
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
        <Area
          type="monotone"
          dataKey="income"
          name={t("common.incomes")}
          stroke={CHART_COLORS_THEMED.income}
          fill="url(#incomeGrad)"
          strokeWidth={2.2}
        />
        <Area
          type="monotone"
          dataKey="expense"
          name={t("common.expenses")}
          stroke={CHART_COLORS_THEMED.expense}
          fill="url(#expenseGrad)"
          strokeWidth={2.2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
