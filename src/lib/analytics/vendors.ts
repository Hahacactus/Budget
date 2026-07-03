import type { BudgetPeriod, Transaction, Vendor } from "../types";
import { inScope, txInPeriod } from "./periods";
import { isRealized, isInvestmentCash } from "./pending";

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
      isRealized(t) &&
      !isInvestmentCash(t) &&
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
