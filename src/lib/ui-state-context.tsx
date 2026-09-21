"use client";

import * as React from "react";
import { monthKey } from "./utils";
import type { BudgetPeriod, TransactionKind } from "./types";

// =============================================================================
// UIStateContext — "memoria di sessione" cross-pagina
// =============================================================================
// Le selezioni dei filtri/mese/anno/tab nelle pagine principali (dashboard,
// transactions, reports, budget) sono memorizzate qui in un Context montato
// nel layout di (main). Quando l'utente naviga tra pagine, il Provider non
// viene smontato, quindi lo stato persiste finché la tab è aperta.
//
// Reset: si perde solo a chiusura della tab/refresh hard. Niente localStorage
// (l'utente ha esplicitamente scelto "in-memory durante la sessione" per
// evitare di tornarsi a giugno 2026 in dicembre 2027 senza capire perché).
// =============================================================================

type KindFilter = "all" | TransactionKind;
type StatusFilter = "all" | "checked" | "pending";
type ReportsTab = "month" | "year" | "compare" | "budget" | "balance";
type ReportsCompareMetric = "income" | "expense" | "balance";

export interface DashboardState {
  monthKey: string;
  year: number;
}

export interface TransactionsState {
  search: string;
  kindFilter: KindFilter;
  categoryParentFilter: string;
  categoryChildFilter: string;
  vendorFilter: string;
  yearFilter: string;
  monthFilter: string;
  statusFilter: StatusFilter;
  /** "all" = mostra anche i pianificati futuri (default); "hide" = nascondili. */
  plannedFilter: "all" | "hide";
}

export interface ReportsState {
  tab: ReportsTab;
  month: string;
  year: number;
  cmpMonthA: string;
  cmpMonthB: string;
  cmpQuarterA: string;
  cmpQuarterB: string;
  cmpYearA: number;
  cmpYearB: number;
  cmpYearC: number | null;
  cmpYearMetric: ReportsCompareMetric;
  budgetPeriod: BudgetPeriod;
  budgetKey: string;
  /** Tipo mostrato nella scheda "Budget vs Reale" (uscite o entrate). */
  budgetKind: TransactionKind;
  /** Tipo mostrato nelle card "Top fornitori" (uscite o entrate). */
  topVendorsKind: TransactionKind;
  /** Quanti mesi mostra lo storico del saldo. `0` = tutto. */
  balanceMonths: number;
}

export interface BudgetPageState {
  period: BudgetPeriod;
  selected: string;
  /** Tipo in editing nell'editor budget (uscite o entrate). */
  kind: TransactionKind;
}

interface UIStateValue {
  dashboard: DashboardState;
  setDashboard: React.Dispatch<React.SetStateAction<DashboardState>>;
  transactions: TransactionsState;
  setTransactions: React.Dispatch<React.SetStateAction<TransactionsState>>;
  reports: ReportsState;
  setReports: React.Dispatch<React.SetStateAction<ReportsState>>;
  budget: BudgetPageState;
  setBudget: React.Dispatch<React.SetStateAction<BudgetPageState>>;
}

const Ctx = React.createContext<UIStateValue | null>(null);

// -----------------------------------------------------------------------------
// Defaults — calcolati alla prima mount del provider
// -----------------------------------------------------------------------------

function makeDashboardDefault(today: Date): DashboardState {
  return {
    monthKey: monthKey(today),
    year: today.getFullYear(),
  };
}

export const transactionsDefault: TransactionsState = {
  search: "",
  kindFilter: "all",
  categoryParentFilter: "all",
  categoryChildFilter: "all",
  vendorFilter: "all",
  yearFilter: "all",
  monthFilter: "all",
  statusFilter: "all",
  plannedFilter: "all",
};

function makeReportsDefault(today: Date): ReportsState {
  const q = Math.ceil((today.getMonth() + 1) / 3);
  const prev = new Date(today.getFullYear(), today.getMonth() - 3, 1);
  const pq = Math.ceil((prev.getMonth() + 1) / 3);
  const prevMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  return {
    tab: "month",
    month: monthKey(today),
    year: today.getFullYear(),
    cmpMonthA: monthKey(today),
    cmpMonthB: monthKey(prevMonth),
    cmpQuarterA: `${today.getFullYear()}-Q${q}`,
    cmpQuarterB: `${prev.getFullYear()}-Q${pq}`,
    cmpYearA: today.getFullYear(),
    cmpYearB: today.getFullYear() - 1,
    cmpYearC: null,
    cmpYearMetric: "expense",
    budgetPeriod: "monthly",
    budgetKey: monthKey(today),
    budgetKind: "expense",
    topVendorsKind: "expense",
    balanceMonths: 12,
  };
}

function makeBudgetDefault(today: Date): BudgetPageState {
  return {
    period: "monthly",
    selected: monthKey(today),
    kind: "expense",
  };
}

// -----------------------------------------------------------------------------
// Provider
// -----------------------------------------------------------------------------

export function UIStateProvider({ children }: { children: React.ReactNode }) {
  // `today` calcolato una sola volta a mount: i default sono "oggi quando hai
  // aperto la tab". Sennò ad ogni render i default cambierebbero (innocuo ma
  // confusivo nei log).
  const today = React.useMemo(() => new Date(), []);

  const [dashboard, setDashboard] = React.useState<DashboardState>(() =>
    makeDashboardDefault(today)
  );
  const [transactions, setTransactions] = React.useState<TransactionsState>(
    transactionsDefault
  );
  const [reports, setReports] = React.useState<ReportsState>(() =>
    makeReportsDefault(today)
  );
  const [budget, setBudget] = React.useState<BudgetPageState>(() =>
    makeBudgetDefault(today)
  );

  const value = React.useMemo<UIStateValue>(
    () => ({
      dashboard,
      setDashboard,
      transactions,
      setTransactions,
      reports,
      setReports,
      budget,
      setBudget,
    }),
    [dashboard, transactions, reports, budget]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// -----------------------------------------------------------------------------
// Hooks granulari — uno per sezione. API uguale a useState ([state, setState]).
// -----------------------------------------------------------------------------

function useCtx(): UIStateValue {
  const c = React.useContext(Ctx);
  if (!c)
    throw new Error(
      "useUIState* deve essere chiamato dentro <UIStateProvider> (vedi (main)/layout.tsx)"
    );
  return c;
}

export function useDashboardUIState() {
  const c = useCtx();
  return [c.dashboard, c.setDashboard] as const;
}

export function useTransactionsUIState() {
  const c = useCtx();
  return [c.transactions, c.setTransactions] as const;
}

export function useReportsUIState() {
  const c = useCtx();
  return [c.reports, c.setReports] as const;
}

export function useBudgetUIState() {
  const c = useCtx();
  return [c.budget, c.setBudget] as const;
}
