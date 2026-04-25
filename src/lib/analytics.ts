import type { BudgetEntry, Category, Transaction } from "./types";
import { MONTHS_IT, monthKey } from "./utils";

export interface MonthSummary {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  balance: number;
}

export function getMonthSummary(
  transactions: Transaction[],
  key: string
): MonthSummary {
  const txs = transactions.filter((t) => monthKey(t.date) === key);
  const income = txs
    .filter((t) => t.kind === "income")
    .reduce((s, t) => s + t.amount, 0);
  const expense = txs
    .filter((t) => t.kind === "expense")
    .reduce((s, t) => s + t.amount, 0);
  const [y, m] = key.split("-");
  return {
    monthKey: key,
    label: `${MONTHS_IT[Number(m) - 1]} ${y}`,
    income,
    expense,
    balance: income - expense,
  };
}

export function getYearMonthly(
  transactions: Transaction[],
  year: number
): MonthSummary[] {
  const out: MonthSummary[] = [];
  for (let i = 0; i < 12; i++) {
    const key = `${year}-${String(i + 1).padStart(2, "0")}`;
    out.push(getMonthSummary(transactions, key));
  }
  return out;
}

export interface CategoryBreakdown {
  categoryId: string | null;
  name: string;
  color: string;
  amount: number;
  share: number; // 0..1
}

export function getCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKeyFilter?: string,
  kind: "income" | "expense" = "expense"
): CategoryBreakdown[] {
  const filtered = transactions.filter(
    (t) =>
      t.kind === kind &&
      (!monthKeyFilter || monthKey(t.date) === monthKeyFilter)
  );
  const total = filtered.reduce((s, t) => s + t.amount, 0) || 1;
  const map = new Map<string | null, number>();
  for (const t of filtered) {
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
  }
  const result: CategoryBreakdown[] = [];
  map.forEach((amount, categoryId) => {
    const cat = categories.find((c) => c.id === categoryId);
    result.push({
      categoryId,
      name: cat?.name ?? "Senza categoria",
      color: cat?.color ?? "#94a3b8",
      amount,
      share: amount / total,
    });
  });
  return result.sort((a, b) => b.amount - a.amount);
}

export interface BudgetVsActual {
  categoryId: string;
  name: string;
  color: string;
  budget: number;
  actual: number;
  delta: number; // negative = sotto budget (good), positive = sforamento
  ratio: number; // actual/budget
}

export function getBudgetVsActual(
  transactions: Transaction[],
  categories: Category[],
  budgets: BudgetEntry[],
  monthKeyFilter: string
): BudgetVsActual[] {
  const monthBudgets = budgets.filter((b) => b.monthKey === monthKeyFilter);
  const result: BudgetVsActual[] = [];
  for (const b of monthBudgets) {
    const cat = categories.find((c) => c.id === b.categoryId);
    if (!cat) continue;
    const actual = transactions
      .filter(
        (t) =>
          t.kind === "expense" &&
          t.categoryId === b.categoryId &&
          monthKey(t.date) === monthKeyFilter
      )
      .reduce((s, t) => s + t.amount, 0);
    result.push({
      categoryId: b.categoryId,
      name: cat.name,
      color: cat.color ?? "#94a3b8",
      budget: b.amount,
      actual,
      delta: actual - b.amount,
      ratio: b.amount > 0 ? actual / b.amount : 0,
    });
  }
  return result.sort((a, b) => b.ratio - a.ratio);
}
