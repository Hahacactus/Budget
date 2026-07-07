"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceDot,
  CartesianGrid,
} from "recharts";
import type { HistoryPoint } from "@/lib/market/types";

export interface TradeMarker {
  t: number; // epoch seconds (data operazione)
  price: number; // prezzo nativa
  side: "buy" | "sell";
}

interface Props {
  series: HistoryPoint[];
  markers: TradeMarker[];
}

export function AssetPriceChart({ series, markers }: Props) {
  const data = series.map((p) => ({ t: p.t, close: p.close }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis
          dataKey="t"
          type="number"
          domain={["dataMin", "dataMax"]}
          tickFormatter={(v: number) => new Date(v * 1000).toLocaleDateString()}
          stroke="hsl(var(--muted-foreground))"
          fontSize={11}
        />
        <YAxis
          domain={["auto", "auto"]}
          stroke="hsl(var(--muted-foreground))"
          fontSize={11}
          width={48}
        />
        <Tooltip
          labelFormatter={(v) => new Date(Number(v) * 1000).toLocaleDateString()}
          formatter={(val: unknown) => Number(val).toFixed(2)}
          contentStyle={{
            background: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: 8,
          }}
        />
        <Line
          type="monotone"
          dataKey="close"
          stroke="hsl(var(--primary))"
          dot={false}
          strokeWidth={2}
        />
        {markers.map((m, i) => (
          <ReferenceDot
            key={i}
            x={m.t}
            y={m.price}
            r={6}
            fill={m.side === "buy" ? "hsl(var(--income))" : "hsl(var(--expense))"}
            stroke="hsl(var(--card))"
            strokeWidth={2}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
