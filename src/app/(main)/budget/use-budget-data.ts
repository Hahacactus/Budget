"use client";

import * as React from "react";
import { useStore } from "@/lib/store";
import {
  getDerivedBudget,
  getDirectBudgets,
  txInPeriod,
} from "@/lib/analytics";
import type { BudgetPeriod, Category, TransactionKind } from "@/lib/types";

export function useBudgetData(
  period: BudgetPeriod,
  selected: string,
  selectedAccountId: string | null,
  editAccountId: string | null,
  kind: TransactionKind
) {
  const store = useStore();

  // Categorie del tipo in editing (uscite o entrate).
  const categories = React.useMemo(
    () => store.categories.filter((c) => c.kind === kind),
    [store.categories, kind]
  );

  // ---- Calcoli ----------------------------------------------------------

  // Speso/incassato per categoria nel periodo (solo movimenti DIRETTI sulla
  // categoria, non aggregati con figli — gli aggreghiamo dopo per il padre).
  const spentByCategory = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const t of store.transactions) {
      if (t.kind !== kind) continue;
      if (!t.categoryId) continue;
      if (!txInPeriod(t.date, period, selected)) continue;
      if (selectedAccountId && t.accountId !== selectedAccountId) continue;
      map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
    }
    return map;
  }, [store.transactions, period, selected, selectedAccountId, kind]);

  // Budget per categoria visualizzati (nel SCOPE della pagina = selectedAccountId).
  // Include sia i diretti sia i derivati dal periodo padre (yearly→quarterly,
  // yearly→monthly, ecc.). Questa mappa viene usata per il "Budget totale"
  // (somma per padri = sum_self + sum_children).
  const budgetsByCategory = React.useMemo(() => {
    const map = new Map<string, { amount: number; derived: boolean }>();
    // 1) Diretti nel periodo+key + scope (scope = conto specifico OR null/complessivo)
    for (const b of store.budgets) {
      if (b.monthKey !== selected) continue;
      if ((b.period ?? "monthly") !== period) continue;
      if (
        selectedAccountId &&
        b.accountId !== selectedAccountId &&
        b.accountId !== null
      ) {
        continue;
      }
      const cur = map.get(b.categoryId);
      map.set(b.categoryId, {
        amount: (cur?.amount ?? 0) + b.amount,
        derived: false,
      });
    }
    // 2) Derivati dal periodo padre per le categorie senza diretto
    for (const c of categories) {
      if (map.has(c.id)) continue;
      const der = getDerivedBudget(
        store.budgets,
        selected,
        period,
        c.id,
        selectedAccountId
      );
      if (der) map.set(c.id, { amount: der.amount, derived: true });
    }
    return map;
  }, [store.budgets, selected, period, selectedAccountId, categories]);

  // Budget DIRETTI dell'account in editing (per il valore dell'input). Niente
  // derivazione qui: l'utente deve vedere ESATTAMENTE quanto ha scritto, sennò
  // modificare un campo già pre-compilato dal derived farebbe casino.
  const editDirectBudgets = React.useMemo(
    () => getDirectBudgets(store.budgets, selected, period, editAccountId),
    [store.budgets, selected, period, editAccountId]
  );

  // Costruisco la struttura padri→figli per il rendering.
  const parents = React.useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories]
  );
  const childrenByParent = React.useMemo(() => {
    const map = new Map<string, Category[]>();
    for (const c of categories) {
      if (!c.parentId) continue;
      const arr = map.get(c.parentId) ?? [];
      arr.push(c);
      map.set(c.parentId, arr);
    }
    return map;
  }, [categories]);

  // Calcoli aggregati sul PADRE.
  // - parent.directBudget = budget messo DIRETTAMENTE sul padre (uncategorized
  //   under-the-parent allowance)
  // - parent.totalBudget   = parent.directBudget + sum(children.directBudget)
  // - parent.totalSpent    = parent.directSpent + sum(children.directSpent)
  // Questa è la semantica "il budget del padre sale se aumenti quello di un
  // figlio". Le percentuali del padre usano il TOTALE.
  const parentAggregates = React.useMemo(() => {
    const map = new Map<
      string,
      {
        directBudget: number;
        totalBudget: number;
        directSpent: number;
        totalSpent: number;
        derivedDirect: boolean;
        derivedAnyChild: boolean;
      }
    >();
    for (const p of parents) {
      const directBudgetInfo = budgetsByCategory.get(p.id);
      const directBudget = directBudgetInfo?.amount ?? 0;
      const derivedDirect = !!directBudgetInfo?.derived;
      const directSpent = spentByCategory.get(p.id) ?? 0;
      const kids = childrenByParent.get(p.id) ?? [];
      let childrenBudget = 0;
      let childrenSpent = 0;
      let derivedAnyChild = false;
      for (const k of kids) {
        const kBudget = budgetsByCategory.get(k.id);
        childrenBudget += kBudget?.amount ?? 0;
        if (kBudget?.derived) derivedAnyChild = true;
        childrenSpent += spentByCategory.get(k.id) ?? 0;
      }
      map.set(p.id, {
        directBudget,
        totalBudget: directBudget + childrenBudget,
        directSpent,
        totalSpent: directSpent + childrenSpent,
        derivedDirect,
        derivedAnyChild,
      });
    }
    return map;
  }, [parents, childrenByParent, budgetsByCategory, spentByCategory]);

  // Totale globale: somma dei TOTALI dei padri (ognuno = direct + figli)
  const totalBudget = React.useMemo(() => {
    let sum = 0;
    parentAggregates.forEach((v) => {
      sum += v.totalBudget;
    });
    return sum;
  }, [parentAggregates]);

  const totalSpent = React.useMemo(() => {
    // Speso/incassato globale = somma di tutto nel periodo+scope
    let sum = 0;
    spentByCategory.forEach((v) => {
      sum += v;
    });
    return sum;
  }, [spentByCategory]);

  return {
    categories,
    spentByCategory,
    budgetsByCategory,
    editDirectBudgets,
    parents,
    childrenByParent,
    parentAggregates,
    totalBudget,
    totalSpent,
  };
}
