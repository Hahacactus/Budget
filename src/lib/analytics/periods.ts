import type { BudgetPeriod } from "../types";
import { monthName, monthKey, parseIsoDate } from "../utils";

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
  // parseIsoDate: mezzanotte LOCALE (new Date("yyyy-mm-dd") è UTC → nei fusi
  // UTC− i getter locali tornerebbero il periodo precedente).
  const d = typeof date === "string" ? parseIsoDate(date) : date;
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
  const d = parseIsoDate(txDate);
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
    return `${monthName(Number(m) - 1)} ${y}`;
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

export function inScope(t: { accountId?: string | null }, accountId?: string | null) {
  return !accountId || t.accountId === accountId;
}
