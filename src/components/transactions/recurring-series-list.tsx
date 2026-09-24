"use client";

import * as React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  ChevronDown,
  Pencil,
  Play,
  Repeat,
  StopCircle,
  Trash2,
} from "lucide-react";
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
import { useToast } from "@/components/ui/toaster";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { useStore } from "@/lib/store";
import { useScopedStore, useSharedScope } from "@/lib/groups/scope-context";
import { useT } from "@/lib/i18n/locale-context";
import type { RecurrenceFrequency } from "@/lib/recurrence";
import {
  generatedFor,
  nextOccurrence,
  ruleStatus,
  type RuleStatus,
} from "@/lib/recurring-rules";
import type { RecurringRule, Transaction } from "@/lib/types";
import { cn, errorMessage, formatDate, formatMoney } from "@/lib/utils";
import { EditRuleDialog } from "./edit-series-dialog";
import { askConfirm } from "@/components/ui/confirm";

// =============================================================================
// Vista "Ricorrenti" — una scheda per REGOLA, apribile sui movimenti generati.
// =============================================================================
// I movimenti futuri non esistono: nascono quando la loro data arriva. Quindi
// qui non si "cancellano le occorrenze future" — si spegne la regola.
//
// Segue la persona scelta, come il resto della pagina: guardando un altro
// membro si vedono i SUOI ricorrenti sui conti condivisi, e col permesso di
// modifica si modificano, fermano ed eliminano come i miei.
// =============================================================================

const FREQ_LABEL: Record<RecurrenceFrequency, string> = {
  weekly: "rec.freqWeeklyShort",
  monthly: "rec.freqMonthlyShort",
  quarterly: "rec.freqQuarterlyShort",
  yearly: "rec.freqYearlyShort",
};

const STATUS_BADGE: Record<
  RuleStatus,
  { label: string; hint: string; variant: "primary" | "outline" | "warn" }
> = {
  active: { label: "rec.active", hint: "", variant: "primary" },
  stopped: {
    label: "rec.stopped",
    hint: "rec.stoppedHint",
    variant: "warn",
  },
  finished: {
    label: "rec.finished",
    hint: "rec.finishedHint",
    variant: "outline",
  },
};

