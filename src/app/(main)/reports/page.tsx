"use client";

import * as React from "react";
import Link from "next/link";
import {
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  Download,
  Store as StoreIcon,
  CheckCircle2,
  Divide,
  CalendarClock,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTip } from "@/components/onboarding/page-tip";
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
import { BalanceHistoryChart } from "@/components/charts/balance-history-chart";
import { CashflowChart } from "@/components/charts/cashflow-chart";
import { CategoryDonut } from "@/components/charts/category-donut";
import { BudgetVsActualList } from "@/components/reports/budget-vs-actual-list";
import { pickColor } from "@/components/charts/colors";
import { ComparisonBars } from "@/components/charts/comparison-bars";
import { YearOverlapChart } from "@/components/charts/year-overlap-chart";
import {
  CategoryHierarchyCompare,
  MultiDeltaCard,
  VendorCompareList,
} from "@/components/reports/compare-views";
import { CategoryHierarchyList } from "@/components/reports/category-breakdown";
import { YearMonthsExpandable } from "@/components/reports/year-months";
import { MobileCollapsibleCard } from "@/components/reports/mobile-collapsible-card";
import { DeltaCard, Row } from "@/components/reports/summary-cards";
import { TopVendorsExpandable } from "@/components/reports/top-vendors-expandable";
import { useScopedStore } from "@/lib/groups/scope-context";
import { PersonSwitcher } from "@/components/sharing/person-switcher";
import { useAccount } from "@/lib/account-context";
import {
  getBalanceForecast,
  getBalanceHistory,
  getBudgetVsActualTree,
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
  isPending,
  prettyPeriodLabel,
} from "@/lib/analytics";
import {
  errorMessage,
  monthName,
  formatMoney,
  monthKey,
  parseIsoDate,
  // alias: nel componente esiste già `const yearKey = String(year)` (chiave
  // del periodo annuale) — senza alias l'import verrebbe oscurato.
  yearKey as isoYear,
} from "@/lib/utils";
import { useReportsUIState } from "@/lib/ui-state-context";
import { useT } from "@/lib/i18n/locale-context";
import type { BudgetPeriod, TransactionKind } from "@/lib/types";

