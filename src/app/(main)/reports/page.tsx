"use client";

import * as React from "react";
import { TrendingDown, TrendingUp, AlertTriangle, Download } from "lucide-react";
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
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import {
  getBudgetVsActual,
  getCategoryBreakdown,
  getMonthSummary,
  getYearMonthly,
  getYearSummary,
} from "@/lib/analytics";
import { MONTHS_IT, formatMoney, monthKey } from "@/lib/utils";

export default function ReportsPage() {
  const store = useStore();
  const { selectedAccountId, selectedLabel } = useAccount();
  const toast = useToast();
  const today = React.useMemo(() => new Date(), []);

  const [year, setYear] = React.useState<number>(today.getFullYear());
  const [month, setMonth] = React.useState<string>(monthKey(today));

  // Stato per il tab "Confronto": due selettori indipendenti per mesi e anni.
  const previousMonthKey = React.useMemo(() => {
    const d = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    return monthKey(d);
  }, [today]);
  const [cmpMonthA, setCmpMonthA] = React.useState<string>(monthKey(today));
  const [cmpMonthB, setCmpMonthB] = React.useState<string>(previousMonthKey);
  const [cmpYearA, setCmpYearA] = React.useState<number>(today.getFullYear());
  const [cmpYearB, setCmpYearB] = React.useState<number>(
    today.getFullYear() - 1
  );
  const [cmpYearMetric, setCmpYearMetric] = React.useState<
    "income" | "expense" | "balance"
  >("expense");

  const handleExport = () => {
    try {
      exportWorkbook(
        {
          accounts: store.accounts,
          categories: store.categories,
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

  const yearly = getYearMonthly(store.transactions, year, selectedAccountId);
  const monthSummary = getMonthSummary(store.transactions, month, selectedAccountId);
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
  const budgetVsActual = getBudgetVsActual(
    store.transactions,
    store.categories,
    store.budgets,
    month,
    selectedAccountId
  );

  const yearTotals = yearly.reduce(
    (acc, m) => ({
      income: acc.income + m.income,
      expense: acc.expense + m.expense,
    }),
    { income: 0, expense: 0 }
  );

  // ----- Dati per il tab "Confronto" -----
  // Mesi: due MonthSummary affiancati
  const cmpMonthAData = getMonthSummary(
    store.transactions,
    cmpMonthA,
    selectedAccountId
  );
  const cmpMonthBData = getMonthSummary(
    store.transactions,
    cmpMonthB,
    selectedAccountId
  );
  const monthsBars = [
    {
      metric: "Entrate",
      A: cmpMonthAData.income,
      B: cmpMonthBData.income,
    },
    {
      metric: "Uscite",
      A: cmpMonthAData.expense,
      B: cmpMonthBData.expense,
    },
    {
      metric: "Saldo",
      A: cmpMonthAData.balance,
      B: cmpMonthBData.balance,
    },
  ];

  // Anni: array di 12 mesi per ciascuno + totali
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
  const yearsBars = [
    {
      metric: "Entrate",
      A: cmpYearASummary.income,
      B: cmpYearBSummary.income,
    },
    {
      metric: "Uscite",
      A: cmpYearASummary.expense,
      B: cmpYearBSummary.expense,
    },
    {
      metric: "Saldo",
      A: cmpYearASummary.balance,
      B: cmpYearBSummary.balance,
    },
  ];

  const months = React.useMemo(() => {
    const set = new Set<string>([monthKey(today)]);
    // Sempre presenti: ultimi 24 mesi così il selettore "mese precedente"
    // è sempre cliccabile anche su DB vuoto.
    for (let i = -24; i <= 0; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      set.add(monthKey(d));
    }
    store.transactions.forEach((t) => set.add(monthKey(t.date)));
    return Array.from(set).sort().reverse();
  }, [store.transactions, today]);

  const years = React.useMemo(() => {
    // Sempre presenti: anno corrente + anno prossimo. Quando arriva il 2027
    // ci sarà automaticamente. Più tutti gli anni con movimenti.
    const cur = today.getFullYear();
    const set = new Set<number>([cur, cur + 1]);
    store.transactions.forEach((t) => set.add(new Date(t.date).getFullYear()));
    return Array.from(set).sort((a, b) => b - a);
  }, [store.transactions, today]);

  const overBudget = budgetVsActual.filter((b) => b.ratio > 1);
  const closeToLimit = budgetVsActual.filter(
    (b) => b.ratio <= 1 && b.ratio > 0.85
  );

  return (
    <div>
      <PageHeader
        title="Report e analisi"
        description={`Confronta i mesi e gli scostamenti dal budget — ${selectedLabel}.`}
        accountSwitcher={<AccountSwitcher />}
        actions={
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" />
            Esporta Excel
          </Button>
        }
      />

      <Tabs defaultValue="month">
        <TabsList>
          <TabsTrigger value="month">Mensile</TabsTrigger>
          <TabsTrigger value="year">Annuale</TabsTrigger>
          <TabsTrigger value="compare">Confronto</TabsTrigger>
          <TabsTrigger value="budget">Budget vs Reale</TabsTrigger>
        </TabsList>

        {/* MONTHLY */}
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

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Top categorie di spesa</CardTitle>
            </CardHeader>
            <CardContent>
              {expenseBreakdown.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nessuna spesa per questo mese.
                </p>
              ) : (
                <ul className="space-y-3">
                  {expenseBreakdown.slice(0, 8).map((b) => (
                    <li key={b.categoryId ?? "none"} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: b.color }}
                          />
                          <span className="font-medium">{b.name}</span>
                        </span>
                        <span className="font-numeric font-medium">
                          {formatMoney(b.amount)}
                        </span>
                      </div>
                      <Progress value={b.share * 100} tint={b.color} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* YEARLY */}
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
              </CardContent>
            </Card>
          </div>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Dettaglio mese per mese</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto -mx-2">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-3 py-2 font-medium">Mese</th>
                      <th className="px-3 py-2 font-medium text-right">Entrate</th>
                      <th className="px-3 py-2 font-medium text-right">Uscite</th>
                      <th className="px-3 py-2 font-medium text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yearly.map((m) => (
                      <tr key={m.monthKey} className="border-t border-border/60">
                        <td className="px-3 py-2.5 font-medium">{m.label}</td>
                        <td className="px-3 py-2.5 text-right font-numeric text-income">
                          {m.income ? formatMoney(m.income) : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right font-numeric text-expense">
                          {m.expense ? formatMoney(m.expense) : "—"}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-numeric font-medium ${m.balance >= 0 ? "text-income" : "text-expense"}`}
                        >
                          {m.income + m.expense ? formatMoney(m.balance) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* CONFRONTO */}
        <TabsContent value="compare">
          <div className="space-y-6">
            {/* ----- Confronto MESI ----- */}
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  Confronta mese:
                </span>
                <Select value={cmpMonthA} onValueChange={setCmpMonthA}>
                  <SelectTrigger className="max-w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {months.map((m) => {
                      const [y, mm] = m.split("-");
                      return (
                        <SelectItem key={`a-${m}`} value={m}>
                          {MONTHS_IT[Number(mm) - 1]} {y}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <span className="text-sm text-muted-foreground">vs</span>
                <Select value={cmpMonthB} onValueChange={setCmpMonthB}>
                  <SelectTrigger className="max-w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {months.map((m) => {
                      const [y, mm] = m.split("-");
                      return (
                        <SelectItem key={`b-${m}`} value={m}>
                          {MONTHS_IT[Number(mm) - 1]} {y}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 md:grid-cols-3 mb-4">
                <DeltaCard
                  label="Entrate"
                  a={cmpMonthAData.income}
                  b={cmpMonthBData.income}
                  labelA={cmpMonthAData.label}
                  labelB={cmpMonthBData.label}
                  betterIfHigher
                />
                <DeltaCard
                  label="Uscite"
                  a={cmpMonthAData.expense}
                  b={cmpMonthBData.expense}
                  labelA={cmpMonthAData.label}
                  labelB={cmpMonthBData.label}
                  betterIfHigher={false}
                />
                <DeltaCard
                  label="Saldo"
                  a={cmpMonthAData.balance}
                  b={cmpMonthBData.balance}
                  labelA={cmpMonthAData.label}
                  labelB={cmpMonthBData.label}
                  betterIfHigher
                />
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Confronto mensile</CardTitle>
                </CardHeader>
                <CardContent>
                  <ComparisonBars
                    data={monthsBars}
                    labelA={cmpMonthAData.label}
                    labelB={cmpMonthBData.label}
                  />
                </CardContent>
              </Card>
            </div>

            {/* ----- Confronto ANNI ----- */}
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  Confronta anno:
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
                        {y}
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
                        {y}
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

              <div className="grid gap-3 md:grid-cols-3 mb-4">
                <DeltaCard
                  label="Entrate annue"
                  a={cmpYearASummary.income}
                  b={cmpYearBSummary.income}
                  labelA={String(cmpYearA)}
                  labelB={String(cmpYearB)}
                  betterIfHigher
                />
                <DeltaCard
                  label="Uscite annue"
                  a={cmpYearASummary.expense}
                  b={cmpYearBSummary.expense}
                  labelA={String(cmpYearA)}
                  labelB={String(cmpYearB)}
                  betterIfHigher={false}
                />
                <DeltaCard
                  label="Saldo annuo"
                  a={cmpYearASummary.balance}
                  b={cmpYearBSummary.balance}
                  labelA={String(cmpYearA)}
                  labelB={String(cmpYearB)}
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
                      labelA={String(cmpYearA)}
                      labelB={String(cmpYearB)}
                      metric={cmpYearMetric}
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* BUDGET */}
        <TabsContent value="budget">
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

          {budgetVsActual.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <AlertTriangle className="mx-auto h-8 w-8 text-warn" />
                <p className="mt-2 text-sm text-muted-foreground">
                  Nessun budget impostato per questo mese. Vai nella sezione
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

// -----------------------------------------------------------------------------
// DeltaCard: due valori a confronto + delta numerico e percentuale.
// `betterIfHigher` controlla la colorazione del delta: per le uscite, un delta
// negativo è "buono" (verde) → betterIfHigher=false.
// -----------------------------------------------------------------------------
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
