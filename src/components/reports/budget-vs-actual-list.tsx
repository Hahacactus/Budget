"use client";

// =============================================================================
// BudgetVsActualList — accordion READ-ONLY per la scheda Report "Budget vs Reale"
// =============================================================================
// Rispecchia ESATTAMENTE lo stile visivo di CategoryBudgetRow (card rounded-2xl,
// griglia a 12 colonne, pallini colore, Progress, Badge, chevron di espansione,
// righe figlie indentate con marker "↳" + hint "Sparkles" per i valori derivati).
//
// Differenze rispetto all'editor:
//   - NIENTE colonna <Input>: i dati sono in sola lettura → label e Progress
//     vengono allargate per riempire lo spazio liberato (5+4+2+1 → 7+4+1).
//   - NIENTE banner "Budget effettivo": qui non serve.
//
// I dati arrivano già pronti da getBudgetVsActualTree (vedi src/lib/analytics/
// budget.ts): ogni padre aggrega budget e speso dei figli. Questo componente si
// limita a renderizzarli.

import * as React from "react";
import { Sparkles, ChevronDown, ChevronRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/utils";
import { pickColor } from "@/components/charts/colors";
import {
  computeTint,
  budgetBadgeVariant,
} from "@/app/(main)/budget/budget-helpers";
import type { TransactionKind } from "@/lib/types";
import type { BudgetVsActualParent } from "@/lib/analytics";

export function BudgetVsActualList({
  data,
  kind,
}: {
  data: BudgetVsActualParent[];
  kind: TransactionKind;
}) {
  // Stato di espansione locale per id-categoria (stesso pattern della pagina
  // budget): un Set con toggle che aggiunge/rimuove l'id del padre.
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const toggle = (parentId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(parentId)) next.delete(parentId);
      else next.add(parentId);
      return next;
    });
  };

  // La pagina renderizza il proprio empty-state: qui niente da mostrare.
  if (data.length === 0) return null;

  return (
    <div className="space-y-3">
      {data.map((parent) => {
        const hasChildren = parent.children.length > 0;
        const isOpen = expanded.has(parent.categoryId);
        const parentColor = pickColor(
          parent.categoryId,
          parent.color ?? undefined
        );
        return (
          <div
            key={parent.categoryId}
            className="rounded-2xl border border-border/60 bg-card shadow-soft overflow-hidden"
          >
            {/* RIGA PADRE (sola lettura) */}
            <div className="grid grid-cols-12 gap-3 items-center p-3.5">
              <div className="col-span-12 md:col-span-7 flex items-center gap-2 min-w-0">
                {hasChildren ? (
                  <button
                    type="button"
                    onClick={() => toggle(parent.categoryId)}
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
                  style={{ background: parentColor }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="truncate text-sm font-semibold">
                      {parent.name}
                    </p>
                    {hasChildren ? (
                      <Badge variant="outline" className="text-[10px]">
                        {parent.children.length} sotto-cat.
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Speso{" "}
                    <span className="font-numeric font-medium text-foreground">
                      {formatMoney(parent.totalActual)}
                    </span>{" "}
                    di {formatMoney(parent.effectiveBudget)}
                  </p>
                  {parent.derived ? (
                    <p className="text-[11px] text-primary flex items-center gap-1 mt-0.5">
                      <Sparkles className="h-3 w-3" />
                      Alcuni valori derivano da budget periodo più ampio
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="col-span-12 md:col-span-4">
                {/* Barra capped al 100% per non rompersi visivamente; il numero
                    in % a destra invece va all'infinito. */}
                <Progress
                  value={Math.min(100, parent.ratio * 100)}
                  tint={computeTint(
                    parent.effectiveBudget,
                    parent.totalActual,
                    parentColor,
                    kind
                  )}
                />
              </div>
              <div className="col-span-12 md:col-span-1 flex items-center justify-end">
                <Badge variant={budgetBadgeVariant(parent.ratio, kind)}>
                  {Math.round(parent.ratio * 100)}%
                </Badge>
              </div>
            </div>

            {/* RIGHE FIGLIE — visibili solo se padre espanso */}
            {hasChildren && isOpen ? (
              <div className="border-t border-border/60 bg-secondary/30 divide-y divide-border/40">
                {parent.children.map((child) => {
                  const childColor = pickColor(
                    child.categoryId,
                    child.color ?? undefined
                  );
                  // Quota del budget del padre consumata dal figlio (CASO B):
                  // 0..1, usata sia per la Progress che per il Badge.
                  const share = child.pctOfParentBudget ?? 0;
                  return (
                    <div
                      key={child.categoryId}
                      className="grid grid-cols-12 gap-3 items-center px-3.5 py-2.5 pl-12"
                    >
                      <div className="col-span-12 md:col-span-7 flex items-center gap-2 min-w-0">
                        <span className="text-muted-foreground text-xs">↳</span>
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ background: childColor }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">{child.name}</p>
                          {child.hasOwnBudget ? (
                            // CASO A — il figlio ha un budget proprio: confronto pieno.
                            <>
                              <p className="text-[11px] text-muted-foreground">
                                Speso {formatMoney(child.actual)} di{" "}
                                {formatMoney(child.budget)}
                              </p>
                              {child.derivedFrom ? (
                                <p className="text-[10px] text-primary flex items-center gap-1">
                                  <Sparkles className="h-2.5 w-2.5" />
                                  Deriva da budget periodo più ampio
                                </p>
                              ) : null}
                            </>
                          ) : (
                            // CASO B — nessun budget proprio: mostriamo la quota
                            // del budget del padre consumata da questo figlio.
                            <>
                              <p className="text-[11px] text-muted-foreground">
                                Speso {formatMoney(child.actual)}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                = {Math.round(share * 100)}% del budget di{" "}
                                {parent.name}
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="col-span-12 md:col-span-4">
                        {child.hasOwnBudget ? (
                          <Progress
                            value={Math.min(100, child.ratio * 100)}
                            tint={computeTint(
                              child.budget,
                              child.actual,
                              childColor,
                              kind
                            )}
                          />
                        ) : (
                          // Tint neutro: segnala che è una quota, non un budget proprio.
                          <Progress
                            value={Math.min(100, share * 100)}
                            tint={"hsl(var(--muted-foreground))"}
                          />
                        )}
                      </div>
                      <div className="col-span-12 md:col-span-1 flex items-center justify-end">
                        {child.hasOwnBudget ? (
                          <Badge variant={budgetBadgeVariant(child.ratio, kind)}>
                            {Math.round(child.ratio * 100)}%
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            {Math.round(share * 100)}%
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
