import type { BudgetPeriod, Category, Transaction, Vendor } from "../types";
import { inScope, txInPeriod } from "./periods";
import { isRealized, isInvestmentCash } from "./pending";

// -----------------------------------------------------------------------------
// Confronto multi-periodo (per la tab "Confronto" del report)
// -----------------------------------------------------------------------------

/** Versione del CategoryHierarchyNode che porta gli importi su N periodi (key)
 *  invece di un singolo periodo. Usata dal confronto trimestrale (2 chiavi) e
 *  dal confronto annuale a 3 vie (3 chiavi). I numeric delta li calcola la UI:
 *  l'analytics si limita a fornire amount-by-key. */
export interface CategoryHierarchyCompareNode {
  parent: Category;
  parentColor: string;
  /** Importo "diretto sul padre" per ciascuna chiave del periodo confrontato. */
  directByKey: Record<string, number>;
  /** Figlie con relativi importi per chiave. */
  children: Array<{
    category: Category;
    color: string;
    amountByKey: Record<string, number>;
    /** Somma su tutte le chiavi — usata SOLO per ordinamento. */
    sumAcrossKeys: number;
  }>;
  /** Total per chiave = directByKey[key] + sum(children.amountByKey[key]). */
  totalByKey: Record<string, number>;
  /** Somma di tutti i totalByKey — usata per ordinare. */
  sumAcrossKeys: number;
}

/** Costruisce un array di nodi gerarchici padre→figlie con importi per ciascuna
 *  delle `keys` del periodo passato. Filtra padri con 0 ovunque e figlie con 0
 *  ovunque, così la UI non mostra rumore. Le orfane e i null finiscono
 *  in `uncategorizedByKey` (aggregato). */
export function getCategoryHierarchyCompare(
  transactions: Transaction[],
  categories: Category[],
  period: BudgetPeriod,
  keys: string[],
  kind: "income" | "expense" = "expense",
  accountId?: string | null
): {
  hierarchy: CategoryHierarchyCompareNode[];
  uncategorizedByKey: Record<string, number>;
  totalByKey: Record<string, number>;
} {
  // sumByCatByKey[categoryId][key] = importo
  const sumByCatByKey = new Map<string | null, Record<string, number>>();
  const totalByKey: Record<string, number> = {};
  for (const k of keys) totalByKey[k] = 0;

  for (const t of transactions) {
    if (!isRealized(t)) continue;
    if (isInvestmentCash(t)) continue;
    if (t.kind !== kind) continue;
    if (!inScope(t, accountId)) continue;
    for (const k of keys) {
      if (txInPeriod(t.date, period, k)) {
        const row = sumByCatByKey.get(t.categoryId) ?? {};
        row[k] = (row[k] ?? 0) + t.amount;
        sumByCatByKey.set(t.categoryId, row);
        totalByKey[k] += t.amount;
        break; // una transazione cade in al più un periodo per ciascuna chiave del SAME period type
      }
    }
  }

  const tops = categories.filter((c) => !c.parentId && c.kind === kind);
  const hierarchy: CategoryHierarchyCompareNode[] = [];

  for (const parent of tops) {
    const directRow = sumByCatByKey.get(parent.id) ?? {};
    const directByKey: Record<string, number> = {};
    for (const k of keys) directByKey[k] = directRow[k] ?? 0;

    const childrenList = categories.filter((c) => c.parentId === parent.id);
    const childrenWithAmount = childrenList
      .map((c) => {
        const row = sumByCatByKey.get(c.id) ?? {};
        const amountByKey: Record<string, number> = {};
        let sumAcrossKeys = 0;
        for (const k of keys) {
          const v = row[k] ?? 0;
          amountByKey[k] = v;
          sumAcrossKeys += v;
        }
        return {
          category: c,
          color: c.color ?? "#94a3b8",
          amountByKey,
          sumAcrossKeys,
        };
      })
      .filter((c) => c.sumAcrossKeys > 0)
      .sort((a, b) => b.sumAcrossKeys - a.sumAcrossKeys);

    const totalByKeyForParent: Record<string, number> = {};
    let sumAcrossKeys = 0;
    for (const k of keys) {
      const childSum = childrenWithAmount.reduce(
        (s, c) => s + (c.amountByKey[k] ?? 0),
        0
      );
      const t = directByKey[k] + childSum;
      totalByKeyForParent[k] = t;
      sumAcrossKeys += t;
    }
    if (sumAcrossKeys === 0) continue;

    hierarchy.push({
      parent,
      parentColor: parent.color ?? "#94a3b8",
      directByKey,
      children: childrenWithAmount,
      totalByKey: totalByKeyForParent,
      sumAcrossKeys,
    });
  }

  // Uncategorized: categoryId null + orfane (parent inesistente)
  const uncategorizedByKey: Record<string, number> = {};
  for (const k of keys) uncategorizedByKey[k] = 0;
  const visibleIds = new Set(categories.map((c) => c.id));
  const nullRow = sumByCatByKey.get(null);
  if (nullRow) {
    for (const k of keys) uncategorizedByKey[k] += nullRow[k] ?? 0;
  }
  for (const c of categories) {
    if (c.parentId && !visibleIds.has(c.parentId)) {
      const row = sumByCatByKey.get(c.id);
      if (row) for (const k of keys) uncategorizedByKey[k] += row[k] ?? 0;
    }
  }

  return {
    hierarchy: hierarchy.sort((a, b) => b.sumAcrossKeys - a.sumAcrossKeys),
    uncategorizedByKey,
    totalByKey,
  };
}

