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
}

export function CategoryDonut({
  data,
  centerLabel,
  centerValue,
}: CategoryDonutProps) {
  const t = useT();
  // La fetta mostrata al centro (nome, importo, percentuale) invece del totale
  // → niente tooltip flottante che copre la scritta centrale.
  //
  // ⚠️ Il tocco NON apre più il dettaglio di uscite/entrate: chiesto
  // esplicitamente il 13 agosto. Serve però a qualcosa, perché su un telefono
  // il passaggio del dito non esiste e senza il tocco la fetta non si potrebbe
  // interrogare affatto: seleziona, e ritoccandola deseleziona.
  //
  // 🔴 **DUE stati e non uno.** Con un solo stato scritto sia dal passaggio del
  // mouse sia dal clic, su un telefono un tocco solo non bastava: iOS sintetizza
  // `mouseenter` PRIMA di `click` nello stesso gesto, quindi il primo lo
  // selezionava e il secondo — trovandolo già selezionato — lo deselezionava
  // subito. Da fuori: «scatta e torna come prima, devi toccare due volte».
  // Separati, il clic non legge più ciò che il passaggio ha appena scritto.
  const [hover, setHover] = React.useState<number | null>(null);
  const [pinned, setPinned] = React.useState<number | null>(null);
  // ⚠️ Il passaggio del mouse si ignora dopo il primo tocco: su un touchscreen
  // è finto, e lasciarlo passare rimetterebbe i due stati in conflitto. Resta
  // acceso per sempre di proposito — chi ha toccato una volta ha un dito, e
  // sui dispositivi ibridi il clic continua a funzionare comunque.
  const daTocco = React.useRef(false);
  const active = pinned ?? hover;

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
            onMouseLeave={() => setHover(null)}
          >
            {data.map((d, i) => (
              <Cell
                key={d.categoryId ?? "none"}
                fill={d.color}
                tabIndex={-1}
                style={{ outline: "none", cursor: "pointer" }}
                // `onTouchStart` arriva prima del `mouseenter` sintetico: è il
                // momento in cui si può ancora dire che il gesto è un dito.
                onTouchStart={() => {
                  daTocco.current = true;
                }}
                onMouseEnter={() => {
                  if (!daTocco.current) setHover(i);
                }}
                onClick={() => setPinned((prev) => (prev === i ? null : i))}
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
