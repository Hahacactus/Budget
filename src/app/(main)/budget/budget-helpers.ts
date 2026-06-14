import { getPeriodKey } from "@/lib/analytics";
import type { BudgetPeriod, TransactionKind } from "@/lib/types";

// id sentinella per "Complessivo (tutti i conti)" nel selettore.
export const ACCOUNT_OVERALL = "__overall__";

export function buildMonthOptions(today: Date): string[] {
  const out: string[] = [];
  for (let i = -24; i <= 6; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    out.push(getPeriodKey(d, "monthly"));
  }
  return out;
}

export function buildQuarterOptions(today: Date): string[] {
  const set = new Set<string>();
  for (let i = -24; i <= 12; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    set.add(getPeriodKey(d, "quarterly"));
  }
  return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
}

export function buildYearOptions(today: Date): string[] {
  const cur = today.getFullYear();
  const out: string[] = [];
  for (let i = cur + 1; i >= cur - 5; i--) out.push(String(i));
  return out;
}

export function previousPeriodKey(key: string, period: BudgetPeriod): string {
  if (period === "monthly") {
    const [y, m] = key.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    return getPeriodKey(d, "monthly");
  }
  if (period === "quarterly") {
    const [y, q] = key.split("-Q").map(Number);
    if (q > 1) return `${y}-Q${q - 1}`;
    return `${y - 1}-Q4`;
  }
  return String(Number(key) - 1);
}

export const PERIOD_LABEL: Record<BudgetPeriod, string> = {
  monthly: "Mensile",
  quarterly: "Trimestrale",
  yearly: "Annuale",
};

export const PERIOD_COPY_LABEL: Record<BudgetPeriod, string> = {
  monthly: "Copia mese precedente",
  quarterly: "Copia trimestre precedente",
  yearly: "Copia anno precedente",
};

export const PERIOD_DERIVE_LABEL: Record<BudgetPeriod, string> = {
  monthly: "mensile",
  quarterly: "trimestrale",
  yearly: "annuale",
};

// Helper di colorazione tint comune a padre e figli — usato per il colore della
// Progress. `kind`-aware: per le USCITE sforare è negativo (rosso oltre 100%,
// giallo > 85%); per le ENTRATE è invertito (raggiungere/superare il target è
// positivo → verde; restare sotto è segnalato).
export function computeTint(
  budget: number,
  spent: number,
  catColor?: string | null,
  kind: TransactionKind = "expense"
): string {
  if (budget === 0) return "hsl(var(--muted-foreground))";
  const ratio = spent / budget;
  if (kind === "income") {
    if (ratio >= 1) return catColor ?? "hsl(var(--income))";
    if (ratio > 0.85) return "hsl(var(--warn))";
    return "hsl(var(--expense))";
  }
  if (ratio > 1) return "hsl(var(--expense))";
  if (ratio > 0.85) return "hsl(var(--warn))";
  return catColor ?? "hsl(var(--income))";
}

// Variante del Badge "% speso" coerente con computeTint. Stesse soglie, ma
// ritorna la variante semantica del Badge invece del colore della barra.
export type BudgetBadgeVariant = "expense" | "warn" | "income";
export function budgetBadgeVariant(
  ratio: number,
  kind: TransactionKind = "expense"
): BudgetBadgeVariant {
  if (kind === "income") {
    if (ratio >= 1) return "income";
    if (ratio > 0.85) return "warn";
    return "expense";
  }
  if (ratio > 1) return "expense";
  if (ratio > 0.85) return "warn";
  return "income";
}
