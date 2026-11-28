"use client";

import * as React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatMoney, formatPct } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import { localizedVendorName } from "@/lib/seed";
import type {
  CategoryHierarchyCompareNode,
  VendorCompareEntry,
} from "@/lib/analytics";

// =============================================================================
// MultiDeltaCard — carta riepilogo per N periodi a confronto.
// Il primo "value" è la baseline; gli altri vengono mostrati con delta vs A.
// =============================================================================

export interface MultiDeltaCardValue {
  amount: number;
  label: string;
}

interface MultiDeltaCardProps {
  label: string;
  baseline: MultiDeltaCardValue;
  others: MultiDeltaCardValue[];
  /** Per saldo/entrate true (su = buono); per uscite false (su = cattivo). */
  betterIfHigher: boolean;
}

export function MultiDeltaCard({
  label,
  baseline,
  others,
  betterIfHigher,
}: MultiDeltaCardProps) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-numeric text-xl font-semibold">
          {formatMoney(baseline.amount)}
        </span>
        <span className="text-xs text-muted-foreground">{baseline.label}</span>
      </div>
      <div className="mt-2 space-y-1.5">
        {others.map((v) => (
          <DeltaRow
            key={v.label}
            value={v}
            baseline={baseline.amount}
            betterIfHigher={betterIfHigher}
          />
        ))}
      </div>
    </div>
  );
}

function DeltaRow({
  value,
  baseline,
  betterIfHigher,
}: {
  value: MultiDeltaCardValue;
  baseline: number;
  betterIfHigher: boolean;
}) {
  // Delta = PERIODO PRINCIPALE (baseline, es. quest'anno) − questo periodo:
  // "quanto vado meglio/peggio rispetto a {label}". Prima era il contrario
  // (vecchio − corrente): entrate cresciute uscivano in ROSSO e viceversa.
  const delta = baseline - value.amount;
  const pct =
    value.amount !== 0 ? (delta / Math.abs(value.amount)) * 100 : 0;
  const isGood = delta === 0 ? null : betterIfHigher ? delta > 0 : delta < 0;
  const tintCls =
    isGood === null
      ? "bg-secondary text-foreground"
      : isGood
        ? "bg-income-soft text-income-foreground"
        : "bg-expense-soft text-expense-foreground";
  return (
    <div className="flex items-baseline gap-2 flex-wrap">
      <span className="font-numeric text-sm text-muted-foreground">
        {formatMoney(value.amount)}
      </span>
      <span className="text-xs text-muted-foreground">{value.label}</span>
      <span
        className={`ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${tintCls}`}
      >
        {delta >= 0 ? "+" : ""}
        {formatMoney(delta)}
        {value.amount !== 0 ? (
          <span className="opacity-80">
            ({pct >= 0 ? "+" : ""}
            {formatPct(pct)}%)
          </span>
        ) : null}
      </span>
    </div>
  );
}

// =============================================================================
// CategoryHierarchyCompare — drill-down padre→figlie con delta tra N periodi.
// La prima chiave dell'array `keys` è la baseline; le altre mostrano delta.
// =============================================================================

interface CategoryHierarchyCompareProps {
  data: CategoryHierarchyCompareNode[];
  uncategorizedByKey: Record<string, number>;
  totalByKey: Record<string, number>;
  keys: string[];
  /** Label leggibili per le chiavi (es. "Q2 2026"). */
  keyLabels: Record<string, string>;
  emptyText: string;
  tone: "income" | "expense";
}

