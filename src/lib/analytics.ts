import type {
  BudgetEntry,
  BudgetPeriod,
  Category,
  Transaction,
  Vendor,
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

/** Dato (period, key), restituisce le chiavi del PARENT periodo (più ampio):
 *  - monthly "2026-04" → quarterly "2026-Q2" + yearly "2026"
 *  - quarterly "2026-Q2" → yearly "2026"
 *  - yearly → nessuno
 *  Usato per il cascading: se non c'è budget al livello richiesto, lo
 *  deriviamo dal parent dividendolo per il fattore. */
export function getParentPeriodKeys(
  period: BudgetPeriod,
  key: string
): Array<{ period: BudgetPeriod; key: string; divisor: number }> {
  if (period === "monthly") {
    const [y, m] = key.split("-").map(Number);
    const q = Math.ceil(m / 3);
    return [
      // Preferiamo trimestrale (più specifico) su annuale
      { period: "quarterly", key: `${y}-Q${q}`, divisor: 3 },
      { period: "yearly", key: String(y), divisor: 12 },
    ];
  }
  if (period === "quarterly") {
    const [y] = key.split("-Q");
    return [{ period: "yearly", key: String(y), divisor: 4 }];
  }
  return [];
}

function inScope(t: { accountId?: string | null }, accountId?: string | null) {
  return !accountId || t.accountId === accountId;
}

// -----------------------------------------------------------------------------
// Sommari mensili / annuali
// -----------------------------------------------------------------------------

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

/** Sommario generico per un qualunque (period, key). Generalizza
 *  `getMonthSummary` e `getYearSummary` per usarli anche con trimestri. */
export interface PeriodSummary {
  period: BudgetPeriod;
  periodKey: string;
  label: string;
  income: number;
  expense: number;
  balance: number;
}

export function getPeriodSummary(
  transactions: Transaction[],
  period: BudgetPeriod,
  key: string,
  accountId?: string | null
): PeriodSummary {
  const txs = transactions.filter(
    (t) => txInPeriod(t.date, period, key) && inScope(t, accountId)
  );
  const income = txs
    .filter((t) => t.kind === "income")
    .reduce((s, t) => s + t.amount, 0);
  const expense = txs
    .filter((t) => t.kind === "expense")
    .reduce((s, t) => s + t.amount, 0);
  return {
    period,
    periodKey: key,
    label: prettyPeriodLabel(period, key),
    income,
    expense,
    balance: income - expense,
  };
}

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

// -----------------------------------------------------------------------------
// Top fornitori
// -----------------------------------------------------------------------------

export interface VendorBreakdown {
  vendorId: string;
  name: string;
  color: string;
  amount: number;
  /** Numero di movimenti. Per dare il senso "spende molte volte ma poco". */
  count: number;
  share: number;
}

export function getVendorBreakdownByPeriod(
  transactions: Transaction[],
  vendors: Vendor[],
  period: BudgetPeriod,
  periodKey: string,
  kind: "income" | "expense" = "expense",
  accountId?: string | null
): VendorBreakdown[] {
  const filtered = transactions.filter(
    (t) =>
      t.kind === kind &&
      txInPeriod(t.date, period, periodKey) &&
      inScope(t, accountId)
  );
  const total = filtered.reduce((s, t) => s + t.amount, 0) || 1;
  const sumByVendor = new Map<string, { amount: number; count: number }>();
  for (const t of filtered) {
    if (!t.vendorId) continue;
    const cur = sumByVendor.get(t.vendorId) ?? { amount: 0, count: 0 };
    cur.amount += t.amount;
    cur.count += 1;
    sumByVendor.set(t.vendorId, cur);
  }
  const result: VendorBreakdown[] = [];
  sumByVendor.forEach((v, vendorId) => {
    const ven = vendors.find((x) => x.id === vendorId);
    if (!ven) return;
    result.push({
      vendorId,
      name: ven.name,
      color: ven.color ?? "#94a3b8",
      amount: v.amount,
      count: v.count,
      share: v.amount / total,
    });
  });
  return result.sort((a, b) => b.amount - a.amount);
}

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

// -----------------------------------------------------------------------------
// Saldi
// -----------------------------------------------------------------------------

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
