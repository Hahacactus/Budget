"use client";

import * as React from "react";
import Link from "next/link";
import {
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  Download,
  ChevronDown,
  ChevronRight,
  Store as StoreIcon,
  Sparkles,
  Info,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { AccountSwitcher } from "@/components/layout/account-switcher";
import { Button } from "@/components/ui/button";
import { exportWorkbook } from "@/lib/export";
import { useToast } from "@/components/ui/toaster";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CashflowChart } from "@/components/charts/cashflow-chart";
import { CategoryDonut } from "@/components/charts/category-donut";
import { BudgetBars } from "@/components/charts/budget-bars";
import { ComparisonBars } from "@/components/charts/comparison-bars";
import { YearOverlapChart } from "@/components/charts/year-overlap-chart";
import {
  CategoryHierarchyCompare,
  MultiDeltaCard,
  VendorCompareList,
} from "@/components/reports/compare-views";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import {
  getBudgetVsActual,
  getCategoryBreakdown,
  getCategoryBreakdownByPeriod,
  getCategoryHierarchyByPeriod,
  getCategoryHierarchyCompare,
  getMonthSummary,
  getPeriodSummary,
  getVendorBreakdownByPeriod,
  getVendorCompare,
  getYearMonthly,
  getYearSummary,
  prettyPeriodLabel,
  txInPeriod,
  type CategoryHierarchyNode,
} from "@/lib/analytics";
import { MONTHS_IT, formatDate, formatMoney, monthKey } from "@/lib/utils";
import { useReportsUIState } from "@/lib/ui-state-context";
import type { Account, BudgetPeriod, Transaction, Vendor } from "@/lib/types";

