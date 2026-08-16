import type { BudgetPeriod, Transaction } from "../types";
import { monthName, monthKey } from "../utils";
import { inScope, prettyPeriodLabel, txInPeriod } from "./periods";
import { isRealized, isInvestmentCash, todayISO } from "./pending";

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
    (t) =>
      isRealized(t) &&
      !isInvestmentCash(t) &&
      monthKey(t.date) === key &&
      inScope(t, accountId)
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
    label: `${monthName(Number(m) - 1)} ${y}`,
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
    (t) =>
      isRealized(t) &&
      !isInvestmentCash(t) &&
      txInPeriod(t.date, period, key) &&
      inScope(t, accountId)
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

/** Il saldo di un conto: **i soldi che ci sono ADESSO**.
 *
 *  🔴 **Conta la DATA, non il flag «pianificato».** Prima si escludevano i soli
 *  movimenti pianificati con data futura, e un movimento datato domani ma
 *  inserito senza spuntare «pianificato» finiva dritto nel saldo di oggi: il
 *  numero sulla card diceva soldi che non erano ancora usciti (o entrati).
 *  Succede di continuo — la spunta «pianificato» si dimentica, la data si
 *  digita in avanti apposta per non scordarsi una spesa — e il saldo è il
 *  numero che si guarda per sapere se si può spendere.
 *
 *  ⚠️ `t.date <= today` **sostituisce** `isRealized` e non gli si aggiunge:
 *  copre già tutti e quattro i casi. Un pianificato con data passata è
 *  «successo» e conta; uno con data futura no; e ora lo stesso vale per i non
 *  pianificati. Tenere anche `isRealized` non cambierebbe un risultato e
 *  lascerebbe credere che le due regole facciano cose diverse. */
export function getAccountBalance(
  transactions: Transaction[],
  initialBalances: Map<string, number>,
  accountId?: string | null,
  today: string = todayISO()
): number {
  const txs = transactions.filter(
    (t) => t.date <= today && inScope(t, accountId)
  );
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