export function CategoryHierarchyCompare({
  data,
  uncategorizedByKey,
  totalByKey,
  keys,
  keyLabels,
  emptyText,
  tone,
}: CategoryHierarchyCompareProps) {
  const t = useT();
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const hasUncategorized = keys.some((k) => (uncategorizedByKey[k] ?? 0) > 0);
  const grandTotal = keys.reduce((s, k) => s + (totalByKey[k] ?? 0), 0);
  const betterIfHigher = tone === "income";

  if (data.length === 0 && !hasUncategorized) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <div className="space-y-3">
      <ComparePeriodLegend
        keys={keys}
        keyLabels={keyLabels}
        totalByKey={totalByKey}
        tone={tone}
      />
      <ul className="space-y-2">
        {data.map((node) => {
          const isOpen = expanded.has(node.parent.id);
          const hasChildren = node.children.length > 0;
          const parentShare =
            grandTotal > 0 ? node.sumAcrossKeys / grandTotal : 0;
          return (
            <li
              key={node.parent.id}
              className="rounded-xl border border-border/60 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggle(node.parent.id)}
                className="w-full text-left hover:bg-secondary/40 transition-colors px-3 py-2.5"
                aria-expanded={isOpen}
              >
                <div className="flex items-start gap-2">
                  {hasChildren ? (
                    isOpen ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    )
                  ) : (
                    <span className="w-4 shrink-0" />
                  )}
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0 mt-1.5"
                    style={{ background: node.parentColor }}
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm min-w-0 line-clamp-2 [overflow-wrap:anywhere]">
                        {node.parent.name}
                      </span>
                      {hasChildren ? (
                        <Badge variant="outline" className="text-[10px]">
                          {t("budget.subcatsBadge", {
                            n: node.children.length,
                          })}
                        </Badge>
                      ) : null}
                      <span className="ml-auto text-[11px] text-muted-foreground">
                        {t("reports.pctOfTotal", {
                          pct: formatPct(parentShare * 100),
                        })}
                      </span>
                    </div>
                    <Progress
                      value={parentShare * 100}
                      tint={node.parentColor}
                    />
                    <CompareAmountsRow
                      keys={keys}
                      keyLabels={keyLabels}
                      values={node.totalByKey}
                      tone={tone}
                      betterIfHigher={betterIfHigher}
                      emphasis="bold"
                    />
                  </div>
                </div>
              </button>

              {isOpen && hasChildren ? (
                <div className="border-t border-border/60 bg-secondary/30 divide-y divide-border/40">
                  {/* Riga "direttamente sul padre" se ha importi */}
                  {keys.some((k) => (node.directByKey[k] ?? 0) > 0) ? (
                    <div className="px-3 py-2 pl-10">
                      <p className="text-[11px] italic text-muted-foreground mb-1">
                        {t("reports.directlyOnParent")}
                      </p>
                      <CompareAmountsRow
                        keys={keys}
                        keyLabels={keyLabels}
                        values={node.directByKey}
                        tone={tone}
                        betterIfHigher={betterIfHigher}
                        emphasis="muted"
                      />
                    </div>
                  ) : null}
                  {node.children.map((child) => (
                    <div key={child.category.id} className="px-3 py-2 pl-10">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ background: child.color }}
                        />
                        <span className="text-xs min-w-0 flex-1 line-clamp-2 [overflow-wrap:anywhere]">
                          ↳ {child.category.name}
                        </span>
                      </div>
                      <CompareAmountsRow
                        keys={keys}
                        keyLabels={keyLabels}
                        values={child.amountByKey}
                        tone={tone}
                        betterIfHigher={betterIfHigher}
                        emphasis="normal"
                      />
                    </div>
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}

        {hasUncategorized ? (
          <li className="rounded-xl border border-dashed border-border/60 px-3 py-2.5 bg-secondary/20">
            <div className="flex items-start gap-2">
              <span className="w-4 shrink-0" />
              <span className="h-2.5 w-2.5 rounded-full shrink-0 bg-muted-foreground/50 mt-1.5" />
              <div className="flex-1 min-w-0 space-y-1.5">
                <span className="text-xs italic text-muted-foreground">
                  {t("txrow.noCategory")}
                </span>
                <CompareAmountsRow
                  keys={keys}
                  keyLabels={keyLabels}
                  values={uncategorizedByKey}
                  tone={tone}
                  betterIfHigher={betterIfHigher}
                  emphasis="muted"
                />
              </div>
            </div>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

// =============================================================================
// VendorCompareList — fornitori a confronto su N periodi con delta vs A.
// =============================================================================

interface VendorCompareListProps {
  vendors: VendorCompareEntry[];
  keys: string[];
  keyLabels: Record<string, string>;
  emptyText: string;
  /** Limita visivamente a N entry (con "Mostra tutti" sotto). */
  limit?: number;
}

export function VendorCompareList({
  vendors,
  keys,
  keyLabels,
  emptyText,
  limit = 10,
}: VendorCompareListProps) {
  const t = useT();
  const [showAll, setShowAll] = React.useState(false);
  if (vendors.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }
  const visible = showAll ? vendors : vendors.slice(0, limit);
  const totalsByKey: Record<string, number> = {};
  for (const k of keys) {
    totalsByKey[k] = vendors.reduce(
      (s, v) => s + (v.amountByKey[k] ?? 0),
      0
    );
  }
  return (
    <div className="space-y-3">
      <ComparePeriodLegend
        keys={keys}
        keyLabels={keyLabels}
        totalByKey={totalsByKey}
        tone="expense"
      />
      <ul className="space-y-2">
        {visible.map((v) => {
          const totalShare =
            totalsByKey[keys[0]!] > 0
              ? (v.amountByKey[keys[0]!] ?? 0) / totalsByKey[keys[0]!]!
              : 0;
          return (
            <li
              key={v.vendorId}
              className="rounded-xl border border-border/60 px-3 py-2.5"
            >
              <div className="flex items-center gap-2 flex-wrap mb-2">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ background: v.color }}
                />
                <span className="font-medium text-sm min-w-0 line-clamp-2 [overflow-wrap:anywhere]">
                  {localizedVendorName(v.name)}
                </span>
                <Badge variant="outline" className="text-[10px]">
                  {keys
                    .map((k) => v.countByKey[k] ?? 0)
                    .reduce((s, n) => s + n, 0)}{" "}
                  mov. tot.
                </Badge>
                <span className="ml-auto text-[11px] text-muted-foreground">
                  {t("reports.pctOf", {
                    pct: formatPct(totalShare * 100),
                    name: keyLabels[keys[0]!],
                  })}
                </span>
              </div>
              <Progress value={totalShare * 100} tint={v.color} />
              <div className="mt-2">
                <CompareAmountsRow
                  keys={keys}
                  keyLabels={keyLabels}
                  values={v.amountByKey}
                  tone="expense"
                  betterIfHigher={false}
                  emphasis="normal"
                />
              </div>
            </li>
          );
        })}
      </ul>
      {vendors.length > limit ? (
        <button
          type="button"
          onClick={() => setShowAll((s) => !s)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {showAll
            ? t("reports.showFewer", { n: limit })
            : t("reports.showAllVendors", { n: vendors.length })}
        </button>
      ) : null}
    </div>
  );
}

// =============================================================================
// Helpers di rendering
// =============================================================================

/** Riga compatta con N valori e relativi delta vs il primo (baseline). */
function CompareAmountsRow({
  keys,
  keyLabels,
  values,
  tone,
  betterIfHigher,
  emphasis,
}: {
  keys: string[];
  keyLabels: Record<string, string>;
  values: Record<string, number>;
  tone: "income" | "expense";
  betterIfHigher: boolean;
  emphasis: "bold" | "normal" | "muted";
}) {
  const baseline = values[keys[0]!] ?? 0;
  const baseColorCls =
    emphasis === "bold"
      ? tone === "income"
        ? "text-income font-semibold"
        : "text-expense font-semibold"
      : emphasis === "muted"
        ? "text-muted-foreground"
        : "text-foreground";

  return (
    <div className="flex items-baseline gap-3 flex-wrap text-xs">
      <span className={`font-numeric ${baseColorCls}`}>
        {formatMoney(baseline)}
        <span className="ml-1 text-[10px] text-muted-foreground font-normal">
          {keyLabels[keys[0]!]}
        </span>
      </span>
      {keys.slice(1).map((k) => {
        const v = values[k] ?? 0;
        // Baseline (periodo principale) − questo periodo: verde = il periodo
        // principale va meglio. Prima era invertito (v − baseline).
        const delta = baseline - v;
        const pct = v !== 0 ? (delta / Math.abs(v)) * 100 : 0;
        const isGood =
          delta === 0 ? null : betterIfHigher ? delta > 0 : delta < 0;
        const tintCls =
          isGood === null
            ? "bg-secondary/70 text-muted-foreground"
            : isGood
              ? "bg-income-soft text-income-foreground"
              : "bg-expense-soft text-expense-foreground";
        return (
          <span key={k} className="inline-flex items-baseline gap-1.5">
            <span className="font-numeric text-muted-foreground">
              {formatMoney(v)}
              <span className="ml-1 text-[10px] font-normal">
                {keyLabels[k]}
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${tintCls}`}
            >
              {delta >= 0 ? "+" : ""}
              {formatMoney(delta)}
              {v !== 0 ? (
                <span className="opacity-80">
                  {" "}
                  ({pct >= 0 ? "+" : ""}
                  {formatPct(pct)}%)
                </span>
              ) : null}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Header con i totali per ciascun periodo confrontato e relativo delta. */
function ComparePeriodLegend({
  keys,
  keyLabels,
  totalByKey,
  tone,
}: {
  keys: string[];
  keyLabels: Record<string, string>;
  totalByKey: Record<string, number>;
  tone: "income" | "expense";
}) {
  const t = useT();
  const betterIfHigher = tone === "income";
  const baseline = totalByKey[keys[0]!] ?? 0;
  return (
    <div className="flex items-baseline gap-3 flex-wrap text-xs px-1 pt-1 pb-2 border-b border-border/40">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {t("common.total")}
      </span>
      <span className="font-numeric font-semibold">
        {formatMoney(baseline)}
        <span className="ml-1 text-[10px] text-muted-foreground font-normal">
          {keyLabels[keys[0]!]}
        </span>
      </span>
      {keys.slice(1).map((k) => {
        const v = totalByKey[k] ?? 0;
        // Stessa convenzione di CompareAmountsRow: baseline − periodo.
        const delta = baseline - v;
        const pct = v !== 0 ? (delta / Math.abs(v)) * 100 : 0;
        const isGood =
          delta === 0 ? null : betterIfHigher ? delta > 0 : delta < 0;
        const tintCls =
          isGood === null
            ? "bg-secondary text-muted-foreground"
            : isGood
              ? "bg-income-soft text-income-foreground"
              : "bg-expense-soft text-expense-foreground";
        return (
          <span key={k} className="inline-flex items-baseline gap-1.5">
            <span className="font-numeric text-muted-foreground">
              {formatMoney(v)}
              <span className="ml-1 text-[10px] font-normal">
                {keyLabels[k]}
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${tintCls}`}
            >
              {delta >= 0 ? "+" : ""}
              {formatMoney(delta)}
              {v !== 0 ? (
                <span className="opacity-80">
                  {" "}
                  ({pct >= 0 ? "+" : ""}
                  {formatPct(pct)}%)
                </span>
              ) : null}
            </span>
          </span>
        );
      })}
    </div>
  );
}
