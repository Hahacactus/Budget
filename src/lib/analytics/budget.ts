import type {
  BudgetEntry,
  BudgetPeriod,
  Category,
  Transaction,
} from "../types";
import { getParentPeriodKeys, inScope, txInPeriod } from "./periods";

// -----------------------------------------------------------------------------
// Budget vs Reale (con cascading: yearly → quarterly → monthly)
// -----------------------------------------------------------------------------

export interface BudgetVsActual {
  categoryId: string;
  name: string;
  color: string;
  budget: number;
  actual: number;
  delta: number; // negative = sotto budget (good), positive = sforamento
  ratio: number; // actual/budget
  /** Indica se il budget è stato ricavato dal periodo padre (yearly/quarterly).
   *  Utile per mostrare "deriva da budget annuale" nella UI. */
  derivedFrom?: BudgetPeriod;
}

/** Per il "complessivo" sommiamo i budget di TUTTI i conti per la stessa
 *  categoria/periodo (sennò mostreremmo solo il budget di un conto, fuorviante).
 *  I budget con accountId=null (cross-conto) sono sempre inclusi. */
function inBudgetScope(b: BudgetEntry, accountId?: string | null): boolean {
  // Se filtriamo per un conto specifico, includiamo i suoi budget + quelli
  // complessivi (account_id = null) che valgono per tutti.
  if (accountId) {
    return b.accountId === accountId || b.accountId === null;
  }
  // Modalità "Complessivo": includiamo TUTTO (per categoria sommiamo)
  return true;
}

export function getBudgetVsActual(
  transactions: Transaction[],
  categories: Category[],
  budgets: BudgetEntry[],
  periodKeyFilter: string,
  accountId?: string | null,
  period: BudgetPeriod = "monthly"
): BudgetVsActual[] {
  // Step 1: budget DIRETTI (stesso periodo + key + account scope) per categoria
  const directByCategory = new Map<string, number>();
  for (const b of budgets) {
    if (
      b.monthKey === periodKeyFilter &&
      (b.period ?? "monthly") === period &&
      inBudgetScope(b, accountId)
    ) {
      directByCategory.set(
        b.categoryId,
        (directByCategory.get(b.categoryId) ?? 0) + b.amount
      );
    }
  }

  // Step 2: per le categorie SENZA budget diretto, cerchiamo nei periodi padre
  // (cascading: monthly ← quarterly ← yearly)
  const parentKeys = getParentPeriodKeys(period, periodKeyFilter);

  // Set di tutte le categorie che hanno almeno un budget effettivo (diretto o derivato)
  const budgetByCategory = new Map<
    string,
    { amount: number; derivedFrom?: BudgetPeriod }
  >();
  // Direct first
  directByCategory.forEach((amount, categoryId) => {
    budgetByCategory.set(categoryId, { amount });
  });

  // Per ogni periodo padre, riempiamo solo le categorie ancora vuote
  for (const parent of parentKeys) {
    for (const b of budgets) {
      if (
        b.monthKey === parent.key &&
        (b.period ?? "monthly") === parent.period &&
        inBudgetScope(b, accountId) &&
        !budgetByCategory.has(b.categoryId)
      ) {
        budgetByCategory.set(b.categoryId, {
          amount: b.amount / parent.divisor,
          derivedFrom: parent.period,
        });
      }
    }
  }

  // Step 3: actual per categoria nello stesso periodo+key
  const result: BudgetVsActual[] = [];
  budgetByCategory.forEach((info, categoryId) => {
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
      budget: info.amount,
      actual,
      delta: actual - info.amount,
      ratio: info.amount > 0 ? actual / info.amount : 0,
      derivedFrom: info.derivedFrom,
    });
  });
  return result.sort((a, b) => b.ratio - a.ratio);
}

/** Versione "diretta": ritorna SOLO i budget esplicitamente impostati al
 *  livello (period, key, account). Usato dall'editor per distinguere "valore
 *  che ho scritto" da "valore derivato dal padre". */
export function getDirectBudgets(
  budgets: BudgetEntry[],
  periodKey: string,
  period: BudgetPeriod,
  accountId: string | null
): Map<string, number> {
  const map = new Map<string, number>();
  for (const b of budgets) {
    if (
      b.monthKey === periodKey &&
      (b.period ?? "monthly") === period &&
      b.accountId === accountId // EXACT match: null=complessivo, stringa=conto specifico
    ) {
      map.set(b.categoryId, (map.get(b.categoryId) ?? 0) + b.amount);
    }
  }
  return map;
}

/** Restituisce il budget DERIVATO dal periodo padre per una data categoria,
 *  oppure null se non c'è. Usato nell'editor per dire "per questo mese
 *  derivi €X dal budget annuale". `accountId` segue le stesse regole di
 *  scope di `inBudgetScope`. */
export function getDerivedBudget(
  budgets: BudgetEntry[],
  periodKey: string,
  period: BudgetPeriod,
  categoryId: string,
  accountId: string | null
): { amount: number; derivedFrom: BudgetPeriod; sourceAmount: number } | null {
  const parents = getParentPeriodKeys(period, periodKey);
  for (const p of parents) {
    const matching = budgets.filter(
      (b) =>
        b.categoryId === categoryId &&
        b.monthKey === p.key &&
        (b.period ?? "monthly") === p.period &&
        inBudgetScope(b, accountId)
    );
    if (matching.length > 0) {
      const sourceAmount = matching.reduce((s, b) => s + b.amount, 0);
      return {
        amount: sourceAmount / p.divisor,
        derivedFrom: p.period,
        sourceAmount,
      };
    }
  }
  return null;
}
