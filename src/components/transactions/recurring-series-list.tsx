"use client";

import * as React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ChevronDown,
  Pencil,
  Repeat,
  StopCircle,
  Trash2,
} from "lucide-react";
import { useToast } from "@/components/ui/toaster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { isPending } from "@/lib/analytics";
import { useScopedStore } from "@/lib/groups/scope-context";
import { useT } from "@/lib/i18n/locale-context";
import { buildRecurringSeries, type RecurringSeries } from "@/lib/recurring-series";
import type { RecurrenceFrequency } from "@/lib/recurrence";
import type { Transaction } from "@/lib/types";
import { cn, errorMessage, formatDate, formatMoney } from "@/lib/utils";
import { EditSeriesDialog } from "./edit-series-dialog";

// =============================================================================
// Vista "Movimenti ricorrenti" — una scheda per SERIE, apribile a tendina.
// =============================================================================
// Le occorrenze sono righe vere già scritte (vedi lib/recurring-series.ts): qui
// si vedono raggruppate per serie, con lo stato in chiaro (Attivo / Interrotto)
// così non resta il dubbio se un ricorrente stia ancora andando avanti.
// =============================================================================

const FREQ_LABEL: Record<RecurrenceFrequency, string> = {
  weekly: "rec.freqWeeklyShort",
  monthly: "rec.freqMonthlyShort",
  quarterly: "rec.freqQuarterlyShort",
  yearly: "rec.freqYearlyShort",
};

