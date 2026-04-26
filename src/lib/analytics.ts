import type {
  BudgetEntry,
  BudgetPeriod,
  Category,
  Transaction,
} from "./types";
import { MONTHS_IT, monthKey } from "./utils";

// -----------------------------------------------------------------------------
// Helpers periodo (mensile / trimestrale / annuale)
// -----------------------------------------------------------------------------

/** Genera la "chiave" del periodo che contiene la data:
 *    monthly  → "2026-04"
 *    quarterly → "2026-Q2"
 *    yearly   → "2026"  */
export function getPeriodKey(
  date: string | Date,
  period: BudgetPeriod
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  if (period === "yearly") return String(y);
  if (period === "quarterly") return `${y}-Q${Math.ceil(m / 3)}`;
  return `${y}-${String(m).padStart(2, "0")}`;
}

/** True se la transazione cade dentro il periodo identificato da (period, key). */
export function txInPeriod(
  txDate: string,
  period: BudgetPeriod,
  key: string
): boolean {
  if (period === "monthly") return monthKey(txDate) === key;
  const d = new Date(txDate);
  const y = d.getFullYear();
  if (period === "yearly") return String(y) === key;
  // quarterly
  const m = d.getMonth() + 1;
  const q = Math.ceil(m / 3);
  const expected = `${y}-Q${q}`;
  return expected === key;
}

/** Etichetta human-readable per un (period, key) — usata nelle UI. */
export function prettyPeriodLabel(
  period: BudgetPeriod,
  key: string
): string {
  if (period === "monthly") {
    const [y, m] = key.split("-");
    return `${MONTHS_IT[Number(m) - 1]} ${y}`;
  }
  if (period === "quarterly") {
    const [y, q] = key.split("-Q");
    return `Q${q} ${y}`;
  }
  return key; // annuale: "2026"
}

// Filtri "scope": null/undefined = complessivo (tutti i conti). Stringa = quel
// conto specifico. Tutte le funzioni accettano questo parametro come optional
// per essere drop-in compatibili coi vecchi call site.
function inScope(t: { accountId?: string }, accountId?: string | null) {
  return !accountId || t.accountId === accountId;
}

export interface MonthSummary {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  balance: number;
}

export function getMonthSummary(
  transactions: Transaction[],
  key: string,
  accountId?: string | null
): MonthSummary {
  const txs = transactions.filter(
    (t) => monthKey(t.date) === key && inScope(t, accountId)
  );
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
  year: number,
  accountId?: string | null
): MonthSummary[] {
  const out: MonthSummary[] = [];
  for (let i = 0; i < 12; i++) {
    const key = `${year}-${String(i + 1).padStart(2, "0")}`;
    out.push(getMonthSummary(transactions, key, accountId));
  }
  return out;
}

export interface YearSummary {
  year: number;
  income: number;
  expense: number;
  balance: number;
}

export function getYearSummary(
  transactions: Transaction[],
  year: number,
  accountId?: string | null
): YearSummary {
  const monthly = getYearMonthly(transactions, year, accountId);
  const income = monthly.reduce((s, m) => s + m.income, 0);
  const expense = monthly.reduce((s, m) => s + m.expense, 0);
  return { year, income, expense, balance: income - expense };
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
  kind: "income" | "expense" = "expense",
  accountId?: string | null
): CategoryBreakdown[] {
  const filtered = transactions.filter(
    (t) =>
      t.kind === kind &&
      (!monthKeyFilter || monthKey(t.date) === monthKeyFilter) &&
      inScope(t, accountId)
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
  periodKeyFilter: string,
  accountId?: string | null,
  period: BudgetPeriod = "monthly"
): BudgetVsActual[] {
  // Per il "complessivo" sommiamo i budget di TUTTI i conti per la stessa
  // categoria/periodo (sennò mostreremmo solo il budget di un conto, fuorviante).
  const periodBudgets = budgets.filter(
    (b) =>
      b.monthKey === periodKeyFilter &&
      (b.period ?? "monthly") === period &&
      inScope(b, accountId)
  );
  // Aggrega budget per categoria (somma i budget cross-conto se complessivo)
  const budgetByCategory = new Map<string, number>();
  for (const b of periodBudgets) {
    budgetByCategory.set(
      b.categoryId,
      (budgetByCategory.get(b.categoryId) ?? 0) + b.amount
    );
  }
  const result: BudgetVsActual[] = [];
  budgetByCategory.forEach((budgetAmount, categoryId) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const actual = transactions
      .filter(
        (t) =>
          t.kind === "expense" &&
          t.categoryId === categoryId &&
          txInPeriod(t.date, period, periodKeyFilter) &&
          inScope(t, accountId)
      )
      .reduce((s, t) => s + t.amount, 0);
    result.push({
      categoryId,
      name: cat.name,
      color: cat.color ?? "#94a3b8",
      budget: budgetAmount,
      actual,
      delta: actual - budgetAmount,
      ratio: budgetAmount > 0 ? actual / budgetAmount : 0,
    });
  });
  return result.sort((a, b) => b.ratio - a.ratio);
}

// Saldo "a oggi" di un conto: saldo iniziale + (entrate - uscite).
// Se accountId è null/undefined → somma tutti i conti.
export function getAccountBalance(
  transactions: Transaction[],
  initialBalances: Map<string, number>,
  accountId?: string | null
): number {
  const txs = transactions.filter((t) => inScope(t, accountId));
  const movement = txs.reduce(
    (s, t) => s + (t.kind === "income" ? t.amount : -t.amount),
    0
  );
  let initial = 0;
  if (accountId) {
    initial = initialBalances.get(accountId) ?? 0;
  } else {
    initialBalances.forEach((v) => {
      initial += v;
    });
  }
  return initial + movement;
}