export default function ReportsPage() {
  // Store SCOPED: i report si ricalcolano sul dataset dello scope attivo.
  const store = useScopedStore();
  const { selectedAccountId, selectedLabel } = useAccount();
  const toast = useToast();
  const t = useT();
  const today = React.useMemo(() => new Date(), []);

  // Tutti i selettori (mese, anno, confronti, budget) sono persistiti via
  // UIStateContext. Quando l'utente va su un'altra pagina e poi torna in
  // /reports, le selezioni restano (memoria di sessione).
  const [reportsUI, setReportsUI] = useReportsUIState();
  const year = reportsUI.year;
  const month = reportsUI.month;
  const cmpMonthA = reportsUI.cmpMonthA;
  const cmpMonthB = reportsUI.cmpMonthB;
  const cmpQuarterA = reportsUI.cmpQuarterA;
  const cmpQuarterB = reportsUI.cmpQuarterB;
  const cmpYearA = reportsUI.cmpYearA;
  const cmpYearB = reportsUI.cmpYearB;
  const cmpYearC = reportsUI.cmpYearC;
  const cmpYearMetric = reportsUI.cmpYearMetric;
  const budgetPeriod = reportsUI.budgetPeriod;
  const budgetKey = reportsUI.budgetKey;
  const budgetKind = reportsUI.budgetKind;
  const topVendorsKind = reportsUI.topVendorsKind;
  const balanceMonths = reportsUI.balanceMonths;

  // --- Mobile report (Fase 3) -------------------------------------------------
  // Su telefono le card "dettaglio" sono collassate: si aprono toccando la
  // relativa torta (o l'header). `focusCat` ricorda la categoria toccata così
  // il dettaglio la espande direttamente. `compareMode` mostra una sola
  // modalità di confronto (trimestri o annuale) alla volta.
  const [openDetail, setOpenDetail] = React.useState<Set<string>>(new Set());
  const [focusCat, setFocusCat] = React.useState<
    Record<string, string | null>
  >({});
  const [compareMode, setCompareMode] = React.useState<
    "month" | "quarter" | "year"
  >("month");
  const openDetailCard = React.useCallback(
    (key: string, catId?: string | null) => {
      setOpenDetail((s) => new Set(s).add(key));
      if (catId !== undefined) setFocusCat((f) => ({ ...f, [key]: catId }));
    },
    []
  );
  const toggleDetailCard = React.useCallback((key: string) => {
    setOpenDetail((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  }, []);

  // Deep-link dalla dashboard: ?tab=month|year|compare|budget seleziona la tab
  // all'arrivo. Client-only (window.location) → niente Suspense necessario.
  React.useEffect(() => {
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (
      tabParam === "month" ||
      tabParam === "year" ||
      tabParam === "compare" ||
      tabParam === "budget"
    ) {
      setReportsUI((s) => (s.tab === tabParam ? s : { ...s, tab: tabParam }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setYear = React.useCallback(
    (v: number) => setReportsUI((s) => ({ ...s, year: v })),
    [setReportsUI]
  );
  const setMonth = React.useCallback(
    (v: string) => setReportsUI((s) => ({ ...s, month: v })),
    [setReportsUI]
  );
  const setCmpMonthA = React.useCallback(
    (v: string) => setReportsUI((s) => ({ ...s, cmpMonthA: v })),
    [setReportsUI]
  );
  const setCmpMonthB = React.useCallback(
    (v: string) => setReportsUI((s) => ({ ...s, cmpMonthB: v })),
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
  const setBudgetKind = React.useCallback(
    (v: TransactionKind) => setReportsUI((s) => ({ ...s, budgetKind: v })),
    [setReportsUI]
  );
  const setTopVendorsKind = React.useCallback(
    (v: TransactionKind) => setReportsUI((s) => ({ ...s, topVendorsKind: v })),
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

  const handleExport = async () => {
    try {
      await exportWorkbook(
        {
          accounts: store.accounts,
          categories: store.categories,
          vendors: store.vendors,
          transactions: store.transactions,
          budgets: store.budgets,
        },
        { year }
      );
      toast.success(t("reports.exportDone"), t("reports.exportDoneDesc"));
    } catch (e) {
      toast.error(t("reports.exportFailed"), errorMessage(e));
    }
  };

  // ===== DATI MENSILI =====
  const monthSummary = getMonthSummary(
    store.transactions,
    month,
    selectedAccountId
  );
  // Previsto del mese: pianificati ancora in attesa (futuri) nel mese scelto.
  const monthPending = React.useMemo(() => {
    const txs = store.transactions.filter(
      (tx) =>
        isPending(tx) &&
        monthKey(tx.date) === month &&
        (!selectedAccountId || tx.accountId === selectedAccountId)
    );
    const income = txs
      .filter((tx) => tx.kind === "income")
      .reduce((s, tx) => s + tx.amount, 0);
    const expense = txs
      .filter((tx) => tx.kind === "expense")
      .reduce((s, tx) => s + tx.amount, 0);
    return { income, expense, count: txs.length };
  }, [store.transactions, month, selectedAccountId]);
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
    topVendorsKind,
    selectedAccountId
  );

  // ===== STORICO DEL SALDO =====
  // Segue il conto scelto in alto come tutto il resto della pagina: il
  // complessivo (`selectedAccountId === null`) somma i saldi iniziali di tutti.
  const initialBalances = React.useMemo(() => {
    const m = new Map<string, number>();
    store.accounts.forEach((a) => m.set(a.id, a.initialBalance));
    return m;
  }, [store.accounts]);

  const balanceHistory = React.useMemo(
    () =>
      getBalanceHistory(
        store.transactions,
        initialBalances,
        selectedAccountId,
        balanceMonths
      ),
    [store.transactions, initialBalances, selectedAccountId, balanceMonths]
  );

  // La stima si aggiunge in coda allo storico. Torna vuota da sola quando i
  // dati non bastano: non c'è nessun caso in cui si disegni un'ipotesi.
  const balanceForecast = React.useMemo(
    () =>
      getBalanceForecast(store.transactions, balanceHistory, selectedAccountId),
    [store.transactions, balanceHistory, selectedAccountId]
  );

  const balanceStats = React.useMemo(() => {
    if (balanceHistory.length < 2) return null;
    const primo = balanceHistory[0];
    const ultimo = balanceHistory[balanceHistory.length - 1];
    const minimo = balanceHistory.reduce((a, b) => (b.balance < a.balance ? b : a));
    return { delta: ultimo.balance - primo.balance, ultimo, minimo };
  }, [balanceHistory]);

  const accountColor = selectedAccountId
    ? store.accounts.find((a) => a.id === selectedAccountId)?.color
    : undefined;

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
    topVendorsKind,
    selectedAccountId
  );

  // ----- Confronto MESE (2-way A vs B, come il trimestre) -----
  const cmpMonthAData = getPeriodSummary(
    store.transactions,
    "monthly",
    cmpMonthA,
    selectedAccountId
  );
  const cmpMonthBData = getPeriodSummary(
    store.transactions,
    "monthly",
    cmpMonthB,
    selectedAccountId
  );
  const monthsBars = [
    {
      metric: t("common.incomes"),
      A: cmpMonthAData.income,
      B: cmpMonthBData.income,
    },
    {
      metric: t("common.expenses"),
      A: cmpMonthAData.expense,
      B: cmpMonthBData.expense,
    },
    {
      metric: t("tx.balance"),
      A: cmpMonthAData.balance,
      B: cmpMonthBData.balance,
    },
  ];
  const monthKeys = [cmpMonthA, cmpMonthB];
  const monthKeyLabels = React.useMemo(() => {
    return {
      [cmpMonthA]: prettyPeriodLabel("monthly", cmpMonthA),
      [cmpMonthB]: prettyPeriodLabel("monthly", cmpMonthB),
    };
  }, [cmpMonthA, cmpMonthB]);
  const monthCompareExpense = getCategoryHierarchyCompare(
    store.transactions,
    store.categories,
    "monthly",
    monthKeys,
    "expense",
    selectedAccountId
  );
  const monthCompareIncome = getCategoryHierarchyCompare(
    store.transactions,
    store.categories,
    "monthly",
    monthKeys,
    "income",
    selectedAccountId
  );
  const monthVendorsCompare = getVendorCompare(
    store.transactions,
    store.vendors,
    "monthly",
    monthKeys,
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
      metric: t("common.incomes"),
      A: cmpQuarterAData.income,
      B: cmpQuarterBData.income,
    },
    {
      metric: t("common.expenses"),
      A: cmpQuarterAData.expense,
      B: cmpQuarterBData.expense,
    },
    {
      metric: t("tx.balance"),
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
      metric: t("common.incomes"),
      A: cmpYearASummary.income,
      B: cmpYearBSummary.income,
      ...(cmpYearCSummary ? { C: cmpYearCSummary.income } : {}),
    },
    {
      metric: t("common.expenses"),
      A: cmpYearASummary.expense,
      B: cmpYearBSummary.expense,
      ...(cmpYearCSummary ? { C: cmpYearCSummary.expense } : {}),
    },
    {
      metric: t("tx.balance"),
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

  // ----- Budget vs Reale data (gerarchico: il padre aggrega i figli) -----
  const budgetTree = getBudgetVsActualTree(
    store.transactions,
    store.categories,
    store.budgets,
    budgetKey,
    selectedAccountId,
    budgetPeriod,
    budgetKind
  );
  const isIncomeBudget = budgetKind === "income";
  // Card riepilogo alimentate dai PADRI aggregati (così beneficiano del fix
  // "speso 0 sul padre"). Semantica invertita per le entrate:
  //  - uscite:  ALERT = sforamento (ratio>1),    OK = vicine al limite (0.85<ratio<=1)
  //  - entrate: ALERT = sotto il previsto (ratio<1), OK = obiettivo raggiunto (ratio>=1)
  const alertParents = isIncomeBudget
    ? budgetTree.filter((b) => b.ratio < 1).sort((a, b) => a.ratio - b.ratio)
    : budgetTree.filter((b) => b.ratio > 1);
  const okParents = isIncomeBudget
    ? budgetTree.filter((b) => b.ratio >= 1)
    : budgetTree.filter((b) => b.ratio <= 1 && b.ratio > 0.85);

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
    // isoYear: TZ-safe (new Date("yyyy-mm-dd") è UTC → anno sbagliato in UTC−)
    store.transactions.forEach((t) => set.add(Number(isoYear(t.date))));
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
      const d = parseIsoDate(t.date); // TZ-safe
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
        title={t("reports.title")}
        description={t("reports.description", { label: selectedLabel })}
        accountSwitcher={<AccountSwitcher />}
        actions={
          // Export solo sui dati MIEI: il file è ri-importabile e un export
          // della vista condivisa reimportato duplicherebbe dati altrui.
          store.scope === "mine" ? (
            <Button variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              {t("settings.exportExcel")}
            </Button>
          ) : null
        }
      />
      <PersonSwitcher />
      <PageTip pageKey="reports" titleKey="onboarding.tip.reports.title" bodyKey="onboarding.tip.reports.body" />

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
          <TabsTrigger value="month">{t("reports.tabMonth")}</TabsTrigger>
          <TabsTrigger value="year">{t("reports.tabYear")}</TabsTrigger>
          <TabsTrigger value="compare">{t("reports.tabCompare")}</TabsTrigger>
          <TabsTrigger value="budget">{t("reports.tabBudget")}</TabsTrigger>
          <TabsTrigger value="balance">{t("reports.tabBalance")}</TabsTrigger>
        </TabsList>

        {/* ============ MENSILE ============ */}
        <TabsContent value="month">
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {t("reports.monthLabel")}
            </span>
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger className="max-w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {months.map((m) => {
                  const [y, mm] = m.split("-");
                  return (
                    <SelectItem key={m} value={m}>
                      {monthName(Number(mm) - 1)} {y}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>
                  {t("reports.summaryOf", { label: monthSummary.label })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Row
                  label={t("common.incomes")}
                  amount={monthSummary.income}
                  tone="income"
                  icon={<TrendingUp className="h-4 w-4" />}
                />
                <Row
                  label={t("common.expenses")}
                  amount={monthSummary.expense}
                  tone="expense"
                  icon={<TrendingDown className="h-4 w-4" />}
                />
                <div className="rounded-xl bg-secondary/60 px-3 py-2">
                  <p className="text-xs text-muted-foreground">
                    {t("tx.balance")}
                  </p>
                  <p
                    className={`mt-0.5 font-numeric text-2xl font-semibold ${monthSummary.balance >= 0 ? "text-income" : "text-expense"}`}
                  >
                    {formatMoney(monthSummary.balance)}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("reports.savingsRate")}{" "}
                  <span className="font-medium text-foreground">
                    {monthSummary.income > 0
                      ? `${((monthSummary.balance / monthSummary.income) * 100).toFixed(1)}%`
                      : "—"}
                  </span>
                </p>
                {monthPending.count > 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-dashed border-warn/50 bg-warn-soft/30 px-2.5 py-1.5 text-[11px]">
                    <CalendarClock className="h-3.5 w-3.5 text-warn shrink-0" />
                    <span className="font-medium text-foreground">
                      {t("reports.plannedLabel")}
                    </span>
                    <span className="ml-auto font-numeric text-income">
                      +{formatMoney(monthPending.income)}
                    </span>
                    <span className="font-numeric text-expense">
                      −{formatMoney(monthPending.expense)}
                    </span>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("reports.expensesByCategory")}</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryDonut
                  data={expenseBreakdown}
                  centerLabel={t("common.expenses")}
                  centerValue={monthSummary.expense}
                  onSliceClick={(id) => openDetailCard("m-exp", id)}
                />
                <p className="mt-2 text-center text-[11px] text-muted-foreground md:hidden">
                  {t("reports.tapSlice")}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("reports.incomeByCategory")}</CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryDonut
                  data={incomeBreakdown}
                  centerLabel={t("common.incomes")}
                  centerValue={monthSummary.income}
                  onSliceClick={(id) => openDetailCard("m-inc", id)}
                />
                <p className="mt-2 text-center text-[11px] text-muted-foreground md:hidden">
                  {t("reports.tapSlice")}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Drill-down padre → figlie con menu a tendina */}
          <div className="grid gap-4 lg:grid-cols-2 mt-4">
            <MobileCollapsibleCard
              title={t("reports.expensesByCategoryDetail")}
              open={openDetail.has("m-exp")}
              onToggle={() => toggleDetailCard("m-exp")}
            >
              <CategoryHierarchyList
                data={monthlyHierarchyExpense.hierarchy}
                uncategorized={monthlyHierarchyExpense.uncategorizedAmount}
                total={monthlyHierarchyExpense.totalAmount}
                emptyText={t("reports.noExpenseMonth")}
                tone="expense"
                transactions={store.transactions}
                accounts={store.accounts}
                vendors={store.vendors}
                period="monthly"
                periodKey={month}
                scopeAccountId={selectedAccountId}
                kind="expense"
                focusId={focusCat["m-exp"]}
              />
            </MobileCollapsibleCard>
            <MobileCollapsibleCard
              title={t("reports.incomeByCategoryDetail")}
              open={openDetail.has("m-inc")}
              onToggle={() => toggleDetailCard("m-inc")}
            >
              <CategoryHierarchyList
                data={monthlyHierarchyIncome.hierarchy}
                uncategorized={monthlyHierarchyIncome.uncategorizedAmount}
                total={monthlyHierarchyIncome.totalAmount}
                emptyText={t("reports.noIncomeMonth")}
                tone="income"
                transactions={store.transactions}
                accounts={store.accounts}
                vendors={store.vendors}
                period="monthly"
                periodKey={month}
                scopeAccountId={selectedAccountId}
                kind="income"
                focusId={focusCat["m-inc"]}
              />
            </MobileCollapsibleCard>
          </div>

          <MobileCollapsibleCard
            className="mt-4"
            title={
              <span className="flex items-center gap-2">
                <StoreIcon className="h-4 w-4" />
                {t("reports.topVendorsMonth")}
              </span>
            }
            open={openDetail.has("m-vendors")}
            onToggle={() => toggleDetailCard("m-vendors")}
          >
            <Tabs
              value={topVendorsKind}
              onValueChange={(v) => setTopVendorsKind(v as TransactionKind)}
              className="mb-3"
            >
              <TabsList>
                <TabsTrigger value="expense">
                  {t("common.expenses")}
                </TabsTrigger>
                <TabsTrigger value="income">
                  {t("common.incomes")}
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <TopVendorsExpandable
              vendors={monthlyVendors.slice(0, 8)}
              period="monthly"
              periodKey={month}
              accountId={selectedAccountId}
              kind={topVendorsKind}
              emptyText={
                topVendorsKind === "income"
                  ? t("reports.noVendorMonthIncome")
                  : t("reports.noVendorMonthExpense")
              }
            />
          </MobileCollapsibleCard>
        </TabsContent>

        {/* ============ ANNUALE ============ */}
        <TabsContent value="year">
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {t("reports.yearLabel")}
            </span>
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
                <CardTitle>{t("dashboard.trend", { year })}</CardTitle>
              </CardHeader>
              <CardContent>
                <CashflowChart data={yearly} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t("reports.totalsYear", { year })}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Row
                  label={t("reports.annualIncome")}
                  amount={yearTotals.income}
                  tone="income"
                  icon={<TrendingUp className="h-4 w-4" />}
                />
                <Row
                  label={t("reports.annualExpense")}
                  amount={yearTotals.expense}
                  tone="expense"
                  icon={<TrendingDown className="h-4 w-4" />}
                />
                <div className="rounded-xl bg-secondary/60 px-3 py-2">
                  <p className="text-xs text-muted-foreground">
                    {t("reports.annualBalance")}
                  </p>
                  <p
                    className={`mt-0.5 font-numeric text-2xl font-semibold ${yearTotals.income - yearTotals.expense >= 0 ? "text-income" : "text-expense"}`}
                  >
                    {formatMoney(yearTotals.income - yearTotals.expense)}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("reports.annualSavingsRate")}{" "}
                  <span className="font-medium text-foreground">
                    {yearTotals.income > 0
                      ? `${(((yearTotals.income - yearTotals.expense) / yearTotals.income) * 100).toFixed(1)}%`
                      : "—"}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("reports.avgMonthlyExpense")}{" "}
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
                <CardTitle>
                  {t("reports.expensesByCategoryYear", { year })}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryDonut
                  data={yearExpenseDonut}
                  centerLabel={t("common.expenses")}
                  centerValue={yearTotals.expense}
                  onSliceClick={(id) => openDetailCard("y-exp", id)}
                />
                <p className="mt-2 text-center text-[11px] text-muted-foreground md:hidden">
                  {t("reports.tapSlice")}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>
                  {t("reports.incomeByCategoryYear", { year })}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CategoryDonut
                  data={yearIncomeDonut}
                  centerLabel={t("common.incomes")}
                  centerValue={yearTotals.income}
                  onSliceClick={(id) => openDetailCard("y-inc", id)}
                />
                <p className="mt-2 text-center text-[11px] text-muted-foreground md:hidden">
                  {t("reports.tapSlice")}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Drill-down padre → figlie ANNUALE */}
          <div className="grid gap-4 lg:grid-cols-2 mt-4">
            <MobileCollapsibleCard
              title={t("reports.expensesByCategoryDetailYear", { year })}
              open={openDetail.has("y-exp")}
              onToggle={() => toggleDetailCard("y-exp")}
            >
              <CategoryHierarchyList
                data={yearHierarchyExpense.hierarchy}
                uncategorized={yearHierarchyExpense.uncategorizedAmount}
                total={yearHierarchyExpense.totalAmount}
                emptyText={t("reports.noExpenseYear", { year })}
                tone="expense"
                transactions={store.transactions}
                accounts={store.accounts}
                vendors={store.vendors}
                period="yearly"
                periodKey={yearKey}
                scopeAccountId={selectedAccountId}
                kind="expense"
                focusId={focusCat["y-exp"]}
              />
            </MobileCollapsibleCard>
            <MobileCollapsibleCard
              title={t("reports.incomeByCategoryDetailYear", { year })}
              open={openDetail.has("y-inc")}
              onToggle={() => toggleDetailCard("y-inc")}
            >
              <CategoryHierarchyList
                data={yearHierarchyIncome.hierarchy}
                uncategorized={yearHierarchyIncome.uncategorizedAmount}
                total={yearHierarchyIncome.totalAmount}
                emptyText={t("reports.noIncomeYear", { year })}
                tone="income"
                transactions={store.transactions}
                accounts={store.accounts}
                vendors={store.vendors}
                period="yearly"
                periodKey={yearKey}
                scopeAccountId={selectedAccountId}
                kind="income"
                focusId={focusCat["y-inc"]}
              />
            </MobileCollapsibleCard>
          </div>

          {/* Top fornitori annuale */}
          <MobileCollapsibleCard
            className="mt-4"
            title={
              <span className="flex items-center gap-2">
                <StoreIcon className="h-4 w-4" />
                {t("reports.topVendorsYear", { year })}
              </span>
            }
            open={openDetail.has("y-vendors")}
            onToggle={() => toggleDetailCard("y-vendors")}
          >
            <Tabs
              value={topVendorsKind}
              onValueChange={(v) => setTopVendorsKind(v as TransactionKind)}
              className="mb-3"
            >
              <TabsList>
                <TabsTrigger value="expense">
                  {t("common.expenses")}
                </TabsTrigger>
                <TabsTrigger value="income">
                  {t("common.incomes")}
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <TopVendorsExpandable
              vendors={yearVendors.slice(0, 12)}
              period="yearly"
              periodKey={yearKey}
              accountId={selectedAccountId}
              kind={topVendorsKind}
              emptyText={
                topVendorsKind === "income"
                  ? t("reports.noVendorYearIncome")
                  : t("reports.noVendorYearExpense")
              }
            />
          </MobileCollapsibleCard>

          {/* Dettaglio mese-per-mese ESPANDIBILE — su mobile a tendina */}
          <MobileCollapsibleCard
            className="mt-4"
            title={t("reports.monthByMonthDetail")}
            open={openDetail.has("y-mbm")}
            onToggle={() => toggleDetailCard("y-mbm")}
          >
            <YearMonthsExpandable
              year={year}
              yearly={yearly}
              accountId={selectedAccountId}
            />
          </MobileCollapsibleCard>
        </TabsContent>

        {/* ============ CONFRONTO ============ */}
        <TabsContent value="compare">
          <div className="space-y-8">
            {/* Toggle: una modalità di confronto alla volta (no entrambe impilate) */}
            <Tabs
              value={compareMode}
              onValueChange={(v) =>
                setCompareMode(v as "month" | "quarter" | "year")
              }
            >
              <TabsList>
                <TabsTrigger value="month">{t("reports.tabMonth")}</TabsTrigger>
                <TabsTrigger value="quarter">{t("reports.quarters")}</TabsTrigger>
                <TabsTrigger value="year">{t("reports.tabYear")}</TabsTrigger>
              </TabsList>
            </Tabs>

            {/* ----------- CONFRONTO MENSILE ----------- */}
            {compareMode === "month" ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {t("reports.compareMonth")}
                </span>
                <Select value={cmpMonthA} onValueChange={setCmpMonthA}>
                  <SelectTrigger className="max-w-[180px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {months.map((m) => (
                      <SelectItem key={`ma-${m}`} value={m}>
                        {prettyPeriodLabel("monthly", m)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">vs</span>
                <Select value={cmpMonthB} onValueChange={setCmpMonthB}>
                  <SelectTrigger className="max-w-[180px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {months.map((m) => (
                      <SelectItem key={`mb-${m}`} value={m}>
                        {prettyPeriodLabel("monthly", m)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <DeltaCard
                  label={t("common.incomes")}
                  a={cmpMonthAData.income}
                  b={cmpMonthBData.income}
                  labelA={cmpMonthAData.label}
                  labelB={cmpMonthBData.label}
                  betterIfHigher
                />
                <DeltaCard
                  label={t("common.expenses")}
                  a={cmpMonthAData.expense}
                  b={cmpMonthBData.expense}
                  labelA={cmpMonthAData.label}
                  labelB={cmpMonthBData.label}
                  betterIfHigher={false}
                />
                <DeltaCard
                  label={t("tx.balance")}
                  a={cmpMonthAData.balance}
                  b={cmpMonthBData.balance}
                  labelA={cmpMonthAData.label}
                  labelB={cmpMonthBData.label}
                  betterIfHigher
                />
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    {t("reports.monthlyComparison")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ComparisonBars
                    data={monthsBars}
                    labelA={cmpMonthAData.label}
                    labelB={cmpMonthBData.label}
                  />
                </CardContent>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t("reports.expensesByCategoryDetail")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryHierarchyCompare
                      data={monthCompareExpense.hierarchy}
                      uncategorizedByKey={monthCompareExpense.uncategorizedByKey}
                      totalByKey={monthCompareExpense.totalByKey}
                      keys={monthKeys}
                      keyLabels={monthKeyLabels}
                      emptyText={t("reports.noExpenseMonths")}
                      tone="expense"
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t("reports.incomeByCategoryDetail")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CategoryHierarchyCompare
                      data={monthCompareIncome.hierarchy}
                      uncategorizedByKey={monthCompareIncome.uncategorizedByKey}
                      totalByKey={monthCompareIncome.totalByKey}
                      keys={monthKeys}
                      keyLabels={monthKeyLabels}
                      emptyText={t("reports.noIncomeMonths")}
                      tone="income"
                    />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <StoreIcon className="h-4 w-4" />
                    {t("reports.vendorsCompared")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <VendorCompareList
                    vendors={monthVendorsCompare}
                    keys={monthKeys}
                    keyLabels={monthKeyLabels}
                    emptyText={t("reports.noVendorMonths")}
                  />
                </CardContent>
              </Card>
            </section>
            ) : null}

            {/* ----------- CONFRONTO TRIMESTRALE ----------- */}
            {compareMode === "quarter" ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {t("reports.compareQuarter")}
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
                  label={t("common.incomes")}
                  a={cmpQuarterAData.income}
                  b={cmpQuarterBData.income}
                  labelA={cmpQuarterAData.label}
                  labelB={cmpQuarterBData.label}
                  betterIfHigher
                />
                <DeltaCard
                  label={t("common.expenses")}
                  a={cmpQuarterAData.expense}
                  b={cmpQuarterBData.expense}
                  labelA={cmpQuarterAData.label}
                  labelB={cmpQuarterBData.label}
                  betterIfHigher={false}
                />
                <DeltaCard
                  label={t("tx.balance")}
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
                    {t("reports.quarterlyComparison")}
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
                    <CardTitle>
                      {t("reports.expensesByCategoryDetail")}
                    </CardTitle>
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
                      emptyText={t("reports.noExpenseQuarters")}
                      tone="expense"
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t("reports.incomeByCategoryDetail")}
                    </CardTitle>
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
                      emptyText={t("reports.noIncomeQuarters")}
                      tone="income"
                    />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <StoreIcon className="h-4 w-4" />
                    {t("reports.vendorsCompared")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <VendorCompareList
                    vendors={quarterVendorsCompare}
                    keys={quarterKeys}
                    keyLabels={quarterKeyLabels}
                    emptyText={t("reports.noVendorQuarters")}
                  />
                </CardContent>
              </Card>
            </section>
            ) : null}

            {/* ----------- CONFRONTO ANNUALE (fino a 3) ----------- */}
            {compareMode === "year" ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {t("reports.compareYears")}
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
                    <SelectValue placeholder={t("reports.cOptional")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">{t("reports.cNone")}</SelectItem>
                    {years.map((y) => (
                      <SelectItem key={`yc-${y}`} value={String(y)}>
                        C · {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground ml-2">
                  {t("reports.chartMetric")}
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
                    <SelectItem value="income">{t("common.incomes")}</SelectItem>
                    <SelectItem value="expense">
                      {t("common.expenses")}
                    </SelectItem>
                    <SelectItem value="balance">{t("tx.balance")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <MultiDeltaCard
                  label={t("reports.annualIncome")}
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
                  label={t("reports.annualExpense")}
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
                  label={t("reports.annualBalance")}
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
                      {t("reports.totalsCompared")}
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
                        ? t("common.incomes")
                        : cmpYearMetric === "expense"
                          ? t("common.expenses")
                          : t("tx.balance")}{" "}
                      {t("reports.monthByMonthSuffix")}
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
                    <CardTitle>
                      {t("reports.expensesByCategoryDetail")}
                    </CardTitle>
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
                      emptyText={t("reports.noExpenseYears")}
                      tone="expense"
                    />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t("reports.incomeByCategoryDetail")}
                    </CardTitle>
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
                      emptyText={t("reports.noIncomeYears")}
                      tone="income"
                    />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <StoreIcon className="h-4 w-4" />
                    {t("reports.vendorsCompared")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <VendorCompareList
                    vendors={yearVendorsCompare}
                    keys={yearKeysCompare}
                    keyLabels={yearKeyLabels}
                    emptyText={t("reports.noVendorYears")}
                  />
                </CardContent>
              </Card>
            </section>
            ) : null}
          </div>
        </TabsContent>

        {/* ============ BUDGET vs REALE ============ */}
        <TabsContent value="budget">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Tabs
              value={budgetKind}
              onValueChange={(v) => setBudgetKind(v as TransactionKind)}
            >
              <TabsList>
                <TabsTrigger value="expense">{t("common.expenses")}</TabsTrigger>
                <TabsTrigger value="income">{t("common.incomes")}</TabsTrigger>
              </TabsList>
            </Tabs>
            <Tabs
              value={budgetPeriod}
              onValueChange={(v) =>
                handleBudgetPeriodChange(v as BudgetPeriod)
              }
            >
              <TabsList>
                <TabsTrigger value="monthly">
                  {t("budget.period_monthly")}
                </TabsTrigger>
                <TabsTrigger value="quarterly">
                  {t("budget.period_quarterly")}
                </TabsTrigger>
                <TabsTrigger value="yearly">
                  {t("budget.period_yearly")}
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <span className="text-sm text-muted-foreground">
              {t("reports.periodLabel")}
            </span>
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

          {budgetTree.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <AlertTriangle className="mx-auto h-8 w-8 text-warn" />
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("reports.noBudgetSet", {
                    what: isIncomeBudget
                      ? t("reports.incomesLower")
                      : t("reports.expensesLower"),
                  })}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              <div className="grid gap-3 md:grid-cols-2">
                {alertParents.length > 0 ? (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <AlertTriangle
                          className={`h-4 w-4 ${isIncomeBudget ? "text-warn" : "text-expense"}`}
                        />
                        {isIncomeBudget
                          ? t("reports.belowExpected")
                          : t("reports.overspending")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2 text-sm">
                        {alertParents.map((b) => (
                          <li
                            key={b.categoryId}
                            className="flex items-center justify-between"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{
                                  background: pickColor(
                                    b.categoryId,
                                    b.color ?? undefined
                                  ),
                                }}
                              />
                              {b.name}
                              {b.derived ? (
                                <Divide
                                  className="h-3 w-3 text-primary"
                                  aria-label={t("budget.derivedSmall")}
                                />
                              ) : null}
                            </span>
                            <Badge variant={isIncomeBudget ? "warn" : "expense"}>
                              {isIncomeBudget
                                ? `-${formatMoney(b.effectiveBudget - b.totalActual)}`
                                : `+${formatMoney(b.totalActual - b.effectiveBudget)}`}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ) : null}
                {okParents.length > 0 ? (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        {isIncomeBudget ? (
                          <CheckCircle2 className="h-4 w-4 text-income" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-warn" />
                        )}
                        {isIncomeBudget
                          ? t("reports.targetReached")
                          : t("reports.nearLimit")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2 text-sm">
                        {okParents.map((b) => (
                          <li
                            key={b.categoryId}
                            className="flex items-center justify-between"
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{
                                  background: pickColor(
                                    b.categoryId,
                                    b.color ?? undefined
                                  ),
                                }}
                              />
                              {b.name}
                              {b.derived ? (
                                <Divide
                                  className="h-3 w-3 text-primary"
                                  aria-label={t("budget.derivedSmall")}
                                />
                              ) : null}
                            </span>
                            <Badge variant={isIncomeBudget ? "income" : "warn"}>
                              {Math.round(b.ratio * 100)}%
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                ) : null}
              </div>

              <div>
                <h3 className="text-sm font-medium text-foreground mb-3">
                  {t("reports.detailByCategory")}
                  <span className="text-muted-foreground font-normal">
                    {" "}
                    {t("reports.expandForSubcats")}
                  </span>
                </h3>
                <BudgetVsActualList data={budgetTree} kind={budgetKind} />
              </div>
            </div>
          )}
        </TabsContent>

        {/* ============ STORICO SALDO ============ */}
        <TabsContent value="balance">
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              {t("reports.rangeLabel")}
            </span>
            <Select
              value={String(balanceMonths)}
              onValueChange={(v) => {
                // Guardia obbligata sui Select Radix controllati: un value senza
                // SelectItem corrispondente emette "" e azzererebbe la scelta.
                if (!v) return;
                setReportsUI((s) => ({ ...s, balanceMonths: Number(v) }));
              }}
            >
              <SelectTrigger className="max-w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="12">{t("reports.range12")}</SelectItem>
                <SelectItem value="24">{t("reports.range24")}</SelectItem>
                <SelectItem value="60">{t("reports.range60")}</SelectItem>
                <SelectItem value="0">{t("reports.rangeAll")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>
                {t("reports.balanceHistoryOf", { label: selectedLabel })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {balanceStats ? (
                <>
                  <BalanceHistoryChart
                    data={[...balanceHistory, ...balanceForecast.points]}
                    color={accountColor}
                  />
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-secondary/60 px-3 py-2">
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        {t("reports.balanceToday")}
                      </p>
                      <p
                        className={`mt-0.5 font-numeric text-lg font-semibold ${balanceStats.ultimo.balance >= 0 ? "text-income" : "text-expense"}`}
                      >
                        {formatMoney(balanceStats.ultimo.balance)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-secondary/60 px-3 py-2">
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        {t("reports.balanceChange")}
                      </p>
                      <p
                        className={`mt-0.5 font-numeric text-lg font-semibold ${balanceStats.delta >= 0 ? "text-income" : "text-expense"}`}
                      >
                        {balanceStats.delta >= 0 ? "+" : ""}
                        {formatMoney(balanceStats.delta)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-secondary/60 px-3 py-2">
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        {t("reports.balanceLowest")}
                      </p>
                      <p className="mt-0.5 font-numeric text-lg font-semibold">
                        {formatMoney(balanceStats.minimo.balance)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {balanceStats.minimo.label}
                      </p>
                    </div>
                  </div>
                  {balanceForecast.points.length ? (
                    <p className="mt-3 rounded-xl bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">
                      {t("reports.forecastHint", {
                        n: String(balanceForecast.basedOnMonths),
                        x: formatMoney(balanceForecast.monthlyNet),
                      })}
                    </p>
                  ) : null}
                  <p className="mt-3 text-xs text-muted-foreground">
                    {t("reports.balanceHint")}
                  </p>
                </>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {t("reports.noBalanceHistory")}
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
