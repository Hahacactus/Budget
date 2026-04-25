"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  ScanLine,
  Plus,
  Wallet,
  TrendingUp,
  ListChecks,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { CashflowChart } from "@/components/charts/cashflow-chart";
import { CategoryDonut } from "@/components/charts/category-donut";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/store";
import {
  getMonthSummary,
  getYearMonthly,
  getCategoryBreakdown,
} from "@/lib/analytics";
import { monthKey, MONTHS_IT } from "@/lib/utils";

export default function DashboardPage() {
  const store = useStore();
  const today = React.useMemo(() => new Date(), []);
  const currentKey = monthKey(today);
  const previousKey = monthKey(
    new Date(today.getFullYear(), today.getMonth() - 1, 1)
  );

  const current = getMonthSummary(store.transactions, currentKey);
  const previous = getMonthSummary(store.transactions, previousKey);
  const yearly = getYearMonthly(store.transactions, today.getFullYear());
  const breakdown = getCategoryBreakdown(
    store.transactions,
    store.categories,
    currentKey,
    "expense"
  ).slice(0, 8);

  const expenseTrend =
    previous.expense > 0
      ? ((current.expense - previous.expense) / previous.expense) * 100
      : 0;
  const incomeTrend =
    previous.income > 0
      ? ((current.income - previous.income) / previous.income) * 100
      : 0;
  const balanceTrend =
    previous.balance !== 0
      ? ((current.balance - previous.balance) / Math.abs(previous.balance)) * 100
      : 0;

  const recent = store.transactions.slice(0, 6);
  const monthLabel = `${MONTHS_IT[today.getMonth()]} ${today.getFullYear()}`;

  return (
    <div>
      <PageHeader
        title={`Ciao, ecco ${monthLabel}`}
        description="Una panoramica del budget familiare di questo mese, sempre aggiornata."
        actions={
          <>
            <Link href="/scan">
              <Button variant="outline" size="default">
                <ScanLine className="h-4 w-4" />
                Scansiona scontrino
              </Button>
            </Link>
            <Link href="/transactions?new=1">
              <Button size="default">
                <Plus className="h-4 w-4" />
                Nuovo movimento
              </Button>
            </Link>
          </>
        }
      />

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard
          label="Entrate del mese"
          value={current.income}
          tone="income"
          icon={ArrowUpRight}
          trend={previous.income ? { delta: incomeTrend } : undefined}
        />
        <StatCard
          label="Uscite del mese"
          value={current.expense}
          tone="expense"
          icon={ArrowDownRight}
          trend={previous.expense ? { delta: expenseTrend } : undefined}
        />
        <StatCard
          label="Saldo netto"
          value={current.balance}
          tone={current.balance >= 0 ? "income" : "expense"}
          icon={Wallet}
          trend={
            previous.balance !== 0 ? { delta: balanceTrend } : undefined
          }
        />
      </section>

      <section className="grid gap-4 mt-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div>
              <CardTitle>Andamento {today.getFullYear()}</CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Entrate e uscite mese per mese
              </p>
            </div>
            <Badge variant="primary" className="gap-1.5">
              <TrendingUp className="h-3 w-3" />
              {yearly.filter((m) => m.income + m.expense > 0).length} mesi attivi
            </Badge>
          </CardHeader>
          <CardContent className="pt-2">
            <CashflowChart data={yearly} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Spese per categoria</CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">
              {monthLabel}
            </p>
          </CardHeader>
          <CardContent className="pt-2">
            <CategoryDonut
              data={breakdown}
              centerLabel="Totale uscite"
              centerValue={current.expense}
            />
            {breakdown.length > 0 ? (
              <ul className="mt-4 space-y-1.5 max-h-40 overflow-y-auto scrollbar-thin pr-1">
                {breakdown.map((b) => (
                  <li
                    key={b.categoryId ?? "none"}
                    className="flex items-center gap-2 text-xs"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: b.color }}
                    />
                    <span className="flex-1 truncate text-foreground/80">
                      {b.name}
                    </span>
                    <span className="font-numeric font-medium">
                      {(b.share * 100).toFixed(0)}%
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      </section>

      <section className="mt-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2">
              <ListChecks className="h-4 w-4" />
              Movimenti recenti
            </CardTitle>
            <Link
              href="/transactions"
              className="text-xs font-medium text-primary hover:underline"
            >
              Vedi tutti →
            </Link>
          </CardHeader>
          <CardContent className="pt-2">
            {recent.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title="Nessun movimento ancora"
                description="Aggiungi il tuo primo movimento o scansiona uno scontrino per iniziare."
              />
            ) : (
              <div className="-mx-2">
                {recent.map((t) => (
                  <TransactionRow
                    key={t.id}
                    transaction={t}
                    category={
                      store.categories.find((c) => c.id === t.categoryId) ??
                      undefined
                    }
                    onToggle={() => store.toggleCheck(t.id)}
                    compact
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