export function RecurringSeriesList({
  onEditOccurrence,
}: {
  /** Apre il dialog di modifica del singolo movimento (quello della pagina). */
  onEditOccurrence: (tx: Transaction) => void;
}) {
  const t = useT();
  // Le MIE regole dallo store non filtrato; nomi, conti e movimenti generati
  // da quello della persona scelta, che li ha tutti (anche quelli altrui).
  const mine = useStore();
  const store = useScopedStore();
  const share = useSharedScope();
  const toast = useToast();
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [editing, setEditing] = React.useState<RecurringRule | null>(null);
  const [confirmDelete, setConfirmDelete] =
    React.useState<RecurringRule | null>(null);

  const isTheirs = React.useCallback(
    (rule: RecurringRule) => !mine.recurringRules.some((r) => r.id === rule.id),
    [mine.recurringRules]
  );

  const rules = React.useMemo(() => {
    // Prima gli attivi, per prossima occorrenza più vicina: è quello che
    // interessa davvero guardando questa pagina.
    const withMeta = store.recurringRules.map((r) => ({
      rule: r,
      status: ruleStatus(r),
      next: nextOccurrence(r),
      // Mia, o su un conto altrui col permesso di modifica.
      editable: !isTheirs(r) || share.editableAccountIds.has(r.accountId),
    }));
    return withMeta.sort((a, b) => {
      const aActive = a.status === "active";
      const bActive = b.status === "active";
      if (aActive !== bActive) return aActive ? -1 : 1;
      if (aActive) return (a.next ?? "").localeCompare(b.next ?? "");
      return b.rule.startDate.localeCompare(a.rule.startDate);
    });
  }, [store.recurringRules, isTheirs, share.editableAccountIds]);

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

  const setActive = async (rule: RecurringRule, active: boolean) => {
    try {
      if (isTheirs(rule)) await share.updateSharedRule({ ...rule, active });
      else await mine.updateRecurringRule({ ...rule, active });
      toast.success(t(active ? "rec.resumed" : "rec.stopped_toast"));
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    }
  };

  const runDelete = async () => {
    const rule = confirmDelete;
    setConfirmDelete(null);
    if (!rule) return;
    try {
      if (isTheirs(rule)) await share.deleteSharedRule(rule.id);
      else await mine.deleteRecurringRule(rule.id);
      toast.success(t("rec.deletedRule"));
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    }
  };

  if (rules.length === 0) {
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
        {rules.map(({ rule, status, next, editable }) => {
          const open = expanded.has(rule.id);
          const generated = generatedFor(rule, store.transactions);
          const isIncome = rule.kind === "income";
          const badge = STATUS_BADGE[status];
          return (
            <Card
              key={rule.id}
              className={cn(status !== "active" && "opacity-80")}
            >
              <CardContent className="p-3 md:p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggle(rule.id)}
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
                          {rule.vendor || t("txrow.noVendor")}
                        </span>
                        <Badge variant={badge.variant}>{t(badge.label)}</Badge>
                        <Badge variant="outline">
                          {t(FREQ_LABEL[rule.frequency])}
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span
                          className={cn(
                            "font-numeric font-medium",
                            isIncome ? "text-income" : "text-expense"
                          )}
                        >
                          {formatMoney(rule.amount)}
                        </span>
                        {status === "active" && next ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <CalendarClock className="h-3.5 w-3.5" />
                            {t("rec.next", { date: formatDate(next) })}
                          </span>
                        ) : (
                          <span>{t(badge.hint)}</span>
                        )}
                        <span>
                          {t(
                            generated.length === 1
                              ? "rec.generated_one"
                              : "rec.generated_other",
                            { n: generated.length }
                          )}
                        </span>
                        {rule.endDate ? (
                          <span>
                            {t("rec.until", {
                              date: formatDate(rule.endDate),
                            })}
                          </span>
                        ) : (
                          <span>{t("rec.noEnd")}</span>
                        )}
                      </div>
                    </div>
                  </button>

                  {editable ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing(rule)}
                      title={t("rec.editTitle")}
                    >
                      <Pencil className="h-4 w-4" />
                      <span className="sr-only md:not-sr-only">
                        {t("rec.edit")}
                      </span>
                    </Button>
                    {status === "stopped" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-income"
                        onClick={() => setActive(rule, true)}
                        title={t("rec.resumeTitle")}
                      >
                        <Play className="h-4 w-4" />
                        <span className="sr-only md:not-sr-only">
                          {t("rec.resume")}
                        </span>
                      </Button>
                    ) : status === "active" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-warn"
                        onClick={() => setActive(rule, false)}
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
                      onClick={() => setConfirmDelete(rule)}
                      title={t("rec.deleteRuleTitle")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  ) : null}
                </div>

                {open ? (
                  <div className="mt-2 border-t border-border/60 pt-1">
                    {generated.length === 0 ? (
                      <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                        {t("rec.noneYet")}
                      </p>
                    ) : (
                      generated.map((tx) => {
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
                              store.canEditTx(tx)
                                ? () => onEditOccurrence(tx)
                                : undefined
                            }
                            onDelete={!store.canEditTx(tx) ? undefined : async () => {
                              // Stessa conferma della lista principale:
                              // qui il cestino è a un pixel dalla matita.
                              if (
                                !await askConfirm(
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
                            }}
                          />
                        );
                      })
                    )}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("rec.deleteRuleTitle")}</DialogTitle>
            <DialogDescription>
              {confirmDelete
                ? t("rec.deleteRuleDesc", {
                    n: generatedFor(confirmDelete, store.transactions).length,
                  })
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="outline"
              className="text-expense border-expense/40 hover:bg-expense-soft"
              onClick={runDelete}
            >
              {t("rec.deleteRule")}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <EditRuleDialog rule={editing} onClose={() => setEditing(null)} />
    </>
  );
}
