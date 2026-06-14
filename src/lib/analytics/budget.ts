import type {
  BudgetEntry,
  BudgetPeriod,
  Category,
  Transaction,
  TransactionKind,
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

// -----------------------------------------------------------------------------
// Budget vs Reale GERARCHICO (padre con figli annidati) — usato dalla scheda
// Report "Budget vs Reale". A differenza di getBudgetVsActual (piatto, conta
// solo i movimenti DIRETTI), qui il PADRE aggrega budget e speso dei figli, così
// un budget messo solo sul padre si confronta col TOTALE della categoria.
// `kind`-aware: stesse regole per uscite ed entrate.
// -----------------------------------------------------------------------------

export interface BudgetVsActualChild {
  categoryId: string;
  name: string;
  color: string;
  /** Budget proprio del figlio (diretto o derivato). 0 se non impostato. */
  budget: number;
  actual: number;
  /** actual/budget proprio (0 se il figlio non ha budget proprio). */
  ratio: number;
  derivedFrom?: BudgetPeriod;
  /** Il figlio ha un budget proprio (diretto o derivato)? */
  hasOwnBudget: boolean;
  /** Solo se NON ha budget proprio ma il padre sì: quota del budget effettivo
   *  del padre consumata da questo figlio (0..1). */
  pctOfParentBudget?: number;
}

export interface BudgetVsActualParent {
  categoryId: string;
  name: string;
  color: string;
  /** Budget messo direttamente sul padre. */
  directBudget: number;
  /** directBudget + Σ budget diretti dei figli (= "budget effettivo" mostrato). */
  effectiveBudget: number;
  /** Speso direttamente sul padre. */
  directActual: number;
  /** directActual + Σ speso dei figli (= speso totale mostrato). */
  totalActual: number;
  /** totalActual / effectiveBudget. */
  ratio: number;
  /** Qualche valore (padre o figli) deriva da un periodo più ampio. */
  derived: boolean;
  children: BudgetVsActualChild[];
}

export function getBudgetVsActualTree(
  transactions: Transaction[],
  categories: Category[],
  budgets: BudgetEntry[],
  periodKeyFilter: string,
  accountId: string | null,
  period: BudgetPeriod,
  kind: TransactionKind
): BudgetVsActualParent[] {
  const kinded = categories.filter((c) => c.kind === kind);
  const kindedIds = new Set(kinded.map((c) => c.id));

  // --- Budget per categoria (diretto + derivato dal periodo padre) ---
  const budgetByCategory = new Map<
    string,
    { amount: number; derivedFrom?: BudgetPeriod }
  >();
  // 1) diretti (stesso periodo+key+scope)
  for (const b of budgets) {
    if (
      b.monthKey === periodKeyFilter &&
      (b.period ?? "monthly") === period &&
      kindedIds.has(b.categoryId) &&
      inBudgetScope(b, accountId)
    ) {
      const cur = budgetByCategory.get(b.categoryId);
      budgetByCategory.set(b.categoryId, {
        amount: (cur?.amount ?? 0) + b.amount,
      });
    }
  }
  // 2) derivati dai periodi padre per le categorie ancora senza budget diretto
  const parentKeys = getParentPeriodKeys(period, periodKeyFilter);
  for (const parent of parentKeys) {
    for (const b of budgets) {
      if (
        b.monthKey === parent.key &&
        (b.period ?? "monthly") === parent.period &&
        kindedIds.has(b.categoryId) &&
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

  // --- Speso per categoria nel periodo/scope ---
  const actualByCategory = new Map<string, number>();
  for (const t of transactions) {
    if (t.kind !== kind) continue;
    if (!t.categoryId) continue;
    if (!kindedIds.has(t.categoryId)) continue;
    if (!txInPeriod(t.date, period, periodKeyFilter)) continue;
    if (!inScope(t, accountId)) continue;
    actualByCategory.set(
      t.categoryId,
      (actualByCategory.get(t.categoryId) ?? 0) + t.amount
    );
  }

  // --- Struttura padre→figli (solo categorie del kind richiesto) ---
  const childrenByParent = new Map<string, Category[]>();
  for (const c of kinded) {
    if (!c.parentId) continue;
    const arr = childrenByParent.get(c.parentId) ?? [];
    arr.push(c);
    childrenByParent.set(c.parentId, arr);
  }
  const parents = kinded.filter((c) => !c.parentId);

  const result: BudgetVsActualParent[] = [];
  for (const p of parents) {
    const directInfo = budgetByCategory.get(p.id);
    const directBudget = directInfo?.amount ?? 0;
    const directActual = actualByCategory.get(p.id) ?? 0;
    let derived = !!directInfo?.derivedFrom;

    const kids = childrenByParent.get(p.id) ?? [];
    let childrenBudget = 0;
    let childrenActual = 0;
    const childNodes: BudgetVsActualChild[] = [];

    for (const k of kids) {
      const kInfo = budgetByCategory.get(k.id);
      const kBudget = kInfo?.amount ?? 0;
      const kActual = actualByCategory.get(k.id) ?? 0;
      childrenBudget += kBudget;
      childrenActual += kActual;
      if (kInfo?.derivedFrom) derived = true;
      // Salta i figli "vuoti" (niente budget proprio e niente speso): rumore.
      if (kBudget <= 0 && kActual <= 0) continue;
      childNodes.push({
        categoryId: k.id,
        name: k.name,
        color: k.color ?? "#94a3b8",
        budget: kBudget,
        actual: kActual,
        ratio: kBudget > 0 ? kActual / kBudget : 0,
        derivedFrom: kInfo?.derivedFrom,
        hasOwnBudget: kBudget > 0,
      });
    }

    const effectiveBudget = directBudget + childrenBudget;
    // Includiamo solo categorie con un budget da qualche parte nel sottoalbero.
    if (effectiveBudget <= 0) continue;

    const totalActual = directActual + childrenActual;

    // Ora che ho effectiveBudget, calcolo la quota-del-padre per i figli senza
    // budget proprio (la "% del budget della padre spesa per quella sotto-cat").
    for (const cn of childNodes) {
      if (!cn.hasOwnBudget) cn.pctOfParentBudget = cn.actual / effectiveBudget;
    }
    // Figli ordinati per speso desc (i maggiori consumatori prima).
    childNodes.sort((a, b) => b.actual - a.actual);

    result.push({
      categoryId: p.id,
      name: p.name,
      color: p.color ?? "#94a3b8",
      directBudget,
      effectiveBudget,
      directActual,
      totalActual,
      ratio: effectiveBudget > 0 ? totalActual / effectiveBudget : 0,
      derived,
      children: childNodes,
    });
  }

  // Padri ordinati per ratio desc (come la versione piatta storica).
  return result.sort((a, b) => b.ratio - a.ratio);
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
