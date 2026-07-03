import type { BudgetPeriod, Category, Transaction } from "../types";
import { monthKey } from "../utils";
import { inScope, txInPeriod } from "./periods";
import { isRealized, isInvestmentCash } from "./pending";

// -----------------------------------------------------------------------------
// Breakdown per categoria
// -----------------------------------------------------------------------------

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
      isRealized(t) &&
      !isInvestmentCash(t) &&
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

/** Variante di `getCategoryBreakdown` parametrizzata sul periodo (mensile,
 *  trimestrale, annuale). Quando periodKey è undefined, considera tutto. */
export function getCategoryBreakdownByPeriod(
  transactions: Transaction[],
  categories: Category[],
  period: BudgetPeriod,
  periodKey: string,
  kind: "income" | "expense" = "expense",
  accountId?: string | null
): CategoryBreakdown[] {
  const filtered = transactions.filter(
    (t) =>
      isRealized(t) &&
      !isInvestmentCash(t) &&
      t.kind === kind &&
      txInPeriod(t.date, period, periodKey) &&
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

// -----------------------------------------------------------------------------
// Drill-down padre → figlie
// -----------------------------------------------------------------------------

export interface CategoryHierarchyNode {
  /** Categoria padre (top-level). */
  parent: Category;
  parentColor: string;
  /** Spese imputate direttamente al padre (cioè movimenti con categoryId = padre). */
  directAmount: number;
  /** Spese delle figlie, dettagliate. */
  children: Array<{ category: Category; amount: number }>;
  /** Totale = directAmount + somma figlie. */
  totalAmount: number;
  /** Quota sul totale del periodo. */
  share: number;
}

/** Aggrega le spese (o entrate) per padre, mostrando il dettaglio delle figlie
 *  in una struttura ad albero. Movimenti senza categoria o con categoria
 *  orfana finiscono in un nodo "Senza categoria" (parent=undefined → escluso
 *  dalla struttura, gli aggreghiamo alla fine come pseudo-padre). */
export function getCategoryHierarchyByPeriod(
  transactions: Transaction[],
  categories: Category[],
  period: BudgetPeriod,
  periodKey: string,
  kind: "income" | "expense" = "expense",
  accountId?: string | null
): {
  hierarchy: CategoryHierarchyNode[];
  uncategorizedAmount: number;
  totalAmount: number;
} {
  const tops = categories.filter((c) => !c.parentId && c.kind === kind);
  const filtered = transactions.filter(
    (t) =>
      isRealized(t) &&
      !isInvestmentCash(t) &&
      t.kind === kind &&
      txInPeriod(t.date, period, periodKey) &&
      inScope(t, accountId)
  );
  // Mappa amount per categoryId
  const sumByCat = new Map<string | null, number>();
  for (const t of filtered) {
    sumByCat.set(t.categoryId, (sumByCat.get(t.categoryId) ?? 0) + t.amount);
  }
  const totalAmount = filtered.reduce((s, t) => s + t.amount, 0);
  const safeTotal = totalAmount || 1;

  const hierarchy: CategoryHierarchyNode[] = [];
  for (const parent of tops) {
    const directAmount = sumByCat.get(parent.id) ?? 0;
    const childrenList = categories.filter((c) => c.parentId === parent.id);
    const childrenWithAmount = childrenList
      .map((c) => ({
        category: c,
        amount: sumByCat.get(c.id) ?? 0,
      }))
      // Nascondi figlie senza spesa per ridurre il rumore.
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    const totalForParent =
      directAmount + childrenWithAmount.reduce((s, c) => s + c.amount, 0);
    if (totalForParent === 0) continue; // niente speso → salta il padre
    hierarchy.push({
      parent,
      parentColor: parent.color ?? "#94a3b8",
      directAmount,
      children: childrenWithAmount,
      totalAmount: totalForParent,
      share: totalForParent / safeTotal,
    });
  }

  // Calcola "non categorizzato": somma per categorie orfane o null
  const visibleIds = new Set(categories.map((c) => c.id));
  let uncategorizedAmount = sumByCat.get(null) ?? 0;
  // Categorie ORFANE (parentId che non esiste) le aggreghiamo qui
  for (const c of categories) {
    if (c.parentId && !visibleIds.has(c.parentId)) {
      uncategorizedAmount += sumByCat.get(c.id) ?? 0;
    }
  }

  return {
    hierarchy: hierarchy.sort((a, b) => b.totalAmount - a.totalAmount),
    uncategorizedAmount,
    totalAmount,
  };
}