export function RecurringSeriesList({
  onEditOccurrence,
}: {
  /** Apre il dialog di modifica del singolo movimento (quello della pagina). */
  onEditOccurrence: (tx: Transaction) => void;
}) {
  const t = useT();
  const store = useScopedStore();
  const toast = useToast();
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [editing, setEditing] = React.useState<RecurringSeries | null>(null);
  const [confirm, setConfirm] = React.useState<{
    series: RecurringSeries;
    mode: "stop" | "deleteAll";
  } | null>(null);

  const series = React.useMemo(
    () => buildRecurringSeries(store.transactions),
    [store.transactions]
  );
  const categoryById = React.useMemo(
    () => new Map(store.categories.map((c) => [c.id, c])),
    [store.categories]
  );
  const accountById = React.useMemo(
    () => new Map(store.accounts.map((a) => [a.id, a])),
    [store.accounts]
  );

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const runConfirm = async () => {
    if (!confirm) return;
    const { series: s, mode } = confirm;
    setConfirm(null);
    try {
      if (mode === "stop") {
        // Solo le occorrenze non ancora arrivate: quelle passate sono movimenti
        // realmente avvenuti e non si toccano.
        const ids = s.items.filter((x) => isPending(x)).map((x) => x.id);
        if (!ids.length) return;
        const n = await store.bulkDeleteTransactions(ids);
        toast.success(t("rec.stopped_toast", { n }));
      } else {
        const n = await store.bulkDeleteTransactions(s.items.map((x) => x.id));
        toast.success(t("rec.deletedAll", { n }));
      }
    } catch (e) {
      toast.error(t("tx.bulkDeleteFailed"), errorMessage(e));
    }
  };

  if (series.length === 0) {
    return (
      <EmptyState
        icon={Repeat}
        title={t("rec.empty")}
        description={t("rec.emptyHint")}
      />
    );
  }

  return (
    <>
      <div className="space-y-3">
        {series.map((s) => {
          const open = expanded.has(s.id);
          const mine = s.items.every((x) => store.isMineTx(x));
          const editable = s.items.every((x) => store.canEditTx(x));
          const isIncome = s.kind === "income";
          return (
            <Card key={s.id} className={cn(!s.active && "opacity-80")}>
              <CardContent className="p-3 md:p-4">
                {/* --- intestazione della serie --- */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggle(s.id)}
                    aria-expanded={open}
                    title={open ? t("rec.collapse") : t("rec.expand")}
                    className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                  >
                    <ChevronDown
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                        open && "rotate-180"
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {isIncome ? (
                          <ArrowUpRight className="h-4 w-4 shrink-0 text-income" />
                        ) : (
                          <ArrowDownRight className="h-4 w-4 shrink-0 text-expense" />
                        )}
                        <span className="truncate font-medium">
                          {s.vendor || t("txrow.noVendor")}
                        </span>
                        <Badge variant={s.active ? "primary" : "outline"}>
                          {s.active ? t("rec.active") : t("rec.stopped")}
                        </Badge>
                        <Badge variant="outline">
                          {s.frequency
                            ? t(FREQ_LABEL[s.frequency])
                            : t("rec.freqUnknown")}
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span
                          className={cn(
                            "font-numeric font-medium",
                            isIncome ? "text-income" : "text-expense"
                          )}
                        >
                          {formatMoney(s.amount)}
                          {s.mixedAmount ? ` · ${t("rec.mixedAmount")}` : ""}
                        </span>
                        {s.active && s.nextDate ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <CalendarClock className="h-3.5 w-3.5" />
                            {t("rec.next", { date: formatDate(s.nextDate) })}
                          </span>
                        ) : (
                          <span>{t("rec.stoppedHint")}</span>
                        )}
                        <span>
                          {t("rec.progress", {
                            done: s.realizedCount,
                            total: s.items.length,
                          })}
                        </span>
                        {s.pendingCount > 0 ? (
                          <span>
                            {t(
                              s.pendingCount === 1
                                ? "rec.remaining_one"
                                : "rec.remaining_other",
                              { n: s.pendingCount }
                            )}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>

                  {/* --- azioni sulla SERIE --- */}
                  {mine ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing(s)}
                        title={t("rec.editTitle")}
                      >
                        <Pencil className="h-4 w-4" />
                        <span className="sr-only md:not-sr-only">
                          {t("rec.edit")}
                        </span>
                      </Button>
                      {s.active ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-warn"
                          onClick={() => setConfirm({ series: s, mode: "stop" })}
                          title={t("rec.stopTitle")}
                        >
                          <StopCircle className="h-4 w-4" />
                          <span className="sr-only md:not-sr-only">
                            {t("rec.stop")}
                          </span>
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-expense"
                        onClick={() =>
                          setConfirm({ series: s, mode: "deleteAll" })
                        }
                        title={t("rec.deleteAllTitle")}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : null}
                </div>

                {/* --- occorrenze --- */}
                {open ? (
                  <div className="mt-2 border-t border-border/60 pt-1">
                    {s.items.map((tx) => {
                      const cat = categoryById.get(tx.categoryId ?? "");
                      return (
                        <TransactionRow
                          key={tx.id}
                          transaction={tx}
                          category={cat ?? undefined}
                          parentCategory={
                            cat?.parentId
                              ? categoryById.get(cat.parentId)
                              : undefined
                          }
                          account={accountById.get(tx.accountId)}
                          onEdit={
                            store.isMineTx(tx)
                              ? () => onEditOccurrence(tx)
                              : undefined
                          }
                          onDelete={
                            editable
                              ? async () => {
                                  // Stessa conferma della lista principale: qui
                                  // il cestino è a un pixel dalla matita.
                                  if (
                                    !window.confirm(
                                      t("tx.confirmDeleteRow", {
                                        vendor:
                                          tx.vendor || t("tx.noVendorInline"),
                                      })
                                    )
                                  )
                                    return;
                                  try {
                                    await store.deleteTransaction(tx.id);
                                    toast.success(t("tx.deleted"));
                                  } catch (e) {
                                    toast.error(
                                      t("common.saveFailed"),
                                      errorMessage(e)
                                    );
                                  }
                                }
                              : undefined
                          }
                        />
                      );
                    })}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <ConfirmSeriesDialog
        state={confirm}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
      <EditSeriesDialog
        series={editing}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

function ConfirmSeriesDialog({
  state,
  onCancel,
  onConfirm,
}: {
  state: { series: RecurringSeries; mode: "stop" | "deleteAll" } | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useT();
  const stop = state?.mode === "stop";
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {stop ? t("rec.stopTitle") : t("rec.deleteAllTitle")}
          </DialogTitle>
          <DialogDescription>
            {state
              ? stop
                ? t("rec.stopDesc", { n: state.series.pendingCount })
                : t("rec.deleteAllDesc", {
                    n: state.series.items.length,
                    done: state.series.realizedCount,
                  })
              : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 pt-2">
          <Button
            variant="outline"
            className={
              stop
                ? "text-warn border-warn/40"
                : "text-expense border-expense/40 hover:bg-expense-soft"
            }
            onClick={onConfirm}
          >
            {stop ? t("rec.stopConfirm") : t("rec.deleteAll")}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
