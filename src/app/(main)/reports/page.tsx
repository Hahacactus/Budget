"use client";

import * as React from "react";
import { TrendingDown, TrendingUp, AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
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
import { useStore } from "@/lib/store";
import {
  getBudgetVsActual,
  getCategoryBreakdown,
  getMonthSummary,
  getYearMonthly,
} from "@/lib/analytics";
import { MONTHS_IT, formatMoney, monthKey } from "@/lib/utils";

export default function ReportsPage() {
  const store = useStore();
  const today = React.useMemo(() => new Date(), []);

  const [year, setYear] = React.useState<number>(today.getFullYear());
  const [month, setMonth] = React.useState<string>(monthKey(today));

  const yearly = getYearMonthly(store.transactions, year);
  const monthSummary = getMonthSummary(store.transactions, month);
  const expenseBreakdown = getCategoryBreakdown(
    store.transactions,
    store.categories,
    month,
    "expense"
  );
  const incomeBreakdown = getCategoryBreakdown(
    store.transactions,
    store.categories,
    month,
    "income"
  );
  const budgetVsActual = getBudgetVsActual(
    store.transactions,
    store.categories,
    store.budgets,
    month
  );

  const yearTotals = yearly.reduce(
    (acc, m) => ({
      income: acc.income + m.income,
      expense: acc.expense + m.expense,
    }),
    { income: 0, expense: 0 }
  );

  const months = React.useMemo(() => {
    const set = new Set<string>([monthKey(today)]);
    store.transactions.forEach((t) => set.add(monthKey(t.date)));
    return Array.from(set).sort().reverse();
  }, [store.transactions, today]);

  const years = React.useMemo(() => {
    const set = new Set<number>([today.getFullYear()]);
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
        description="Confronta i mesi, capisci dove vanno i soldi e tieni d'occhio gli scostamenti dal budget."
      />

      <Tabs defaultValue="month">
        <TabsList>
          <TabsTrigger value="month">Mensile</TabsTrigger>
          <TabsTrigger value="year">Annuale</TabsTrigger>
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