export default function ReportsPage() {
  const store = useStore();
  const { selectedAccountId, selectedLabel } = useAccount();
  const toast = useToast();
  const today = React.useMemo(() => new Date(), []);

  // Tutti i selettori (mese, anno, confronti, budget) sono persistiti via
  // UIStateContext. Quando l'utente va su un'altra pagina e poi torna in
  // /reports, le selezioni restano (memoria di sessione).
  const [reportsUI, setReportsUI] = useReportsUIState();
  const year = reportsUI.year;
  const month = reportsUI.month;
  const cmpQuarterA = reportsUI.cmpQuarterA;
  const cmpQuarterB = reportsUI.cmpQuarterB;
  const cmpYearA = reportsUI.cmpYearA;
  const cmpYearB = reportsUI.cmpYearB;
  const cmpYearC = reportsUI.cmpYearC;
  const cmpYearMetric = reportsUI.cmpYearMetric;
  const budgetPeriod = reportsUI.budgetPeriod;
  const budgetKey = reportsUI.budgetKey;
  const setYear = React.useCallback(
    (v: number) => setReportsUI((s) => ({ ...s, year: v })),
    [setReportsUI]
  );
  const setMonth = React.useCallback(
    (v: string) => setReportsUI((s) => ({ ...s, month: v })),
    [setReportsUI]
  );
  const setCmpQuarterA = React.useCallback(
    (v: string) => setReportsUI((s) => ({ ...s, cmpQuarterA: v })),
    [setReportsUI]
  );
  const setCmpQuarterB = React.useCallback(
    (v: string) => setReportsUI((s) => ({ ...s, cmpQuarterB: v })),
    [setReportsUI]
  );
  const setCmpYearA = React.useCallback(
    (v: number) => setReportsUI((s) => ({ ...s, cmpYearA: v })),
    [setReportsUI]
  );
  const setCmpYearB = React.useCallback(
    (v: number) => setReportsUI((s) => ({ ...s, cmpYearB: v })),
    [setReportsUI]
  );
  const setCmpYearC = React.useCallback(
    (v: number | null) => setReportsUI((s) => ({ ...s, cmpYearC: v })),
    [setReportsUI]
  );
  const setCmpYearMetric = React.useCallback(
    (v: "income" | "expense" | "balance") =>
      setReportsUI((s) => ({ ...s, cmpYearMetric: v })),
    [setReportsUI]
  );
  const setBudgetPeriod = React.useCallback(
    (v: BudgetPeriod) => setReportsUI((s) => ({ ...s, budgetPeriod: v })),
    [setReportsUI]
  );
  const setBudgetKey = React.useCallback(
    (v: string) => setReportsUI((s) => ({ ...s, budgetKey: v })),
    [setReportsUI]
  );

  // Quando cambia period nel tab budget, riallineo la chiave al periodo
  // "che contiene oggi" del nuovo tipo (es. "2026-04" → "2026-Q2" o "2026").
  const handleBudgetPeriodChange = (next: BudgetPeriod) => {
    let nextKey: string;
    if (next === "monthly") nextKey = monthKey(today);
    else if (next === "quarterly") {
      const q = Math.ceil((today.getMonth() + 1) / 3);
      nextKey = `${today.getFullYear()}-Q${q}`;
    } else nextKey = String(today.getFullYear());
    setReportsUI((s) => ({ ...s, budgetPeriod: next, budgetKey: nextKey }));
  };

  const handleExport = () => {
    try {
      exportWorkbook(
        {
          accounts: store.accounts,
          categories: store.categories,
          vendors: store.vendors,
          transactions: store.transactions,
          budgets: store.budgets,
        },
        { year }
      );
      toast.success("Export completato", "File .xlsx scaricato.");
    } catch (e) {
      toast.error("Export non riuscito", String(e));
    }
  };

  // ===== DATI MENSILI =====
  const monthSummary = getMonthSummary(
    store.transactions,
    month,
    selectedAccountId
  );
  const expenseBreakdown = getCategoryBreakdown(
    store.transactions,
    store.categories,
    month,
    "expense",
    selectedAccountId
  );
  const incomeBreakdown = getCategoryBreakdown(
    store.transactions,
    store.categories,
    month,
    "income",
    selectedAccountId
  );
  const monthlyHierarchyExpense = getCategoryHierarchyByPeriod(
    store.transactions,
    store.categories,
    "monthly",
    month,
    "expense",
    selectedAccountId
  );
  const monthlyHierarchyIncome = getCategoryHierarchyByPeriod(
    store.transactions,
    store.categories,
    "monthly",
    month,
    "income",
    selectedAccountId
  );
  const monthlyVendors = getVendorBreakdownByPeriod(
    store.transactions,
    store.vendors,
    "monthly",
    month,
    "expense",
    selectedAccountId
  );

  // ===== DATI ANNUALI =====
  const yearly = getYearMonthly(store.transactions, year, selectedAccountId);
  const yearTotals = yearly.reduce(
    (acc, m) => ({
      income: acc.income + m.income,
      expense: acc.expense + m.expense,
    }),
    { income: 0, expense: 0 }
  );
  const yearKey = String(year);
  const yearExpenseDonut = getCategoryBreakdownByPeriod(
    store.transactions,
    store.categories,
    "yearly",
    yearKey,
    "expense",
    selectedAccountId
  );
  const yearIncomeDonut = getCategoryBreakdownByPeriod(
    store.transactions,
    store.categories,
    "yearly",
    yearKey,
    "income",
    selectedAccountId
  );
  const yearHierarchyExpense = getCategoryHierarchyByPeriod(
    store.transactions,
    store.categories,
    "yearly",
    yearKey,
    "expense",
    selectedAccountId
  );
  const yearHierarchyIncome = getCategoryHierarchyByPeriod(
    store.transactions,
    store.categories,
    "yearly",
    yearKey,
    "income",
    selectedAccountId
  );
  const yearVendors = getVendorBreakdownByPeriod(
    store.transactions,
    store.vendors,
    "yearly",
    yearKey,
    "expense",
    selectedAccountId
  );

  // ----- Confronto TRIMESTRE -----
  const cmpQuarterAData = getPeriodSummary(
    store.transactions,
    "quarterly",
    cmpQuarterA,
    selectedAccountId
  );
  const cmpQuarterBData = getPeriodSummary(
    store.transactions,
    "quarterly",
    cmpQuarterB,
    selectedAccountId
  );
  const quartersBars = [
    {
      metric: "Entrate",
      A: cmpQuarterAData.income,
      B: cmpQuarterBData.income,
    },
    {
      metric: "Uscite",
      A: cmpQuarterAData.expense,
      B: cmpQuarterBData.expense,
    },
    {
      metric: "Saldo",
      A: cmpQuarterAData.balance,
      B: cmpQuarterBData.balance,
    },
  ];
  // Hierarchy / vendor compare per trimestre (2-way A vs B)
  const quarterKeys = [cmpQuarterA, cmpQuarterB];
  const quarterKeyLabels = React.useMemo(() => {
    return {
      [cmpQuarterA]: prettyPeriodLabel("quarterly", cmpQuarterA),
      [cmpQuarterB]: prettyPeriodLabel("quarterly", cmpQuarterB),
    };
  }, [cmpQuarterA, cmpQuarterB]);
  const quarterCompareExpense = getCategoryHierarchyCompare(
    store.transactions,
    store.categories,
    "quarterly",
    quarterKeys,
    "expense",
    selectedAccountId
  );
  const quarterCompareIncome = getCategoryHierarchyCompare(
    store.transactions,
    store.categories,
    "quarterly",
    quarterKeys,
    "income",
    selectedAccountId
  );
  const quarterVendorsCompare = getVendorCompare(
    store.transactions,
    store.vendors,
    "quarterly",
    quarterKeys,
    "expense",
    selectedAccountId
  );

  // ----- Confronto ANNI (fino a 3) -----
  const cmpYearAData = getYearMonthly(
    store.transactions,
    cmpYearA,
    selectedAccountId
  );
  const cmpYearBData = getYearMonthly(
    store.transactions,
    cmpYearB,
    selectedAccountId
  );
  const cmpYearCData =
    cmpYearC !== null
      ? getYearMonthly(store.transactions, cmpYearC, selectedAccountId)
      : null;
  const cmpYearASummary = getYearSummary(
    store.transactions,
    cmpYearA,
    selectedAccountId
  );
  const cmpYearBSummary = getYearSummary(
    store.transactions,
    cmpYearB,
    selectedAccountId
  );
  const cmpYearCSummary =
    cmpYearC !== null
      ? getYearSummary(store.transactions, cmpYearC, selectedAccountId)
      : null;
  const yearsBars = [
    {
      metric: "Entrate",
      A: cmpYearASummary.income,
      B: cmpYearBSummary.income,
      ...(cmpYearCSummary ? { C: cmpYearCSummary.income } : {}),
    },
    {
      metric: "Uscite",
      A: cmpYearASummary.expense,
      B: cmpYearBSummary.expense,
      ...(cmpYearCSummary ? { C: cmpYearCSummary.expense } : {}),
    },
    {
      metric: "Saldo",
      A: cmpYearASummary.balance,
      B: cmpYearBSummary.balance,
      ...(cmpYearCSummary ? { C: cmpYearCSummary.balance } : {}),
    },
  ];
  // Chiavi annuali per hierarchy/vendor compare. Quando C non è impostato
  // restano solo A e B (2-way). Lo stringify dell'anno fa da chiave del periodo.
  const yearKeysCompare = React.useMemo(() => {
    const out = [String(cmpYearA), String(cmpYearB)];
    if (cmpYearC !== null) out.push(String(cmpYearC));
    return out;
  }, [cmpYearA, cmpYearB, cmpYearC]);
  const yearKeyLabels = React.useMemo(() => {
    const out: Record<string, string> = {
      [String(cmpYearA)]: String(cmpYearA),
      [String(cmpYearB)]: String(cmpYearB),
    };
    if (cmpYearC !== null) out[String(cmpYearC)] = String(cmpYearC);
    return out;
  }, [cmpYearA, cmpYearB, cmpYearC]);
  const yearCompareExpense = getCategoryHierarchyCompare(
    store.transactions,
    store.categories,
    "yearly",
    yearKeysCompare,
    "expense",
    selectedAccountId
  );
  const yearCompareIncome = getCategoryHierarchyCompare(
    store.transactions,
    store.categories,
    "yearly",
    yearKeysCompare,
    "income",
    selectedAccountId
  );
  const yearVendorsCompare = getVendorCompare(
    store.transactions,
    store.vendors,
    "yearly",
    yearKeysCompare,
    "expense",
    selectedAccountId
  );

  // ----- Budget vs Reale data -----
  const budgetVsActual = getBudgetVsActual(
    store.transactions,
    store.categories,
    store.budgets,
    budgetKey,
    selectedAccountId,
    budgetPeriod
  );
  const overBudget = budgetVsActual.filter((b) => b.ratio > 1);
  const closeToLimit = budgetVsActual.filter(
    (b) => b.ratio <= 1 && b.ratio > 0.85
  );

  // Opzioni dei selettori
  const months = React.useMemo(() => {
    const set = new Set<string>([monthKey(today)]);
    for (let i = -24; i <= 0; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      set.add(monthKey(d));
    }
    store.transactions.forEach((t) => set.add(monthKey(t.date)));
    return Array.from(set).sort().reverse();
  }, [store.transactions, today]);

  const years = React.useMemo(() => {
    const cur = today.getFullYear();
    const set = new Set<number>([cur, cur + 1]);
    store.transactions.forEach((t) => set.add(new Date(t.date).getFullYear()));
    return Array.from(set).sort((a, b) => b - a);
  }, [store.transactions, today]);

  // Lista trimestri disponibili: ultimi 8 trimestri + quelli con movimenti.
  // Ordine: dal più recente al più vecchio.
  const quarters = React.useMemo(() => {
    const set = new Set<string>();
    for (let i = -8; i <= 0; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i * 3, 1);
      const q = Math.ceil((d.getMonth() + 1) / 3);
      set.add(`${d.getFullYear()}-Q${q}`);
    }
    store.transactions.forEach((t) => {
      const d = new Date(t.date);
      const q = Math.ceil((d.getMonth() + 1) / 3);
      set.add(`${d.getFullYear()}-Q${q}`);
    });
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [store.transactions, today]);

  // Opzioni per il selettore Budget vs Reale (dipende dal periodo)
  const budgetKeyOptions = React.useMemo(() => {
    if (budgetPeriod === "monthly") return months;
    if (budgetPeriod === "yearly") return years.map(String);
    // Quarterly: gli ultimi 12 trimestri
    const set = new Set<string>();
    for (let i = -16; i <= 4; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i * 3, 1);
      const q = Math.ceil((d.getMonth() + 1) / 3);
      set.add(`${d.getFullYear()}-Q${q}`);
    }
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [budgetPeriod, months, years, today]);

  return (
    <div>
      <PageHeader
        title="Report e analisi"
        description={`Analisi dettagliata di entrate, uscite e budget per ${selectedLabel}.`}
        accountSwitcher={<AccountSwitcher />}
        actions={
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" />
            Esporta Excel
          </Button>
        }
      />

      <Tabs
        value={reportsUI.tab}
        onValueChange={(v) =>
          setReportsUI((s) => ({
            ...s,
            tab: v as typeof s.tab,
          }))
        }
      >
        <TabsList>
          <TabsTrigger value="month">Mensile</TabsTrigger>
          <TabsTrigger value="year">Annuale</TabsTrigger>
          <TabsTrigger value="compare">Confronto</TabsTrigger>
          <TabsTrigger value="budget">Budget vs Reale</TabsTrigger>
        </TabsList>

        {/* ============ MENSILE ============ */}
        <TabsContent value="month">
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Mese:</span>
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger className="max-w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {months.map((m) => {
                  const [y, mm] = m.split("-");
                  return (
                    <SelectItem key={m} value={m}>
                      {MONTHS_IT[Number(mm) - 1]} {y}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Riepilogo {monthSummary.label}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Row
                  label="Entrate"
                  amount={monthSummary.income}
                  tone="income"
                  icon={<TrendingUp className="h-4 w-4" />}
                />
                <Row
                  label="Uscite"
                  amount={monthSummary.expense}
                  tone="expense"
                  icon={<TrendingDown className="h-4 w-4" />}
                />
                <div className="rounded-xl bg-secondary/60 px-3 py-2">
                  <p className="text-xs text-muted-foreground">Saldo</p>
                  <p
                    className={`mt-0.5 font-numeric text-2xl font-semibold ${monthSummary.balance >= 0 ? "text-income" : "text-expense"}`}
                  >
                    {formatMoney(monthSummary.balance)}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Tasso di risparmio:{" "}
                  <span className="font-medium text-foreground">
                    {monthSummary.income > 0
                      ? `${((monthSummary.balance / monthSummary.income) * 100).toFixed(1)}%`
                      : "—"}
                  </span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Uscite per categoria</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryDonut
                  data={expenseBreakdown}
                  centerLabel="Uscite"
                  centerValue={monthSummary.expense}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Entrate per categoria</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryDonut
                  data={incomeBreakdown}
                  centerLabel="Entrate"
                  centerValue={monthSummary.income}
                />
              </CardContent>
            </Card>
          </div>

          {/* Drill-down padre → figlie con menu a tendina */}
          <div className="grid gap-4 lg:grid-cols-2 mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Uscite per categoria — dettaglio</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryHierarchyList
                  data={monthlyHierarchyExpense.hierarchy}
                  uncategorized={monthlyHierarchyExpense.uncategorizedAmount}
                  total={monthlyHierarchyExpense.totalAmount}
                  emptyText="Nessuna spesa per questo mese"
                  tone="expense"
                  transactions={store.transactions}
                  accounts={store.accounts}
                  vendors={store.vendors}
                  period="monthly"
                  periodKey={month}
                  scopeAccountId={selectedAccountId}
                  kind="expense"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Entrate per categoria — dettaglio</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryHierarchyList
                  data={monthlyHierarchyIncome.hierarchy}
                  uncategorized={monthlyHierarchyIncome.uncategorizedAmount}
                  total={monthlyHierarchyIncome.totalAmount}
                  emptyText="Nessuna entrata per questo mese"
                  tone="income"
                  transactions={store.transactions}
                  accounts={store.accounts}
                  vendors={store.vendors}
                  period="monthly"
                  periodKey={month}
                  scopeAccountId={selectedAccountId}
                  kind="income"
                />
              </CardContent>
            </Card>
          </div>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <StoreIcon className="h-4 w-4" />
                Top fornitori del mese
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TopVendorsExpandable
                vendors={monthlyVendors.slice(0, 8)}
                period="monthly"
                periodKey={month}
                accountId={selectedAccountId}
                emptyText="Nessun fornitore con spese in questo mese."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============ ANNUALE ============ */}
        <TabsContent value="year">
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Anno:</span>
            <Select
              value={String(year)}
              onValueChange={(v) => setYear(Number(v))}
            >
              <SelectTrigger className="max-w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Andamento + totali */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Andamento {year}</CardTitle>
              </CardHeader>
              <CardContent>
                <CashflowChart data={yearly} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Totali {year}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Row
                  label="Entrate annue"
                  amount={yearTotals.income}
                  tone="income"
                  icon={<TrendingUp className="h-4 w-4" />}
                />
                <Row
                  label="Uscite annue"
                  amount={yearTotals.expense}
                  tone="expense"
                  icon={<TrendingDown className="h-4 w-4" />}
                />
                <div className="rounded-xl bg-secondary/60 px-3 py-2">
                  <p className="text-xs text-muted-foreground">Saldo annuo</p>
                  <p
                    className={`mt-0.5 font-numeric text-2xl font-semibold ${yearTotals.income - yearTotals.expense >= 0 ? "text-income" : "text-expense"}`}
                  >
                    {formatMoney(yearTotals.income - yearTotals.expense)}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Tasso di risparmio annuo:{" "}
                  <span className="font-medium text-foreground">
                    {yearTotals.income > 0
                      ? `${(((yearTotals.income - yearTotals.expense) / yearTotals.income) * 100).toFixed(1)}%`
                      : "—"}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Spesa media mensile:{" "}
                  <span className="font-medium text-foreground">
                    {formatMoney(yearTotals.expense / 12)}
                  </span>
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Donut spese + entrate annuali */}
          <div className="grid gap-4 lg:grid-cols-2 mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Uscite per categoria — {year}</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryDonut
                  data={yearExpenseDonut}
                  centerLabel="Uscite"
                  centerValue={yearTotals.expense}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Entrate per categoria — {year}</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryDonut
                  data={yearIncomeDonut}
                  centerLabel="Entrate"
                  centerValue={yearTotals.income}
                />
              </CardContent>
            </Card>
          </div>

          {/* Drill-down padre → figlie ANNUALE */}
          <div className="grid gap-4 lg:grid-cols-2 mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Uscite per categoria — dettaglio {year}</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryHierarchyList
                  data={yearHierarchyExpense.hierarchy}
                  uncategorized={yearHierarchyExpense.uncategorizedAmount}
                  total={yearHierarchyExpense.totalAmount}
                  emptyText={`Nessuna spesa nel ${year}`}
                  tone="expense"
                  transactions={store.transactions}
                  accounts={store.accounts}
                  vendors={store.vendors}
                  period="yearly"
                  periodKey={yearKey}
                  scopeAccountId={selectedAccountId}
                  kind="expense"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Entrate per categoria — dettaglio {year}</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryHierarchyList
                  data={yearHierarchyIncome.hierarchy}
                  uncategorized={yearHierarchyIncome.uncategorizedAmount}
                  total={yearHierarchyIncome.totalAmount}
                  emptyText={`Nessuna entrata nel ${year}`}
                  tone="income"
                  transactions={store.transactions}
                  accounts={store.accounts}
                  vendors={store.vendors}
                  period="yearly"
                  periodKey={yearKey}
                  scopeAccountId={selectedAccountId}
                  kind="income"
                />
              </CardContent>
            </Card>
          </div>

          {/* Top fornitori annuale */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <StoreIcon className="h-4 w-4" />
                Top fornitori — {year}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TopVendorsExpandable
                vendors={yearVendors.slice(0, 12)}
                period="yearly"
                periodKey={yearKey}
                accountId={selectedAccountId}
                emptyText="Nessun fornitore con spese in questo anno."
              />
            </CardContent>
          </Card>

          {/* Dettaglio mese-per-mese ESPANDIBILE */}
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Dettaglio mese per mese</CardTitle>
            </CardHeader>
            <CardContent>
              <YearMonthsExpandable
                year={year}
                yearly={yearly}
                accountId={selectedAccountId}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============ CONFRONTO ============ */}
        <TabsContent value="compare">
          <div className="space-y-8">
            {/* ----------- CONFRONTO TRIMESTRALE ----------- */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  Confronta trimestre:
                </span>
                <Select value={cmpQuarterA} onValueChange={setCmpQuarterA}>
                  <SelectTrigger className="max-w-[180px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {quarters.map((q) => (
                      <SelectItem key={`qa-${q}`} value={q}>
                        {prettyPeriodLabel("quarterly", q)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">vs</span>
                <Select value={cmpQuarterB} onValueChange={setCmpQuarterB}>
                  <SelectTrigger className="max-w-[180px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {quarters.map((q) => (
                      <SelectItem key={`qb-${q}`} value={q}>
                        {prettyPeriodLabel("quarterly", q)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <DeltaCard
                  label="Entrate"
                  a={cmpQuarterAData.income}
                  b={cmpQuarterBData.income}
                  labelA={cmpQuarterAData.label}
                  labelB={cmpQuarterBData.label}
                  betterIfHigher
                />
                <DeltaCard
                  label="Uscite"
                  a={cmpQuarterAData.expense}
                  b={cmpQuarterBData.expense}
                  labelA={cmpQuarterAData.label}
                  labelB={cmpQuarterBData.label}
                  betterIfHigher={false}
                />
                <DeltaCard
                  label="Saldo"
                  a={cmpQuarterAData.balance}
                  b={cmpQuarterBData.balance}
                  labelA={cmpQuarterAData.label}
                  labelB={cmpQuarterBData.label}
                  betterIfHigher
                />
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    Confronto trimestrale
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ComparisonBars
                    data={quartersBars}
                    labelA={cmpQuarterAData.label}
                    labelB={cmpQuarterBData.label}
                  />
                </CardContent>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Uscite per categoria — dettaglio</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryHierarchyCompare
                      data={quarterCompareExpense.hierarchy}
                      uncategorizedByKey={
                        quarterCompareExpense.uncategorizedByKey
                      }
                      totalByKey={quarterCompareExpense.totalByKey}
                      keys={quarterKeys}
                      keyLabels={quarterKeyLabels}
                      emptyText="Nessuna spesa nei trimestri confrontati"
                      tone="expense"
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Entrate per categoria — dettaglio</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryHierarchyCompare
                      data={quarterCompareIncome.hierarchy}
                      uncategorizedByKey={
                        quarterCompareIncome.uncategorizedByKey
                      }
                      totalByKey={quarterCompareIncome.totalByKey}
                      keys={quarterKeys}
                      keyLabels={quarterKeyLabels}
                      emptyText="Nessuna entrata nei trimestri confrontati"
                      tone="income"
                    />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <StoreIcon className="h-4 w-4" />
                    Fornitori a confronto
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <VendorCompareList
                    vendors={quarterVendorsCompare}
                    keys={quarterKeys}
                    keyLabels={quarterKeyLabels}
                    emptyText="Nessun fornitore con spese nei trimestri confrontati."
                  />
                </CardContent>
              </Card>
            </section>

            {/* ----------- CONFRONTO ANNUALE (fino a 3) ----------- */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  Confronta anni (A è la baseline):
                </span>
                <Select
                  value={String(cmpYearA)}
                  onValueChange={(v) => setCmpYearA(Number(v))}
                >
                  <SelectTrigger className="max-w-[120px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={`ya-${y}`} value={String(y)}>
                        A · {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">vs</span>
                <Select
                  value={String(cmpYearB)}
                  onValueChange={(v) => setCmpYearB(Number(v))}
                >
                  <SelectTrigger className="max-w-[120px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={`yb-${y}`} value={String(y)}>
                        B · {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">vs</span>
                <Select
                  value={cmpYearC === null ? "__none__" : String(cmpYearC)}
                  onValueChange={(v) =>
                    setCmpYearC(v === "__none__" ? null : Number(v))
                  }
                >
                  <SelectTrigger className="max-w-[140px]">
                    <SelectValue placeholder="C (opz.)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">C · nessuno</SelectItem>
                    {years.map((y) => (
                      <SelectItem key={`yc-${y}`} value={String(y)}>
                        C · {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground ml-2">
                  Metrica nel grafico:
                </span>
                <Select
                  value={cmpYearMetric}
                  onValueChange={(v) =>
                    setCmpYearMetric(v as "income" | "expense" | "balance")
                  }
                >
                  <SelectTrigger className="max-w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Entrate</SelectItem>
                    <SelectItem value="expense">Uscite</SelectItem>
                    <SelectItem value="balance">Saldo</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <MultiDeltaCard
                  label="Entrate annue"
                  baseline={{
                    amount: cmpYearASummary.income,
                    label: String(cmpYearA),
                  }}
                  others={[
                    {
                      amount: cmpYearBSummary.income,
                      label: String(cmpYearB),
                    },
                    ...(cmpYearCSummary
                      ? [
                          {
                            amount: cmpYearCSummary.income,
                            label: String(cmpYearC),
                          },
                        ]
                      : []),
                  ]}
                  betterIfHigher
                />
                <MultiDeltaCard
                  label="Uscite annue"
                  baseline={{
                    amount: cmpYearASummary.expense,
                    label: String(cmpYearA),
                  }}
                  others={[
                    {
                      amount: cmpYearBSummary.expense,
                      label: String(cmpYearB),
                    },
                    ...(cmpYearCSummary
                      ? [
                          {
                            amount: cmpYearCSummary.expense,
                            label: String(cmpYearC),
                          },
                        ]
                      : []),
                  ]}
                  betterIfHigher={false}
                />
                <MultiDeltaCard
                  label="Saldo annuo"
                  baseline={{
                    amount: cmpYearASummary.balance,
                    label: String(cmpYearA),
                  }}
                  others={[
                    {
                      amount: cmpYearBSummary.balance,
                      label: String(cmpYearB),
                    },
                    ...(cmpYearCSummary
                      ? [
                          {
                            amount: cmpYearCSummary.balance,
                            label: String(cmpYearC),
                          },
                        ]
                      : []),
                  ]}
                  betterIfHigher
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Totali a confronto
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ComparisonBars
                      data={yearsBars}
                      labelA={String(cmpYearA)}
                      labelB={String(cmpYearB)}
                      labelC={
                        cmpYearC !== null ? String(cmpYearC) : undefined
                      }
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      {cmpYearMetric === "income"
                        ? "Entrate"
                        : cmpYearMetric === "expense"
                          ? "Uscite"
                          : "Saldo"}{" "}
                      mese per mese
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <YearOverlapChart
                      yearA={cmpYearAData}
                      yearB={cmpYearBData}
                      yearC={cmpYearCData ?? undefined}
                      labelA={String(cmpYearA)}
                      labelB={String(cmpYearB)}
                      labelC={
                        cmpYearC !== null ? String(cmpYearC) : undefined
                      }
                      metric={cmpYearMetric}
                    />
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Uscite per categoria — dettaglio</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryHierarchyCompare
                      data={yearCompareExpense.hierarchy}
                      uncategorizedByKey={
                        yearCompareExpense.uncategorizedByKey
                      }
                      totalByKey={yearCompareExpense.totalByKey}
                      keys={yearKeysCompare}
                      keyLabels={yearKeyLabels}
                      emptyText="Nessuna spesa negli anni confrontati"
                      tone="expense"
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Entrate per categoria — dettaglio</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryHierarchyCompare
                      data={yearCompareIncome.hierarchy}
                      uncategorizedByKey={
                        yearCompareIncome.uncategorizedByKey
                      }
                      totalByKey={yearCompareIncome.totalByKey}
                      keys={yearKeysCompare}
                      keyLabels={yearKeyLabels}
                      emptyText="Nessuna entrata negli anni confrontati"
                      tone="income"
                    />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <StoreIcon className="h-4 w-4" />
                    Fornitori a confronto
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <VendorCompareList
                    vendors={yearVendorsCompare}
                    keys={yearKeysCompare}
                    keyLabels={yearKeyLabels}
                    emptyText="Nessun fornitore con spese negli anni confrontati."
                  />
                </CardContent>
              </Card>
            </section>
          </div>
        </TabsContent>

        {/* ============ BUDGET vs REALE ============ */}
        <TabsContent value="budget">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Tabs
              value={budgetPeriod}
              onValueChange={(v) =>
                handleBudgetPeriodChange(v as BudgetPeriod)
              }
            >
              <TabsList>
                <TabsTrigger value="monthly">Mensile</TabsTrigger>
                <TabsTrigger value="quarterly">Trimestrale</TabsTrigger>
                <TabsTrigger value="yearly">Annuale</TabsTrigger>
              </TabsList>
            </Tabs>
            <span className="text-sm text-muted-foreground">Periodo:</span>
            <Select value={budgetKey} onValueChange={setBudgetKey}>
              <SelectTrigger className="max-w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {budgetKeyOptions.map((k) => (
                  <SelectItem key={k} value={k}>
                    {prettyPeriodLabel(budgetPeriod, k)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {budgetVsActual.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <AlertTriangle className="mx-auto h-8 w-8 text-warn" />
                <p className="mt-2 text-sm text-muted-foreground">
                  Nessun budget impostato per questo periodo. Vai nella sezione
                  Budget per pianificare le spese per categoria.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              <div className="grid gap-3 md:grid-cols-2">
                {overBudget.length > 0 ? (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <AlertTriangle className="h-4 w-4 text-expense" />
                        In sforamento
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2 text-sm">
                        {overBudget.map((b) => (
                          <li
                            key={b.categoryId}
                            className="flex items-center justify-between"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ background: b.color }}
                              />
                              {b.name}
                              {b.derivedFrom ? (
                                <Sparkles
                                  className="h-3 w-3 text-primary"
                                  aria-label={`Deriva da budget ${b.derivedFrom}`}
                                />
                              ) : null}
                            </span>
                            <Badge variant="expense">
                              +{formatMoney(b.delta)}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ) : null}
                {closeToLimit.length > 0 ? (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <AlertTriangle className="h-4 w-4 text-warn" />
                        Vicine al limite
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2 text-sm">
                        {closeToLimit.map((b) => (
                          <li
                            key={b.categoryId}
                            className="flex items-center justify-between"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ background: b.color }}
                              />
                              {b.name}
                              {b.derivedFrom ? (
                                <Sparkles
                                  className="h-3 w-3 text-primary"
                                  aria-label={`Deriva da budget ${b.derivedFrom}`}
                                />
                              ) : null}
                            </span>
                            <Badge variant="warn">
                              {Math.round(b.ratio * 100)}%
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ) : null}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Budget vs Reale</CardTitle>
                </CardHeader>
                <CardContent>
                  <BudgetBars data={budgetVsActual} />
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// =============================================================================
// CategoryHierarchyList — lista padri espandibili → figlie
// =============================================================================

function CategoryHierarchyList({
  data,
  uncategorized,
  total,
  emptyText,
  tone,
  transactions,
  accounts,
  vendors,
  period,
  periodKey,
  scopeAccountId,
  kind,
}: {
  data: CategoryHierarchyNode[];
  uncategorized: number;
  total: number;
  emptyText: string;
  tone: "income" | "expense";
  /** Sotto si dropa al livello dei singoli movimenti: ci servono le tx grezze
   *  + accounts/vendors per le label. La componente fa il filtering quando
   *  l'utente espande una sotto-cat. */
  transactions: Transaction[];
  accounts: Account[];
  vendors: Vendor[];
  period: BudgetPeriod;
  periodKey: string;
  scopeAccountId: string | null;
  kind: "income" | "expense";
}) {
  // expanded contiene un set di "id" (parent.id, child.id, oppure
  // "${parent.id}::direct" per la riga "direttamente sul padre"). Usiamo
  // Set generico per evitare di doppiare lo stato.
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (data.length === 0 && uncategorized === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <ul className="space-y-2">
      {data.map((node) => {
        const isOpen = expanded.has(node.parent.id);
        const hasChildren = node.children.length > 0;
        const directOpen = expanded.has(`${node.parent.id}::direct`);
        return (
          <li
            key={node.parent.id}
            className="rounded-xl border border-border/60 overflow-hidden"
          >
            {/* RIGA PADRE — sempre clickable: se ha figli mostra le sotto,
                sennò mostra direttamente i movimenti. */}
            <button
              type="button"
              onClick={() => toggle(node.parent.id)}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-secondary/50 cursor-pointer transition-colors"
              aria-expanded={isOpen}
            >
              {isOpen ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ background: node.parentColor }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm truncate">
                    {node.parent.name}
                  </span>
                  {hasChildren ? (
                    <Badge variant="outline" className="text-[10px]">
                      {node.children.length} sotto-cat.
                    </Badge>
                  ) : null}
                </div>
                <Progress
                  value={node.share * 100}
                  tint={node.parentColor}
                  className="mt-1.5"
                />
              </div>
              <div className="text-right shrink-0">
                <p
                  className={`font-numeric font-semibold text-sm ${tone === "income" ? "text-income" : "text-expense"}`}
                >
                  {formatMoney(node.totalAmount)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {(node.share * 100).toFixed(1)}% del totale
                </p>
              </div>
            </button>

            {/* LIVELLO 2 — se padre espanso, mostra figli + "direttamente sul padre".
                Se non ha figli, mostra direttamente i movimenti del padre. */}
            {isOpen ? (
              <div className="border-t border-border/60 bg-secondary/30">
                {!hasChildren ? (
                  // Padre senza figli → drop diretto ai movimenti
                  <CategoryMovementsList
                    transactions={transactions}
                    accounts={accounts}
                    vendors={vendors}
                    period={period}
                    periodKey={periodKey}
                    scopeAccountId={scopeAccountId}
                    kind={kind}
                    categoryId={node.parent.id}
                    tone={tone}
                  />
                ) : (
                  <>
                    {/* Riga "direttamente sul padre" — espandibile */}
                    {node.directAmount > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => toggle(`${node.parent.id}::direct`)}
                          className="w-full flex items-center gap-3 px-3 py-2 pl-10 hover:bg-secondary/50 cursor-pointer transition-colors text-left"
                          aria-expanded={directOpen}
                        >
                          {directOpen ? (
                            <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
                          ) : (
                            <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                          )}
                          <span className="h-1.5 w-1.5 rounded-full bg-foreground/40 shrink-0" />
                          <span className="text-xs flex-1 italic text-muted-foreground">
                            Direttamente sul padre
                          </span>
                          <span className="text-xs font-numeric">
                            {formatMoney(node.directAmount)}
                          </span>
                          <span className="text-[11px] text-muted-foreground w-12 text-right">
                            {(
                              (node.directAmount / node.totalAmount) *
                              100
                            ).toFixed(0)}
                            %
                          </span>
                        </button>
                        {directOpen ? (
                          <div className="border-t border-border/40 bg-card/50">
                            <CategoryMovementsList
                              transactions={transactions}
                              accounts={accounts}
                              vendors={vendors}
                              period={period}
                              periodKey={periodKey}
                              scopeAccountId={scopeAccountId}
                              kind={kind}
                              categoryId={node.parent.id}
                              tone={tone}
                              indent={20}
                            />
                          </div>
                        ) : null}
                      </>
                    ) : null}
                    {/* Sotto-categorie — ogni riga è espandibile */}
                    {node.children.map((child) => {
                      const childOpen = expanded.has(child.category.id);
                      return (
                        <React.Fragment key={child.category.id}>
                          <button
                            type="button"
                            onClick={() => toggle(child.category.id)}
                            className="w-full flex items-center gap-3 px-3 py-2 pl-10 hover:bg-secondary/50 cursor-pointer transition-colors text-left border-t border-border/40"
                            aria-expanded={childOpen}
                          >
                            {childOpen ? (
                              <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
                            ) : (
                              <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                            )}
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{
                                background:
                                  child.category.color ?? "currentColor",
                              }}
                            />
                            <span className="text-xs flex-1 truncate">
                              ↳ {child.category.name}
                            </span>
                            <span className="text-xs font-numeric font-medium">
                              {formatMoney(child.amount)}
                            </span>
                            <span className="text-[11px] text-muted-foreground w-12 text-right">
                              {((child.amount / node.totalAmount) * 100).toFixed(
                                0
                              )}
                              %
                            </span>
                          </button>
                          {childOpen ? (
                            <div className="border-t border-border/40 bg-card/50">
                              <CategoryMovementsList
                                transactions={transactions}
                                accounts={accounts}
                                vendors={vendors}
                                period={period}
                                periodKey={periodKey}
                                scopeAccountId={scopeAccountId}
                                kind={kind}
                                categoryId={child.category.id}
                                tone={tone}
                                indent={20}
                              />
                            </div>
                          ) : null}
                        </React.Fragment>
                      );
                    })}
                  </>
                )}
              </div>
            ) : null}
          </li>
        );
      })}
      {uncategorized > 0 ? (
        <li className="rounded-xl border border-dashed border-border/60 px-3 py-2.5">
          <div className="flex items-center gap-3">
            <span className="w-4 shrink-0" />
            <span className="h-2.5 w-2.5 rounded-full bg-foreground/30 shrink-0" />
            <span className="font-medium text-sm flex-1 italic text-muted-foreground">
              Senza categoria
            </span>
            <span
              className={`font-numeric font-semibold text-sm ${tone === "income" ? "text-income" : "text-expense"}`}
            >
              {formatMoney(uncategorized)}
            </span>
          </div>
        </li>
      ) : null}
    </ul>
  );
}

// =============================================================================
// CategoryMovementsList — lista movimenti per una specifica categoria, periodo
// e scope (con conto sempre visibile come chip distinto).
// =============================================================================

function CategoryMovementsList({
  transactions,
  accounts,
  period,
  periodKey,
  scopeAccountId,
  kind,
  categoryId,
  tone,
  indent = 0,
}: {
  transactions: Transaction[];
  accounts: Account[];
  vendors: Vendor[];
  period: BudgetPeriod;
  periodKey: string;
  scopeAccountId: string | null;
  kind: "income" | "expense";
  categoryId: string;
  tone: "income" | "expense";
  /** Indentazione extra a sinistra (px) per allinearsi al livello padre. */
  indent?: number;
}) {
  const accountById = React.useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );
  const items = React.useMemo(() => {
    return transactions
      .filter(
        (t) =>
          t.kind === kind &&
          t.categoryId === categoryId &&
          (!scopeAccountId || t.accountId === scopeAccountId) &&
          txInPeriod(t.date, period, periodKey)
      )
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [transactions, kind, categoryId, scopeAccountId, period, periodKey]);

  if (items.length === 0) {
    return (
      <p
        className="text-[11px] text-muted-foreground italic px-3 py-2"
        style={{ paddingLeft: 12 + indent }}
      >
        Nessun movimento dettagliato per questa voce nel periodo.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border/30">
      {items.map((t) => {
        const acc = accountById.get(t.accountId);
        return (
          <li
            key={t.id}
            className="flex items-center gap-2 px-3 py-1.5 text-[11px]"
            style={{ paddingLeft: 12 + indent }}
          >
            <span className="font-numeric text-muted-foreground w-16 shrink-0">
              {formatDate(t.date)}
            </span>
            <span className="flex-1 min-w-0 truncate font-medium">
              {t.vendor || "Senza fornitore"}
            </span>
            {/* Conto: visibile come chip distinto, stile diverso dalla categoria */}
            {acc ? (
              <span
                className="inline-flex items-center gap-1 rounded-md bg-secondary/40 pl-1.5 pr-1.5 py-0.5 text-[10px] border-l-[3px] shrink-0"
                style={{ borderLeftColor: acc.color, color: acc.color }}
                title={`Conto: ${acc.name}`}
              >
                <span className="text-muted-foreground/80">Conto:</span>
                <span className="font-semibold">{acc.name}</span>
              </span>
            ) : null}
            <span
              className={`font-numeric font-semibold w-20 text-right shrink-0 ${tone === "income" ? "text-income" : "text-expense"}`}
            >
              {tone === "income" ? "+" : "−"}
              {formatMoney(t.amount)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// =============================================================================
// YearMonthsExpandable — riga mese che si espande mostrando le top categorie
// =============================================================================

function YearMonthsExpandable({
  year,
  yearly,
  accountId,
}: {
  year: number;
  yearly: ReturnType<typeof getYearMonthly>;
  accountId: string | null;
}) {
  const store = useStore();
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="space-y-2">
      {yearly.map((m) => {
        const isOpen = expanded.has(m.monthKey);
        const hasActivity = m.income + m.expense > 0;
        return (
          <div
            key={m.monthKey}
            className="rounded-xl border border-border/60 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => hasActivity && toggle(m.monthKey)}
              disabled={!hasActivity}
              className={`w-full grid grid-cols-12 gap-3 items-center px-3 py-2.5 text-left ${hasActivity ? "hover:bg-secondary/50 cursor-pointer" : "cursor-default opacity-60"} transition-colors`}
              aria-expanded={hasActivity ? isOpen : undefined}
            >
              <span className="col-span-1 flex items-center justify-center">
                {hasActivity ? (
                  isOpen ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )
                ) : null}
              </span>
              <span className="col-span-3 font-medium text-sm">{m.label}</span>
              <span className="col-span-3 text-right font-numeric text-income text-sm">
                {m.income ? formatMoney(m.income) : "—"}
              </span>
              <span className="col-span-3 text-right font-numeric text-expense text-sm">
                {m.expense ? formatMoney(m.expense) : "—"}
              </span>
              <span
                className={`col-span-2 text-right font-numeric font-semibold text-sm ${m.balance >= 0 ? "text-income" : "text-expense"}`}
              >
                {hasActivity ? formatMoney(m.balance) : "—"}
              </span>
            </button>
            {isOpen ? (
              <div className="border-t border-border/60 bg-secondary/30 p-3 space-y-3">
                <MonthDetailCategories
                  monthKey={m.monthKey}
                  accountId={accountId}
                />
                <MonthDetailVendors
                  monthKey={m.monthKey}
                  accountId={accountId}
                />
                {/* Link a pagina dettaglio: schermata separata con TUTTI i
                    movimenti del mese, non lasciamo una nav permanente. */}
                <div className="pt-2 border-t border-border/40 flex justify-end">
                  <Link
                    href={`/reports/month/${m.monthKey}${
                      accountId ? `?account=${encodeURIComponent(accountId)}` : ""
                    }`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-card px-3 py-1.5 text-xs font-medium text-primary hover:bg-accent transition-colors"
                  >
                    <Info className="h-3.5 w-3.5" />
                    Più informazioni
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      {/* Header tabella sopra la lista (sticky-style nella mente) */}
      <div className="grid grid-cols-12 gap-3 px-3 py-1 text-[10px] uppercase tracking-wider text-muted-foreground border-t border-border/60 mt-2">
        <span className="col-span-1" />
        <span className="col-span-3">Mese</span>
        <span className="col-span-3 text-right">Entrate</span>
        <span className="col-span-3 text-right">Uscite</span>
        <span className="col-span-2 text-right">Saldo</span>
      </div>
      <div className="grid grid-cols-12 gap-3 px-3 py-2 text-sm border-t border-border/60 font-semibold">
        <span className="col-span-1" />
        <span className="col-span-3">Totale {year}</span>
        <span className="col-span-3 text-right font-numeric text-income">
          {formatMoney(yearly.reduce((s, m) => s + m.income, 0))}
        </span>
        <span className="col-span-3 text-right font-numeric text-expense">
          {formatMoney(yearly.reduce((s, m) => s + m.expense, 0))}
        </span>
        <span
          className={`col-span-2 text-right font-numeric ${
            yearly.reduce((s, m) => s + m.balance, 0) >= 0
              ? "text-income"
              : "text-expense"
          }`}
        >
          {formatMoney(yearly.reduce((s, m) => s + m.balance, 0))}
        </span>
      </div>
    </div>
  );
}

function MonthDetailCategories({
  monthKey: key,
  accountId,
}: {
  monthKey: string;
  accountId: string | null;
}) {
  const store = useStore();
  const expenses = getCategoryBreakdown(
    store.transactions,
    store.categories,
    key,
    "expense",
    accountId
  ).slice(0, 6);
  const incomes = getCategoryBreakdown(
    store.transactions,
    store.categories,
    key,
    "income",
    accountId
  ).slice(0, 4);

  if (expenses.length === 0 && incomes.length === 0) {
    return (
      <p className="text-xs text-muted-foreground italic">
        Nessuna attività in questo mese.
      </p>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {expenses.length > 0 ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-expense mb-1.5">
            Top uscite
          </p>
          <ul className="space-y-1">
            {expenses.map((e) => (
              <li
                key={e.categoryId ?? "none"}
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ background: e.color }}
                />
                <span className="flex-1 truncate">{e.name}</span>
                <span className="font-numeric font-medium">
                  {formatMoney(e.amount)}
                </span>
                <span className="text-[10px] text-muted-foreground w-9 text-right">
                  {(e.share * 100).toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {incomes.length > 0 ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-income mb-1.5">
            Entrate
          </p>
          <ul className="space-y-1">
            {incomes.map((e) => (
              <li
                key={e.categoryId ?? "none"}
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ background: e.color }}
                />
                <span className="flex-1 truncate">{e.name}</span>
                <span className="font-numeric font-medium">
                  {formatMoney(e.amount)}
                </span>
                <span className="text-[10px] text-muted-foreground w-9 text-right">
                  {(e.share * 100).toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function MonthDetailVendors({
  monthKey: key,
  accountId,
}: {
  monthKey: string;
  accountId: string | null;
}) {
  const store = useStore();
  const vendors = getVendorBreakdownByPeriod(
    store.transactions,
    store.vendors,
    "monthly",
    key,
    "expense",
    accountId
  ).slice(0, 5);

  if (vendors.length === 0) return null;

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
        Top fornitori del mese
      </p>
      <ul className="space-y-1">
        {vendors.map((v) => (
          <li key={v.vendorId} className="flex items-center gap-2 text-xs">
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ background: v.color }}
            />
            <span className="flex-1 truncate">{v.name}</span>
            <Badge variant="outline" className="text-[9px] py-0">
              {v.count}×
            </Badge>
            <span className="font-numeric font-medium">
              {formatMoney(v.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// =============================================================================
// DeltaCard / Row helpers (invariati)
// =============================================================================

function DeltaCard({
  label,
  a,
  b,
  labelA,
  labelB,
  betterIfHigher,
}: {
  label: string;
  a: number;
  b: number;
  labelA: string;
  labelB: string;
  betterIfHigher: boolean;
}) {
  const delta = a - b;
  const pct = b !== 0 ? (delta / Math.abs(b)) * 100 : 0;
  const positive = delta >= 0;
  const isGood = betterIfHigher ? positive : !positive;
  const tint = delta === 0 ? "neutral" : isGood ? "good" : "bad";
  const tintCls =
    tint === "good"
      ? "bg-income-soft text-income-foreground"
      : tint === "bad"
        ? "bg-expense-soft text-expense-foreground"
        : "bg-secondary text-foreground";
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-numeric text-xl font-semibold">
          {formatMoney(a)}
        </span>
        <span className="text-xs text-muted-foreground">{labelA}</span>
      </div>
      <div className="mt-0.5 flex items-baseline gap-2">
        <span className="font-numeric text-sm text-muted-foreground">
          {formatMoney(b)}
        </span>
        <span className="text-xs text-muted-foreground">{labelB}</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tintCls}`}
        >
          {delta >= 0 ? "+" : ""}
          {formatMoney(delta)}
        </span>
        {b !== 0 ? (
          <span className="text-xs text-muted-foreground">
            ({pct >= 0 ? "+" : ""}
            {pct.toFixed(1)}%)
          </span>
        ) : null}
      </div>
    </div>
  );
}

function Row({
  label,
  amount,
  tone,
  icon,
}: {
  label: string;
  amount: number;
  tone: "income" | "expense";
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-2">
      <div className="flex items-center gap-2 text-sm">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg ${tone === "income" ? "bg-income-soft text-income-foreground" : "bg-expense-soft text-expense-foreground"}`}
        >
          {icon}
        </span>
        <span className="font-medium">{label}</span>
      </div>
      <span
        className={`font-numeric font-semibold ${tone === "income" ? "text-income" : "text-expense"}`}
      >
        {formatMoney(amount)}
      </span>
    </div>
  );
}

// =============================================================================
// TopVendorsExpandable — lista fornitori con drill-down al click che mostra
// tutti i movimenti del fornitore nel periodo selezionato.
// =============================================================================

function TopVendorsExpandable({
  vendors,
  period,
  periodKey,
  accountId,
  emptyText,
}: {
  vendors: ReturnType<typeof getVendorBreakdownByPeriod>;
  period: BudgetPeriod;
  periodKey: string;
  accountId: string | null;
  emptyText: string;
}) {
  const store = useStore();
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
              t.kind === "expense" &&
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
                      <span className="font-medium truncate">{v.name}</span>
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {v.count} mov.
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
                    Nessun movimento nel periodo.
                  </p>
                ) : (
                  txs.map((t) => {
                    const acc = accountById.get(t.accountId);
                    const cat = t.categoryId
                      ? categoryById.get(t.categoryId)
                      : null;
                    return (
                      <div
                        key={t.id}
                        className="flex items-center gap-3 px-3 py-2 text-xs"
                      >
                        <span className="font-numeric text-muted-foreground w-20 shrink-0">
                          {formatDate(t.date)}
                        </span>
                        {cat ? (
                          <Badge
                            variant="outline"
                            className="text-[10px] gap-1 shrink-0"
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
                              style={{ background: cat.color ?? "currentColor" }}
                            />
                            {cat.name}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground italic shrink-0">
                            (no cat.)
                          </span>
                        )}
                        {acc ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-md bg-secondary/60 px-1.5 py-0.5 text-[10px] font-medium border-l-[3px] shrink-0"
                            style={{
                              borderLeftColor: acc.color,
                              color: acc.color,
                            }}
                            title={`Conto: ${acc.name}`}
                          >
                            {acc.name}
                          </span>
                        ) : null}
                        <span className="flex-1 truncate text-muted-foreground">
                          {t.notes ?? ""}
                        </span>
                        <span className="font-numeric font-medium shrink-0 text-expense">
                          {formatMoney(t.amount)}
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
