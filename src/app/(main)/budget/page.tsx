"use client";

import * as React from "react";
import { Copy, Wallet } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/toaster";
import { MONTHS_IT, formatMoney, monthKey } from "@/lib/utils";

export default function BudgetPage() {
  const store = useStore();
  const toast = useToast();
  const today = React.useMemo(() => new Date(), []);

  // last 12 + next 6 months for selection
  const months = React.useMemo(() => {
    const out: string[] = [];
    for (let i = -12; i <= 6; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      out.push(monthKey(d));
    }
    return out;
  }, [today]);

  const [selected, setSelected] = React.useState<string>(monthKey(today));

  const expenseCategories = store.categories.filter(
    (c) => c.kind === "expense"
  );

  // Compute spent per category for the selected month.
  const spentByCategory = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const t of store.transactions) {
      if (t.kind !== "expense") continue;
      if (monthKey(t.date) !== selected) continue;
      if (!t.categoryId) continue;
      map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
    }
    return map;
  }, [store.transactions, selected]);

  const monthBudgets = React.useMemo(() => {
    const map = new Map<string, number>();
    store.budgets
      .filter((b) => b.monthKey === selected)
      .forEach((b) => map.set(b.categoryId, b.amount));
    return map;
  }, [store.budgets, selected]);

  const totalBudget = Array.from(monthBudgets.values()).reduce(
    (s, n) => s + n,
    0
  );
  const totalSpent = Array.from(spentByCategory.values()).reduce(
    (s, n) => s + n,
    0
  );

  const handleSet = async (categoryId: string, raw: string) => {
    const amount = parseFloat(raw.replace(",", ".")) || 0;
    if (amount <= 0) {
      const existing = store.budgets.find(
        (b) => b.monthKey === selected && b.categoryId === categoryId
      );
      if (existing) {
        await store.deleteBudget(existing.id);
      }
      return;
    }
    await store.setBudget(selected, categoryId, amount);
  };

  const copyFromPrevious = async () => {
    const [y, m] = selected.split("-").map(Number);
    const prev = new Date(y, m - 2, 1);
    const prevKey = monthKey(prev);
    const prevBudgets = store.budgets.filter((b) => b.monthKey === prevKey);
    if (prevBudgets.length === 0) {
      toast.info("Nessun budget nel mese precedente");
      return;
    }
    for (const b of prevBudgets) {
      await store.setBudget(selected, b.categoryId, b.amount);
    }
    toast.success(`${prevBudgets.length} voci copiate dal mese precedente`);
  };

  const [y, mm] = selected.split("-");
  const monthLabel = `${MONTHS_IT[Number(mm) - 1]} ${y}`;

  return (
    <div>
      <PageHeader
        title="Budget mensile"
        description="Imposta un budget per ogni categoria di uscita. Il sistema confronta in tempo reale il pianificato con il reale."
        actions={
          <>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger className="min-w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {months.map((m) => {
                  const [yy, MM] = m.split("-");
                  return (
                    <SelectItem key={m} value={m}>
                      {MONTHS_IT[Number(MM) - 1]} {yy}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={copyFromPrevious}>
              <Copy className="h-4 w-4" />
              Copia mese precedente
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-3 mb-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Budget totale
            </p>
            <p className="mt-2 font-numeric text-2xl font-semibold">
              {formatMoney(totalBudget)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{monthLabel}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Speso
            </p>
            <p className="mt-2 font-numeric text-2xl font-semibold text-expense">
              {formatMoney(totalSpent)}
            </p>
            <Progress
              value={totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0}
              tint={
                totalBudget > 0 && totalSpent > totalBudget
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
              Disponibile
            </p>
            <p
              className={`mt-2 font-numeric text-2xl font-semibold ${totalBudget - totalSpent >= 0 ? "text-income" : "text-expense"}`}
            >
              {formatMoney(totalBudget - totalSpent)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {totalBudget > 0
                ? `${Math.max(0, Math.round((1 - totalSpent / totalBudget) * 100))}% rimanente`
                : "Nessun budget impostato"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="h-4 w-4" />
            Budget per categoria
          </CardTitle>
        </CardHeader>
        <CardContent>
          {expenseCategories.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="Crea prima le categorie"
              description="Per impostare un budget servono categorie di uscita. Vai alla sezione Categorie."
            />
          ) : (
            <div className="space-y-3">
              {expenseCategories.map((c) => {
                const budget = monthBudgets.get(c.id) ?? 0;
                const spent = spentByCategory.get(c.id) ?? 0;
                const pct = budget > 0 ? Math.min(150, (spent / budget) * 100) : 0;
                const tint =
                  budget === 0
                    ? "hsl(var(--muted-foreground))"
                    : spent > budget
                      ? "hsl(var(--expense))"
                      : pct > 85
                        ? "hsl(var(--warn))"
                        : c.color ?? "hsl(var(--income))";
                return (
                  <div
                    key={c.id}
                    className="grid grid-cols-12 gap-3 items-center rounded-2xl border border-border/60 bg-card p-3.5 shadow-soft"
                  >
                    <div className="col-span-12 md:col-span-5 flex items-center gap-3 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ background: c.color ?? "currentColor" }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{c.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Speso {formatMoney(spent)}
                          {budget > 0
                            ? ` di ${formatMoney(budget)}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="col-span-12 md:col-span-4">
                      <Progress value={Math.min(100, pct)} tint={tint} />
                    </div>
                    <div className="col-span-8 md:col-span-2">
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="10"
                        min="0"
                        defaultValue={budget || ""}
                        onBlur={(e) => handleSet(c.id, e.target.value)}
                        placeholder="0,00"
                        className="font-numeric text-right"
                      />
                    </div>
                    <div className="col-span-4 md:col-span-1 flex items-center justify-end">
                      {budget > 0 ? (
                        <Badge
                          variant={
                            spent > budget
                              ? "expense"
                              : pct > 85
                                ? "warn"
                                : "income"
                          }
                        >
                          {Math.round(pct)}%
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
