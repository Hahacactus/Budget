"use client";

import * as React from "react";
import { Divide, ChevronDown, ChevronRight } from "lucide-react";
import { Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/utils";
import { pickColor } from "@/components/charts/colors";
import { useT } from "@/lib/i18n/locale-context";
import { computeTint, budgetBadgeVariant } from "@/app/(main)/budget/budget-helpers";
import type { BudgetPeriod, Category, TransactionKind } from "@/lib/types";

type ParentAggregate = {
  directBudget: number;
  totalBudget: number;
  directSpent: number;
  totalSpent: number;
  derivedDirect: boolean;
  derivedAnyChild: boolean;
};

export function CategoryBudgetRow(props: {
  parent: Category;
  agg: ParentAggregate;
  kids: Category[];
  expanded: boolean;
  onToggle: () => void;
  onSet: (categoryId: string, raw: string) => void;
  budgetsByCategory: Map<string, { amount: number; derived: boolean }>;
  editDirectBudgets: Map<string, number>;
  spentByCategory: Map<string, number>;
  period: BudgetPeriod;
  selected: string;
  editAccountId: string | null;
  kind: TransactionKind;
}) {
  const t = useT();
  const parent = props.parent;
  const agg = props.agg;
  const kids = props.kids;
  const isOpen = props.expanded;
  const directEdit = props.editDirectBudgets.get(parent.id) ?? 0;
  const childrenDirectSum = kids.reduce(
    (s, k) => s + (props.budgetsByCategory.get(k.id)?.amount ?? 0),
    0
  );
  const totalEffective = agg.totalBudget;
  const pct =
    totalEffective > 0
      ? (agg.totalSpent / totalEffective) * 100
      : 0;
  const tint = computeTint(
    totalEffective,
    agg.totalSpent,
    pickColor(parent.id, parent.color ?? undefined),
    props.kind
  );
  // Padre senza figli: render flat (niente toggle).
  const hasChildren = kids.length > 0;
  return (
    <div
      key={parent.id}
      className="rounded-2xl border border-border/60 bg-card shadow-soft overflow-hidden"
    >
      {/* RIGA PADRE */}
      <div className="grid grid-cols-12 gap-3 items-center p-3.5">
        <div className="col-span-12 md:col-span-5 flex items-center gap-2 min-w-0">
          {hasChildren ? (
            <button
              type="button"
              onClick={() => props.onToggle()}
              className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary shrink-0 -ml-1"
              aria-expanded={isOpen}
              aria-label={isOpen ? "Comprimi" : "Espandi"}
            >
              {isOpen ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}
          <span
            className="h-3 w-3 rounded-full shrink-0"
            style={{
              background: pickColor(
                parent.id,
                parent.color ?? undefined
              ),
            }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="min-w-0 line-clamp-2 [overflow-wrap:anywhere] text-sm font-semibold">
                {parent.name}
              </p>
              {hasChildren ? (
                <Badge variant="outline" className="text-[10px]">
                  {t("budget.subcatsBadge", { n: kids.length })}
                </Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {t("budget.spentWord")}{" "}
              <span className="font-numeric font-medium text-foreground">
                {formatMoney(agg.totalSpent)}
              </span>
              {totalEffective > 0
                ? ` ${t("budget.ofWord")} ${formatMoney(totalEffective)}`
                : ""}
            </p>
            {(agg.derivedDirect || agg.derivedAnyChild) ? (
              <p className="text-[11px] text-primary flex items-center gap-1 mt-0.5">
                <Divide className="h-3 w-3" />
                {t("budget.derivedNote")}
              </p>
            ) : null}
          </div>
        </div>
        <div className="col-span-12 md:col-span-4">
          {/* Barra capped al 100% per non rompersi visualmente,
              il numero in % a destra invece va all'infinito. */}
          <Progress value={Math.min(100, pct)} tint={tint} />
        </div>
        <div className="col-span-8 md:col-span-2">
          <Input
            key={`${props.period}-${props.selected}-${props.editAccountId ?? "overall"}-${parent.id}-${directEdit}`}
            type="number"
            inputMode="decimal"
            step="10"
            min="0"
            defaultValue={directEdit || ""}
            onBlur={(e) => props.onSet(parent.id, e.target.value)}
            placeholder={
              agg.derivedDirect && agg.directBudget > 0
                ? formatMoney(agg.directBudget)
                : "0,00"
            }
            className="font-numeric text-right"
            title={
              hasChildren
                ? t("budget.directBudgetTitle")
                : t("budget.categoryBudgetTitle")
            }
          />
        </div>
        <div className="col-span-4 md:col-span-1 flex items-center justify-end">
          {totalEffective > 0 ? (
            <Badge variant={budgetBadgeVariant(pct / 100, props.kind)}>
              {Math.round(pct)}%
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">
              —
            </span>
          )}
        </div>
      </div>

      {/* BANNER BUDGET COMPLESSIVO — visibile e leggibile quando
          il padre ha sotto-categorie con budget proprio. Mostra
          chiaramente:
            Budget effettivo (=padre+figli)  €XYZ
            Diretto sul padre  €XX  +  Sotto-categorie  €YY
          Il colore primario lega il banner al brand e lo stacca
          dalla riga sopra. */}
      {hasChildren && (childrenDirectSum > 0 || agg.directBudget > 0) ? (
        <div className="grid grid-cols-12 gap-3 items-center px-3.5 py-2.5 border-t border-border/60 bg-accent/40">
          <div className="col-span-12 md:col-span-7 flex items-center gap-2.5 flex-wrap">
            <Badge variant="primary" className="gap-1.5 text-[10px]">
              <Wallet className="h-3 w-3" />
              {t("budget.effective")}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {t("budget.directLabel")}{" "}
              <span className="font-numeric font-semibold text-foreground">
                {formatMoney(agg.directBudget)}
              </span>
            </span>
            <span className="text-muted-foreground">+</span>
            <span className="text-xs text-muted-foreground">
              {t("budget.subcatLabel")}{" "}
              <span className="font-numeric font-semibold text-foreground">
                {formatMoney(childrenDirectSum)}
              </span>
            </span>
          </div>
          <div className="col-span-12 md:col-span-5 flex items-center justify-end gap-2">
            <span className="text-xs text-muted-foreground">
              {t("budget.totalLabel")}
            </span>
            <span className="font-numeric text-base font-bold text-primary">
              {formatMoney(totalEffective)}
            </span>
          </div>
        </div>
      ) : null}

      {/* RIGHE FIGLIE — visibili solo se padre espanso */}
      {hasChildren && isOpen ? (
        <div className="border-t border-border/60 bg-secondary/30 divide-y divide-border/40">
          {kids.map((child) => {
            const cBudgetInfo = props.budgetsByCategory.get(child.id);
            const cBudget = cBudgetInfo?.amount ?? 0;
            const cDirectEdit =
              props.editDirectBudgets.get(child.id) ?? 0;
            const cSpent = props.spentByCategory.get(child.id) ?? 0;
            const cPct =
              cBudget > 0 ? (cSpent / cBudget) * 100 : 0;
            const cTint = computeTint(
              cBudget,
              cSpent,
              pickColor(child.id, child.color ?? undefined),
              props.kind
            );
            return (
              <div
                key={child.id}
                className="grid grid-cols-12 gap-3 items-center px-3.5 py-2.5 pl-12"
              >
                <div className="col-span-12 md:col-span-5 flex items-center gap-2 min-w-0">
                  <span className="text-muted-foreground text-xs">
                    ↳
                  </span>
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{
                      background: pickColor(
                        child.id,
                        child.color ?? undefined
                      ),
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 [overflow-wrap:anywhere] text-sm">
                      {child.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {t("budget.spentWord")} {formatMoney(cSpent)}
                      {cBudget > 0
                        ? ` ${t("budget.ofWord")} ${formatMoney(cBudget)}`
                        : ""}
                    </p>
                    {cBudgetInfo?.derived ? (
                      <p className="text-[10px] text-primary flex items-center gap-1">
                        <Divide className="h-2.5 w-2.5" />
                        {t("budget.derivedSmall")}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="col-span-12 md:col-span-4">
                  <Progress
                    value={Math.min(100, cPct)}
                    tint={cTint}
                  />
                </div>
                <div className="col-span-8 md:col-span-2">
                  <Input
                    key={`${props.period}-${props.selected}-${props.editAccountId ?? "overall"}-${child.id}-${cDirectEdit}`}
                    type="number"
                    inputMode="decimal"
                    step="10"
                    min="0"
                    defaultValue={cDirectEdit || ""}
                    onBlur={(e) =>
                      props.onSet(child.id, e.target.value)
                    }
                    placeholder={
                      cBudgetInfo?.derived && cBudget > 0
                        ? formatMoney(cBudget)
                        : "0,00"
                    }
                    className="font-numeric text-right"
                  />
                </div>
                <div className="col-span-4 md:col-span-1 flex items-center justify-end">
                  {cBudget > 0 ? (
                    <Badge
                      variant={
                        cSpent > cBudget
                          ? "expense"
                          : cPct > 85
                            ? "warn"
                            : "income"
                      }
                    >
                      {Math.round(cPct)}%
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      —
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
