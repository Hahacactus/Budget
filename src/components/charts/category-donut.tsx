"use client";

import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { formatMoney } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import type { CategoryBreakdown } from "@/lib/analytics";

interface CategoryDonutProps {
  data: CategoryBreakdown[];
  centerLabel?: string;
  centerValue?: number;
  /** Click su una fetta (categoryId). Usato dal report mobile per aprire il
   *  dettaglio della categoria. Se assente, il donut è puramente informativo. */
  onSliceClick?: (categoryId: string | null) => void;
}

export function CategoryDonut({
  data,
  centerLabel,
  centerValue,
  onSliceClick,
}: CategoryDonutProps) {
  const t = useT();
  // Indice della fetta sotto il cursore/dito: al hover il centro mostra quella
  // fetta (nome+importo) invece del totale → niente più tooltip flottante che
  // copriva la scritta centrale rendendola illeggibile.
  const [active, setActive] = React.useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
        {t("reports.noData")}
      </div>
    );
  }

  const total = centerValue ?? data.reduce((s, d) => s + (d.amount ?? 0), 0);
  const activeSlice = active !== null ? data[active] ?? null : null;

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart style={{ outline: "none" }}>
          <Pie
            data={data}
            dataKey="amount"
            nameKey="name"
            innerRadius={60}
            outerRadius={92}
            paddingAngle={2}
            stroke="hsl(var(--card))"
            strokeWidth={2}
            isAnimationActive={false}
            tabIndex={-1}
            onMouseLeave={() => setActive(null)}
          >
            {data.map((d, i) => (
              <Cell
                key={d.categoryId ?? "none"}
                fill={d.color}
                tabIndex={-1}
                style={{
                  outline: "none",
                  cursor: onSliceClick ? "pointer" : "default",
                }}
                onMouseEnter={() => setActive(i)}
                onClick={() => onSliceClick?.(d.categoryId ?? null)}
              />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        {activeSlice ? (
          <>
            <p className="max-w-full truncate text-[11px] font-medium text-muted-foreground">
              {activeSlice.name}
            </p>
            <p className="font-numeric text-lg font-semibold mt-0.5">
              {formatMoney(activeSlice.amount)}
            </p>
            {total > 0 ? (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {Math.round((activeSlice.amount / total) * 100)}%
              </p>
            ) : null}
          </>
        ) : (
          <>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              {centerLabel ?? t("common.total")}
            </p>
            <p className="font-numeric text-xl font-semibold mt-0.5">
              {formatMoney(total)}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