/** Vendor entry con importi e conteggi su N periodi a confronto. */
export interface VendorCompareEntry {
  vendorId: string;
  name: string;
  color: string;
  amountByKey: Record<string, number>;
  countByKey: Record<string, number>;
  /** Somma su tutte le chiavi — solo per ordinamento. */
  sumAcrossKeys: number;
}

/** Aggrega per fornitore gli importi e i conteggi sui periodi confrontati.
 *  I movimenti senza vendorId vengono ignorati (coerente con
 *  getVendorBreakdownByPeriod). */
export function getVendorCompare(
  transactions: Transaction[],
  vendors: Vendor[],
  period: BudgetPeriod,
  keys: string[],
  kind: "income" | "expense" = "expense",
  accountId?: string | null
): VendorCompareEntry[] {
  const map = new Map<
    string,
    { amountByKey: Record<string, number>; countByKey: Record<string, number> }
  >();

  for (const t of transactions) {
    if (!isRealized(t)) continue;
    if (isInvestmentCash(t)) continue;
    if (t.kind !== kind) continue;
    if (!t.vendorId) continue;
    if (!inScope(t, accountId)) continue;
    for (const k of keys) {
      if (txInPeriod(t.date, period, k)) {
        const cur =
          map.get(t.vendorId) ?? { amountByKey: {}, countByKey: {} };
        cur.amountByKey[k] = (cur.amountByKey[k] ?? 0) + t.amount;
        cur.countByKey[k] = (cur.countByKey[k] ?? 0) + 1;
        map.set(t.vendorId, cur);
        break;
      }
    }
  }

  const out: VendorCompareEntry[] = [];
  map.forEach((v, vendorId) => {
    const ven = vendors.find((x) => x.id === vendorId);
    if (!ven) return;
    const amountByKey: Record<string, number> = {};
    const countByKey: Record<string, number> = {};
    let sum = 0;
    for (const k of keys) {
      amountByKey[k] = v.amountByKey[k] ?? 0;
      countByKey[k] = v.countByKey[k] ?? 0;
      sum += amountByKey[k];
    }
    out.push({
      vendorId,
      name: ven.name,
      color: ven.color ?? "#94a3b8",
      amountByKey,
      countByKey,
      sumAcrossKeys: sum,
    });
  });
  return out.sort((a, b) => b.sumAcrossKeys - a.sumAcrossKeys);
}
