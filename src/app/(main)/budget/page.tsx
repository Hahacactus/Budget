"use client";

import * as React from "react";
import { Copy, Wallet, Layers } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTip } from "@/components/onboarding/page-tip";
import { AccountSwitcher } from "@/components/layout/account-switcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useToast } from "@/components/ui/toaster";
import { formatMoney } from "@/lib/utils";
import { getPeriodKey, prettyPeriodLabel } from "@/lib/analytics";
import type { BudgetPeriod, TransactionKind } from "@/lib/types";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { useBudgetUIState } from "@/lib/ui-state-context";
import {
  ACCOUNT_OVERALL,
  buildMonthOptions,
  buildQuarterOptions,
  buildYearOptions,
  previousPeriodKey,
  computeTint,
} from "./budget-helpers";
import { useBudgetData } from "./use-budget-data";
import { CategoryBudgetRow } from "@/components/budget/category-budget-row";
import { useT } from "@/lib/i18n/locale-context";

export default function BudgetPage() {
  const store = useStore();
  const { selectedAccountId, selectedLabel } = useAccount();
  const toast = useToast();
  const t = useT();
  const periodLabelT = (p: BudgetPeriod) => t(`budget.period_${p}`);
  const deriveLabelT = (p: BudgetPeriod) => t(`budget.derive_${p}`);
  const prevLabelT = (p: BudgetPeriod) => t(`budget.prev_${p}`);
  const today = React.useMemo(() => new Date(), []);

  // Periodo + chiave persistiti via UIStateContext (memoria di sessione).
  const [budgetUI, setBudgetUI] = useBudgetUIState();
  const period = budgetUI.period;
  const selected = budgetUI.selected;
  const setSelected = React.useCallback(
    (v: string) => setBudgetUI((s) => ({ ...s, selected: v })),
    [setBudgetUI]
  );
  const kind = budgetUI.kind;
  const isIncome = kind === "income";
  const setKind = React.useCallback(
    (v: TransactionKind) => setBudgetUI((s) => ({ ...s, kind: v })),
    [setBudgetUI]
  );

  const periodOptions = React.useMemo(() => {
    if (period === "monthly") return buildMonthOptions(today);
    if (period === "quarterly") return buildQuarterOptions(today);
    return buildYearOptions(today);
  }, [period, today]);

  const handlePeriodChange = (next: BudgetPeriod) => {
    setBudgetUI((s) => ({
      ...s,
      period: next,
      selected: getPeriodKey(today, next),
    }));
  };

  // Solo un conto MIO: guardando un altro membro il selettore in alto può
  // puntare un conto suo, e un budget con quell'id finirebbe nei miei dati.
  const myAccountOrNull = (id: string | null) =>
    id && store.accounts.some((a) => a.id === id) ? id : null;
  const [editAccountId, setEditAccountId] = React.useState<string | null>(() =>
    myAccountOrNull(selectedAccountId)
  );

  React.useEffect(() => {
    setEditAccountId(myAccountOrNull(selectedAccountId));
    // `myAccountOrNull` legge `store.accounts`, che cambia a ogni refresh: qui
    // interessa solo il cambio di selezione.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAccountId]);

  const editAccount = editAccountId
    ? store.accounts.find((a) => a.id === editAccountId)
    : null;

  const {
    categories,
    spentByCategory,
    budgetsByCategory,
    editDirectBudgets,
    parents,
    childrenByParent,
    parentAggregates,
    totalBudget,
    totalSpent,
  } = useBudgetData(period, selected, selectedAccountId, editAccountId, kind);

  const overallRatio = totalBudget > 0 ? totalSpent / totalBudget : 0;
  const remaining = totalBudget - totalSpent;

  // Espansione padri nella tabella categoria
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const toggleExpanded = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // ---- Mutations --------------------------------------------------------

  const handleSet = async (categoryId: string, raw: string) => {
    const amount = parseFloat(raw.replace(",", ".")) || 0;
    try {
      if (amount <= 0) {
        const existing = store.budgets.find(
          (b) =>
            b.monthKey === selected &&
            (b.period ?? "monthly") === period &&
            b.categoryId === categoryId &&
            b.accountId === editAccountId
        );
        if (existing) {
          await store.deleteBudget(existing.id);
          toast.success(t("budget.removed"));
        }
        return;
      }
      await store.setBudget(
        selected,
        categoryId,
        amount,
        editAccountId,
        period
      );
      toast.success(
        t("budget.saved"),
        t("budget.savedDetail", {
          amount: formatMoney(amount),
          derive: deriveLabelT(period),
          account: editAccount?.name ?? t("budget.overallShort"),
        })
      );
    } catch (err) {
      console.error("Salvataggio budget fallito:", err);
      const msg = (err as Error)?.message ?? String(err);
      if (isSchemaMissingError(err)) {
        toast.error(t("tx.schemaTitle"), t("tx.schemaBudgetDesc"), {
          label: t("tx.copySqlOpen"),
          onClick: async () => {
            const { copied } = await applySchemaFix();
            toast.info(
              copied ? t("tx.sqlCopied") : t("tx.sqlEditorOpen"),
              copied ? t("tx.sqlPaste") : t("tx.sqlManual")
            );
          },
        });
      } else {
        toast.error(t("common.saveFailed"), msg);
      }
    }
  };

  const copyFromPrevious = async () => {
    const prevKey = previousPeriodKey(selected, period);
    // Copia solo i budget del tipo (uscite/entrate) attualmente visibile.
    const kindCatIds = new Set(categories.map((c) => c.id));
    const prevBudgets = store.budgets.filter(
      (b) =>
        b.monthKey === prevKey &&
        (b.period ?? "monthly") === period &&
        b.accountId === editAccountId &&
        kindCatIds.has(b.categoryId)
    );
    if (prevBudgets.length === 0) {
      toast.info(
        t("budget.copyNone", {
          period: prevLabelT(period),
          account: editAccount?.name ?? t("budget.overallShort"),
        })
      );
      return;
    }
    try {
      for (const b of prevBudgets) {
        await store.setBudget(
          selected,
          b.categoryId,
          b.amount,
          editAccountId,
          period
        );
      }
      toast.success(t("budget.copied", { n: prevBudgets.length }));
    } catch (err) {
      toast.error(t("budget.copyFailed"), String((err as Error).message ?? err));
    }
  };

  const periodLabel = prettyPeriodLabel(period, selected);

  return (
    <div>
      <PageHeader
        title={t("budget.title")}
        description={t("budget.description", {
          kind: isIncome
            ? t("common.incomes").toLowerCase()
            : t("common.expenses").toLowerCase(),
          label: selectedLabel,
          period: periodLabelT(period).toLowerCase(),
        })}
        accountSwitcher={<AccountSwitcher />}
        actions={
          <>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger className="min-w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periodOptions.map((k) => (
                  <SelectItem key={k} value={k}>
                    {prettyPeriodLabel(period, k)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={copyFromPrevious}>
              <Copy className="h-4 w-4" />
              {t(`budget.copy_${period}`)}
            </Button>
          </>
        }
      />
      <PageTip pageKey="budget" titleKey="onboarding.tip.budget.title" bodyKey="onboarding.tip.budget.body" />

      <Tabs
        value={kind}
        onValueChange={(v) => setKind(v as TransactionKind)}
        className="mb-3"
      >
        <TabsList>
          <TabsTrigger value="expense">{t("common.expenses")}</TabsTrigger>
          <TabsTrigger value="income">{t("common.incomes")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <Tabs
        value={period}
        onValueChange={(v) => handlePeriodChange(v as BudgetPeriod)}
        className="mb-4"
      >
        <TabsList>
          <TabsTrigger value="monthly">{t("budget.period_monthly")}</TabsTrigger>
          <TabsTrigger value="quarterly">
            {t("budget.period_quarterly")}
          </TabsTrigger>
          <TabsTrigger value="yearly">{t("budget.period_yearly")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-center gap-3 p-4 text-sm">
          <Layers className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="text-muted-foreground">{t("budget.writingOn")}</span>
          <Select
            value={editAccountId ?? ACCOUNT_OVERALL}
            onValueChange={(v) =>
              setEditAccountId(v === ACCOUNT_OVERALL ? null : v)
            }
          >
            <SelectTrigger className="min-w-[220px] w-auto">
              <SelectValue>
                {editAccountId === null ? (
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-foreground/40" />
                    {t("budget.overall")}
                  </span>
                ) : editAccount ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: editAccount.color }}
                    />
                    {editAccount.name}
                  </span>
                ) : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ACCOUNT_OVERALL}>
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-foreground/40" />
                  {t("budget.overall")}
                </span>
              </SelectItem>
              {store.accounts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: a.color }}
                    />
                    {a.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground ml-auto">
            {editAccountId === null
              ? t("budget.overallNote")
              : t("budget.accountNote")}
          </span>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-3 mb-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              {isIncome ? t("budget.targetIncome") : t("budget.totalBudget")}
            </p>
            <p className="mt-2 font-numeric text-2xl font-semibold">
              {formatMoney(totalBudget)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{periodLabel}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              {isIncome ? t("budget.received") : t("budget.spent")}
            </p>
            <p
              className={`mt-2 font-numeric text-2xl font-semibold ${isIncome ? "text-income" : "text-expense"}`}
            >
              {formatMoney(totalSpent)}
            </p>
            <Progress
              value={totalBudget > 0 ? Math.min(100, overallRatio * 100) : 0}
              tint={
                isIncome
                  ? computeTint(totalBudget, totalSpent, undefined, "income")
                  : totalBudget > 0 && totalSpent > totalBudget
                    ? "hsl(var(--expense))"
                    : "hsl(var(--income))"
              }
              className="mt-3"
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              {isIncome ? t("budget.toReceive") : t("budget.available")}
            </p>
            {isIncome ? (
              <>
                <p
                  className={`mt-2 font-numeric text-2xl font-semibold ${remaining <= 0 ? "text-income" : "text-foreground"}`}
                >
                  {formatMoney(Math.max(0, remaining))}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {totalBudget > 0
                    ? remaining <= 0
                      ? t("budget.targetExceeded", {
                          x: formatMoney(-remaining),
                        })
                      : t("budget.pctOfTarget", {
                          pct: Math.round(overallRatio * 100),
                        })
                    : t("budget.noTarget")}
                </p>
              </>
            ) : (
              <>
                <p
                  className={`mt-2 font-numeric text-2xl font-semibold ${remaining >= 0 ? "text-income" : "text-expense"}`}
                >
                  {formatMoney(remaining)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {totalBudget > 0
                    ? t("budget.pctRemaining", {
                        pct: Math.max(0, Math.round((1 - overallRatio) * 100)),
                      })
                    : t("budget.noBudget")}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="h-4 w-4" />
            {t("budget.byCategory", { period: periodLabel })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title={t("budget.emptyTitle")}
              description={t("budget.emptyDesc", {
                kind: isIncome
                  ? t("common.typeIncome").toLowerCase()
                  : t("common.typeExpense").toLowerCase(),
              })}
            />
          ) : (
            <div className="space-y-3">
              {parents.map((parent) => {
                const agg = parentAggregates.get(parent.id);
                if (!agg) return null;
                const kids = childrenByParent.get(parent.id) ?? [];
                const isOpen = expanded.has(parent.id);
                return (
                  <CategoryBudgetRow
                    key={parent.id}
                    parent={parent}
                    agg={agg}
                    kids={kids}
                    expanded={isOpen}
                    onToggle={() => toggleExpanded(parent.id)}
                    onSet={handleSet}
                    budgetsByCategory={budgetsByCategory}
                    editDirectBudgets={editDirectBudgets}
                    spentByCategory={spentByCategory}
                    period={period}
                    selected={selected}
                    editAccountId={editAccountId}
                    kind={kind}
                  />
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
