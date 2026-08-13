"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_COLORS_THEMED } from "./colors";
import { formatAxisTick, formatMoney, monthName } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import type { BalancePoint } from "@/lib/analytics";

/** Tick d'asse: «Ago 26». Il mese da solo sarebbe ambiguo appena la finestra
 *  supera l'anno, e lo storico di un conto è proprio il grafico che si guarda
 *  su più anni. */
function tickLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-");
  return `${monthName(Number(m) - 1, "short")} ${y.slice(2)}`;
}

interface Props {
  data: BalancePoint[];
  /** Colore del conto. Assente = colore primario (vista complessiva). */
  color?: string;
}

export function BalanceHistoryChart({ data, color }: Props) {
  const t = useT();
  // `useId` per non far collidere i gradienti quando in pagina c'è più di un
  // grafico: due `<linearGradient>` con lo stesso id e il secondo vince su
  // entrambi, quindi tutti i conti si tingerebbero dello stesso colore.
  // I due punti che React ci mette dentro non sono validi in `url(#…)`.
  const gid = `bal${React.useId().replace(/:/g, "")}`;
  const tinta = color || CHART_COLORS_THEMED.primary;
  const vaSottoZero = data.some((d) => d.balance < 0);

  // Due serie sulla stessa griglia: quella piena si ferma a oggi, quella
  // tratteggiata riparte da lì.
  // ⚠️ Il punto di GIUNZIONE deve stare in tutte e due, sennò fra la fine del
  // pieno e l'inizio del tratteggio resta un buco largo un mese e sembra un
  // errore di caricamento.
  const righe = React.useMemo(
    () =>
      data.map((d, i) => ({
        monthKey: d.monthKey,
        reale: d.forecast ? null : d.balance,
        stima: d.forecast || data[i + 1]?.forecast ? d.balance : null,
      })),
    [data]
  );
  const conStima = data.some((d) => d.forecast);

  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={righe} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tinta} stopOpacity={0.35} />
            <stop offset="100%" stopColor={tinta} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid
          stroke={CHART_COLORS_THEMED.grid}
          strokeDasharray="4 4"
          vertical={false}
        />
        <XAxis
          dataKey="monthKey"
          tickFormatter={tickLabel}
          stroke={CHART_COLORS_THEMED.axis}
          fontSize={11}
          tickLine={false}
          axisLine={false}
          minTickGap={16}
        />
        {/* ⚠️ `domain` esplicito: il default di recharts parte da zero, e un
            conto che oscilla fra 12.000 e 13.000 diventerebbe una riga piatta
            appiccicata in cima — cioè nessuna informazione. Qui l'asse porta i
            numeri scritti e lo zero si disegna quando serve, quindi la scala
            tagliata si legge senza equivoci (è come si guarda un titolo in
            borsa). */}
        <YAxis
          domain={["auto", "auto"]}
          stroke={CHART_COLORS_THEMED.axis}
          fontSize={11}
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={formatAxisTick}
        />
        {/* Lo zero si disegna solo se serve: su un conto sempre in positivo
            sarebbe una riga in fondo al grafico che non significa niente. */}
        {vaSottoZero ? (
          <ReferenceLine y={0} stroke={CHART_COLORS_THEMED.expense} strokeDasharray="3 3" />
        ) : null}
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
          labelFormatter={(key: string) =>
            data.find((d) => d.monthKey === key)?.label ?? key
          }
          formatter={(value: number, name) => [formatMoney(value), name]}
        />
        <Area
          type="monotone"
          dataKey="reale"
          name={t("accounts.balance")}
          stroke={tinta}
          fill={`url(#${gid})`}
          strokeWidth={2.2}
          connectNulls={false}
        />
        {/* La stima: stesso colore ma tratteggiata e senza riempimento, così
            si legge a colpo d'occhio che è un'altra cosa. */}
        {conStima ? (
          <Area
            type="monotone"
            dataKey="stima"
            name={t("reports.forecastSeries")}
            stroke={tinta}
            strokeDasharray="5 4"
            strokeWidth={2}
            fill="none"
            connectNulls={false}
            dot={false}
          />
        ) : null}
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Versione minuscola per la card del conto: nessun asse, nessuna griglia,
 *  nessun tooltip. Serve a far vedere la FORMA — sale o scende — accanto al
 *  numero, non a leggerci dei valori. */
export function BalanceSparkline({ data, color }: Props) {
  const gid = `spark${React.useId().replace(/:/g, "")}`;
  const tinta = color || CHART_COLORS_THEMED.primary;
  return (
    <ResponsiveContainer width="100%" height={40}>
      <AreaChart data={data} margin={{ top: 3, right: 0, bottom: 1, left: 0 }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tinta} stopOpacity={0.32} />
            <stop offset="100%" stopColor={tinta} stopOpacity={0} />
          </linearGradient>
        </defs>
        {/* Assi nascosti ma DICHIARATI: senza, recharts ancora la scala a zero
            e su un conto che sta fra 4.000 e 4.200 la sparkline è una riga
            dritta. Nascosti perché qui interessa solo la forma. */}
        <XAxis dataKey="monthKey" hide />
        <YAxis domain={["dataMin", "dataMax"]} hide />
        <Area
          type="monotone"
          dataKey="balance"
          stroke={tinta}
          fill={`url(#${gid})`}
          strokeWidth={1.8}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
