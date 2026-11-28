"use client";

import * as React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { pickColor } from "@/components/charts/colors";
import { formatMoney, formatDate } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import { localizedVendorName } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { txInPeriod, getVendorBreakdownByPeriod } from "@/lib/analytics";
import type { BudgetPeriod, TransactionKind } from "@/lib/types";

// =============================================================================
// TopVendorsExpandable — lista fornitori con drill-down al click che mostra
// tutti i movimenti del fornitore nel periodo selezionato.
// =============================================================================

export function TopVendorsExpandable({
  vendors,
  period,
  periodKey,
  accountId,
  kind,
  emptyText,
}: {
  vendors: ReturnType<typeof getVendorBreakdownByPeriod>;
  period: BudgetPeriod;
  periodKey: string;
  accountId: string | null;
  kind: TransactionKind;
  emptyText: string;
}) {
  const store = useStore();
  const t = useT();
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (vendors.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }

  const accountById = new Map(store.accounts.map((a) => [a.id, a]));
  const categoryById = new Map(store.categories.map((c) => [c.id, c]));

  return (
    <ul className="space-y-2">
      {vendors.map((v) => {
        const isOpen = expanded.has(v.vendorId);
        // Movimenti di QUESTO fornitore nel periodo + scope
        const txs = store.transactions
          .filter(
            (t) =>
              t.vendorId === v.vendorId &&
              t.kind === kind &&
              txInPeriod(t.date, period, periodKey) &&
              (!accountId || t.accountId === accountId)
          )
          .sort((a, b) => (a.date < b.date ? 1 : -1));
        return (
          <li
            key={v.vendorId}
            className="rounded-xl border border-border/60 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => toggle(v.vendorId)}
              className="w-full text-left hover:bg-secondary/40 transition-colors px-3 py-2.5"
              aria-expanded={isOpen}
            >
              <div className="flex items-start gap-2">
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ background: v.color }}
                      />
                      <span className="font-medium min-w-0 line-clamp-2 [overflow-wrap:anywhere]">
                        {localizedVendorName(v.name)}
                      </span>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {t("reports.movCount", { n: v.count })}
                      </Badge>
                    </span>
                    <span className="font-numeric font-semibold shrink-0">
                      {formatMoney(v.amount)}
                    </span>
                  </div>
                  <Progress value={v.share * 100} tint={v.color} />
                </div>
              </div>
            </button>
            {isOpen ? (
              <div className="border-t border-border/60 bg-secondary/30 divide-y divide-border/40">
                {txs.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground italic">
                    {t("reports.noTxPeriod")}
                  </p>
                ) : (
                  txs.map((tx) => {
                    const acc = accountById.get(tx.accountId);
                    const cat = tx.categoryId
                      ? categoryById.get(tx.categoryId)
                      : null;
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center gap-3 px-3 py-2 text-xs"
                      >
                        <span className="font-numeric text-muted-foreground w-20 shrink-0">
                          {formatDate(tx.date)}
                        </span>
                        {cat ? (
                          // ⚠️ `shrink-0` senza un tetto di larghezza è ciò che
                          // faceva uscire la riga dalla card sul telefono: la
                          // targhetta non si stringe MAI, quindi un nome lungo
                          // spinge fuori tutto quello che le sta a destra. Il
                          // tetto + `truncate` sul testo la fanno accorciare con
                          // i puntini invece di sfondare.
                          <Badge
                            variant="outline"
                            className="text-[10px] gap-1 shrink-0 max-w-[8rem]"
                            style={
                              cat.color
                                ? {
                                    borderColor: `${cat.color}55`,
                                    color: cat.color,
                                    background: `${cat.color}10`,
                                  }
                                : undefined
                            }
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ background: pickColor(cat.id, cat.color ?? undefined) }}
                            />
                            <span className="line-clamp-1 [overflow-wrap:anywhere]">{cat.name}</span>
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground italic shrink-0">
                            {t("reports.noCatShort")}
                          </span>
                        )}
                        {acc ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-md bg-secondary/60 px-1.5 py-0.5 text-[10px] font-medium border-l-[3px] shrink-0 max-w-[7rem]"
                            style={{
                              borderLeftColor: acc.color,
                              color: acc.color,
                            }}
                            title={t("txrow.accountTitle", { name: acc.name })}
                          >
                            <span className="line-clamp-1 [overflow-wrap:anywhere]">{acc.name}</span>
                          </span>
                        ) : null}
                        <span className="min-w-0 flex-1 line-clamp-1 [overflow-wrap:anywhere] text-muted-foreground">
                          {tx.notes ?? ""}
                        </span>
                        <span
                          className={`font-numeric font-medium shrink-0 ${kind === "income" ? "text-income" : "text-expense"}`}
                        >
                          {formatMoney(tx.amount)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
