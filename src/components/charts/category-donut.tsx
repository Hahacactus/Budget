"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatMoney } from "@/lib/utils";
import { CHART_COLORS_THEMED } from "./colors";
import type { CategoryBreakdown } from "@/lib/analytics";

interface CategoryDonutProps {
  data: CategoryBreakdown[];
  centerLabel?: string;
  centerValue?: number;
}

export function CategoryDonut({
  data,
  centerLabel,
  centerValue,
}: CategoryDonutProps) {
  if (!data.length) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
        Nessun dato disponibile
      </div>
    );
  }
  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={data}
            dataKey="amount"
            nameKey="name"
            innerRadius={60}
            outerRadius={92}
            paddingAngle={2}
            stroke="hsl(var(--card))"
            strokeWidth={2}
          >
            {data.map((d) => (
              <Cell key={d.categoryId ?? "none"} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: number) => formatMoney(value)}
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
          />
        </PieChart>
      </ResponsiveContainer>
      {centerValue !== undefined ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {centerLabel ?? "Totale"}
          </p>
          <p className="font-numeric text-xl font-semibold mt-0.5">
            {formatMoney(centerValue)}
          </p>
        </div>
      ) : null}
    </div>
  );
}
