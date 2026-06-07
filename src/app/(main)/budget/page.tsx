"use client";

import * as React from "react";
import {
  Copy,
  Wallet,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { AccountSwitcher } from "@/components/layout/account-switcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useToast } from "@/components/ui/toaster";
import { formatMoney } from "@/lib/utils";
import {
  getDerivedBudget,
  getDirectBudgets,
  getPeriodKey,
  prettyPeriodLabel,
  txInPeriod,
} from "@/lib/analytics";
import type { BudgetPeriod, Category } from "@/lib/types";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { pickColor } from "@/components/charts/colors";
import { useBudgetUIState } from "@/lib/ui-state-context";

// id sentinella per "Complessivo (tutti i conti)" nel selettore.
const ACCOUNT_OVERALL = "__overall__";

function buildMonthOptions(today: Date): string[] {
  const out: string[] = [];
  for (let i = -24; i <= 6; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    out.push(getPeriodKey(d, "monthly"));
  }
  return out;
}

function buildQuarterOptions(today: Date): string[] {
  const set = new Set<string>();
  for (let i = -24; i <= 12; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    set.add(getPeriodKey(d, "quarterly"));
  }
  return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
}

function buildYearOptions(today: Date): string[] {
  const cur = today.getFullYear();
  const out: string[] = [];
  for (let i = cur + 1; i >= cur - 5; i--) out.push(String(i));
  return out;
}

function previousPeriodKey(key: string, period: BudgetPeriod): string {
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

const PERIOD_LABEL: Record<BudgetPeriod, string> = {
  monthly: "Mensile",
  quarterly: "Trimestrale",
  yearly: "Annuale",
};

const PERIOD_COPY_LABEL: Record<BudgetPeriod, string> = {
  monthly: "Copia mese precedente",
  quarterly: "Copia trimestre precedente",
  yearly: "Copia anno precedente",
};

const PERIOD_DERIVE_LABEL: Record<BudgetPeriod, string> = {
  monthly: "mensile",
  quarterly: "trimestrale",
  yearly: "annuale",
};

export default function BudgetPage() {
  const store = useStore();
  const { selectedAccountId, selectedLabel } = useAccount();
  const toast = useToast();
  const today = React.useMemo(() => new Date(), []);

  // Periodo + chiave persistiti via UIStateContext (memoria di sessione).
  const [budgetUI, setBudgetUI] = useBudgetUIState();
  const period = budgetUI.period;
  const selected = budgetUI.selected;
  const setSelected = React.useCallback(
    (v: string) => setBudgetUI((s) => ({ ...s, selected: v })),
    [setBudgetUI]
  );

  const periodOptions = React.useMemo(() => {
    if (period === "monthly") return buildMonthOptions(today);
    if (period === "quarterly") return buildQuarterOptions(today);
    return buildYearOptions(today);
  }, [period, today]);

  const handlePeriodChange = (next: BudgetPeriod) => {
    setBudgetUI((s) => ({
      ...s,
      period: next,
      selected: getPeriodKey(today, next),
    }));
  };

  const [editAccountId, setEditAccountId] = React.useState<string | null>(
    selectedAccountId
  );

  React.useEffect(() => {
    setEditAccountId(selectedAccountId);
  }, [selectedAccountId]);

  const editAccount = editAccountId
    ? store.accounts.find((a) => a.id === editAccountId)
    : null;

  const expenseCategories = React.useMemo(
    () => store.categories.filter((c) => c.kind === "expense"),
    [store.categories]
  );

  // Espansione padri nella tabella categoria
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const toggleExpanded = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // ---- Calcoli ----------------------------------------------------------

  // Spesa per categoria nel periodo (solo movimenti DIRETTI sulla categoria,
  // non aggregati con figli — gli aggreghiamo dopo per il padre).
  const spentByCategory = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const t of store.transactions) {
      if (t.kind !== "expense") continue;
      if (!t.categoryId) continue;
      if (!txInPeriod(t.date, period, selected)) continue;
      if (selectedAccountId && t.accountId !== selectedAccountId) continue;
      map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
    }
    return map;
  }, [store.transactions, period, selected, selectedAccountId]);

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
    for (const c of expenseCategories) {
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
  }, [
    store.budgets,
    selected,
    period,
    selectedAccountId,
    expenseCategories,
  ]);

  // Budget DIRETTI dell'account in editing (per il valore dell'input). Niente
  // derivazione qui: l'utente deve vedere ESATTAMENTE quanto ha scritto, sennò
  // modificare un campo già pre-compilato dal derived farebbe casino.
  const editDirectBudgets = React.useMemo(
    () => getDirectBudgets(store.budgets, selected, period, editAccountId),
    [store.budgets, selected, period, editAccountId]
  );

  // Costruisco la struttura padri→figli per il rendering.
  const parents = React.useMemo(
    () => expenseCategories.filter((c) => !c.parentId),
    [expenseCategories]
  );
  const childrenByParent = React.useMemo(() => {
    const map = new Map<string, Category[]>();
    for (const c of expenseCategories) {
      if (!c.parentId) continue;
      const arr = map.get(c.parentId) ?? [];
      arr.push(c);
      map.set(c.parentId, arr);
    }
    return map;
  }, [expenseCategories]);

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
    // Spent globale = somma di tutto lo speso nel periodo+scope
    let sum = 0;
    spentByCategory.forEach((v) => {
      sum += v;
    });
    return sum;
  }, [spentByCategory]);

  // ---- Mutations --------------------------------------------------------

  const handleSet = async (categoryId: string, raw: string) => {
    const amount = parseFloat(raw.replace(",", ".")) || 0;
    try {
      if (amount <= 0) {
        const existing = store.budgets.find(
          (b) =>
            b.monthKey === selected &&
            (b.period ?? "monthly") === period &&
            b.categoryId === categoryId &&
            b.accountId === editAccountId
        );
        if (existing) {
          await store.deleteBudget(existing.id);
          toast.success("Budget rimosso");
        }
        return;
      }
      await store.setBudget(
        selected,
        categoryId,
        amount,
        editAccountId,
        period
      );
      toast.success(
        "Budget salvato",
        `${formatMoney(amount)} ${PERIOD_DERIVE_LABEL[period]} per "${
          editAccount?.name ?? "Complessivo"
        }"`
      );
    } catch (err) {
      console.error("Salvataggio budget fallito:", err);
      const msg = (err as Error)?.message ?? String(err);
      if (isSchemaMissingError(err)) {
        toast.error(
          "Schema Supabase da aggiornare",
          "Probabilmente manca la colonna period o vendors. Click sul bottone: copio lo SQL fix e apro la SQL Editor.",
          {
            label: "Copia SQL e apri Supabase",
            onClick: async () => {
              const { copied } = await applySchemaFix();
              toast.info(
                copied ? "SQL copiato negli appunti" : "SQL Editor aperta",
                copied
                  ? "Sulla tab di Supabase: Cmd+V e Run."
                  : "Copia manualmente lo SQL se serve."
              );
            },
          }
        );
      } else {
        toast.error("Salvataggio non riuscito", msg);
      }
    }
  };

  const copyFromPrevious = async () => {
    const prevKey = previousPeriodKey(selected, period);
    const prevBudgets = store.budgets.filter(
      (b) =>
        b.monthKey === prevKey &&
        (b.period ?? "monthly") === period &&
        b.accountId === editAccountId
    );
    if (prevBudgets.length === 0) {
      toast.info(
        `Nessun budget nel ${
          period === "monthly"
            ? "mese"
            : period === "quarterly"
              ? "trimestre"
              : "anno"
        } precedente per "${editAccount?.name ?? "Complessivo"}"`
      );
      return;
    }
    try {
      for (const b of prevBudgets) {
        await store.setBudget(
          selected,
          b.categoryId,
          b.amount,
          editAccountId,
          period
        );
      }
      toast.success(`${prevBudgets.length} voci copiate dal periodo precedente`);
    } catch (err) {
      toast.error("Copia non riuscita", String((err as Error).message ?? err));
    }
  };

  const periodLabel = prettyPeriodLabel(period, selected);

  return (
    <div>
      <PageHeader
        title="Budget"
        description={`Pianificato vs reale per "${selectedLabel}" — periodo ${PERIOD_LABEL[period].toLowerCase()}.`}
        accountSwitcher={<AccountSwitcher />}
        actions={
          <>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger className="min-w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periodOptions.map((k) => (
                  <SelectItem key={k} value={k}>
                    {prettyPeriodLabel(period, k)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={copyFromPrevious}>
              <Copy className="h-4 w-4" />
              {PERIOD_COPY_LABEL[period]}
            </Button>
          </>
        }
      />

      <Tabs
        value={period}
        onValueChange={(v) => handlePeriodChange(v as BudgetPeriod)}
        className="mb-4"
      >
        <TabsList>
          <TabsTrigger value="monthly">Mensile</TabsTrigger>
          <TabsTrigger value="quarterly">Trimestrale</TabsTrigger>
          <TabsTrigger value="yearly">Annuale</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-center gap-3 p-4 text-sm">
          <Layers className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="text-muted-foreground">
            Stai scrivendo i budget su:
          </span>
          <Select
            value={editAccountId ?? ACCOUNT_OVERALL}
            onValueChange={(v) =>
              setEditAccountId(v === ACCOUNT_OVERALL ? null : v)
            }
          >
            <SelectTrigger className="min-w-[220px] w-auto">
              <SelectValue>
                {editAccountId === null ? (
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-foreground/40" />
                    Complessivo (tutti i conti)
                  </span>
                ) : editAccount ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: editAccount.color }}
                    />
                    {editAccount.name}
                  </span>
                ) : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ACCOUNT_OVERALL}>
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-foreground/40" />
                  Complessivo (tutti i conti)
                </span>
              </SelectItem>
              {store.accounts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: a.color }}
                    />
                    {a.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground ml-auto">
            {editAccountId === null
              ? "Vale come tetto cross-conto, indipendente dal conto."
              : "Vale solo per questo conto."}
          </span>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-3 mb-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Budget totale
            </p>
            <p className="mt-2 font-numeric text-2xl font-semibold">
              {formatMoney(totalBudget)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{periodLabel}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Speso
            </p>
            <p className="mt-2 font-numeric text-2xl font-semibold text-expense">
              {formatMoney(totalSpent)}
            </p>
            <Progress
              value={
                totalBudget > 0
                  ? Math.min(100, (totalSpent / totalBudget) * 100)
                  : 0
              }
              tint={
                totalBudget > 0 && totalSpent > totalBudget
                  ? "hsl(var(--expense))"
                  : "hsl(var(--income))"
              }
              className="mt-3"
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Disponibile
            </p>
            <p
              className={`mt-2 font-numeric text-2xl font-semibold ${totalBudget - totalSpent >= 0 ? "text-income" : "text-expense"}`}
            >
              {formatMoney(totalBudget - totalSpent)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {totalBudget > 0
                ? `${Math.max(0, Math.round((1 - totalSpent / totalBudget) * 100))}% rimanente`
                : "Nessun budget impostato"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="h-4 w-4" />
            Budget per categoria — {periodLabel}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {expenseCategories.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="Crea prima le categorie"
              description="Per impostare un budget servono categorie di uscita. Vai alla sezione Categorie."
            />
          ) : (
            <div className="space-y-3">
              {parents.map((parent) => {
                const agg = parentAggregates.get(parent.id);
                if (!agg) return null;
                const kids = childrenByParent.get(parent.id) ?? [];
                const isOpen = expanded.has(parent.id);
                const directEdit = editDirectBudgets.get(parent.id) ?? 0;
                const childrenDirectSum = kids.reduce(
                  (s, k) => s + (budgetsByCategory.get(k.id)?.amount ?? 0),
                  0
                );
                const totalEffective = agg.totalBudget;
                const pct =
                  totalEffective > 0
                    ? (agg.totalSpent / totalEffective) * 100
                    : 0;
                const tint = computeTint(
                  totalEffective,
                  agg.totalSpent,
                  pickColor(parent.id, parent.color ?? undefined)
                );
                // Padre senza figli: render flat (niente toggle).
                const hasChildren = kids.length > 0;
                return (
                  <div
                    key={parent.id}
                    className="rounded-2xl border border-border/60 bg-card shadow-soft overflow-hidden"
                  >
                    {/* RIGA PADRE */}
                    <div className="grid grid-cols-12 gap-3 items-center p-3.5">
                      <div className="col-span-12 md:col-span-5 flex items-center gap-2 min-w-0">
                        {hasChildren ? (
                          <button
                            type="button"
                            onClick={() => toggleExpanded(parent.id)}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary shrink-0 -ml-1"
                            aria-expanded={isOpen}
                            aria-label={isOpen ? "Comprimi" : "Espandi"}
                          >
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>
                        ) : (
                          <span className="w-6 shrink-0" />
                        )}
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{
                            background: pickColor(
                              parent.id,
                              parent.color ?? undefined
                            ),
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="truncate text-sm font-semibold">
                              {parent.name}
                            </p>
                            {hasChildren ? (
                              <Badge variant="outline" className="text-[10px]">
                                {kids.length} sotto-cat.
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Speso{" "}
                            <span className="font-numeric font-medium text-foreground">
                              {formatMoney(agg.totalSpent)}
                            </span>
                            {totalEffective > 0
                              ? ` di ${formatMoney(totalEffective)}`
                              : ""}
                          </p>
                          {(agg.derivedDirect || agg.derivedAnyChild) ? (
                            <p className="text-[11px] text-primary flex items-center gap-1 mt-0.5">
                              <Sparkles className="h-3 w-3" />
                              Alcuni valori derivano da budget periodo più ampio
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="col-span-12 md:col-span-4">
                        {/* Barra capped al 100% per non rompersi visualmente,
                            il numero in % a destra invece va all'infinito. */}
                        <Progress value={Math.min(100, pct)} tint={tint} />
                      </div>
                      <div className="col-span-8 md:col-span-2">
                        <Input
                          key={`${period}-${selected}-${editAccountId ?? "overall"}-${parent.id}-${directEdit}`}
                          type="number"
                          inputMode="decimal"
                          step="10"
                          min="0"
                          defaultValue={directEdit || ""}
                          onBlur={(e) => handleSet(parent.id, e.target.value)}
                          placeholder={
                            agg.derivedDirect && agg.directBudget > 0
                              ? formatMoney(agg.directBudget)
                              : "0,00"
                          }
                          className="font-numeric text-right"
                          title={
                            hasChildren
                              ? "Budget diretto sul padre (extra rispetto alle sotto-categorie)"
                              : "Budget per questa categoria"
                          }
                        />
                      </div>
                      <div className="col-span-4 md:col-span-1 flex items-center justify-end">
                        {totalEffective > 0 ? (
                          <Badge
                            variant={
                              agg.totalSpent > totalEffective
                                ? "expense"
                                : pct > 85
                                  ? "warn"
                                  : "income"
                            }
                          >
                            {Math.round(pct)}%
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </div>
                    </div>

                    {/* BANNER BUDGET COMPLESSIVO — visibile e leggibile quando
                        il padre ha sotto-categorie con budget proprio. Mostra
                        chiaramente:
                          Budget effettivo (=padre+figli)  €XYZ
                          Diretto sul padre  €XX  +  Sotto-categorie  €YY
                        Il colore primario lega il banner al brand e lo stacca
                        dalla riga sopra. */}
                    {hasChildren && (childrenDirectSum > 0 || agg.directBudget > 0) ? (
                      <div className="grid grid-cols-12 gap-3 items-center px-3.5 py-2.5 border-t border-border/60 bg-accent/40">
                        <div className="col-span-12 md:col-span-7 flex items-center gap-2.5 flex-wrap">
                          <Badge variant="primary" className="gap-1.5 text-[10px]">
                            <Wallet className="h-3 w-3" />
                            Budget effettivo
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            Diretto:{" "}
                            <span className="font-numeric font-semibold text-foreground">
                              {formatMoney(agg.directBudget)}
                            </span>
                          </span>
                          <span className="text-muted-foreground">+</span>
                          <span className="text-xs text-muted-foreground">
                            Sotto-cat:{" "}
                            <span className="font-numeric font-semibold text-foreground">
                              {formatMoney(childrenDirectSum)}
                            </span>
                          </span>
                        </div>
                        <div className="col-span-12 md:col-span-5 flex items-center justify-end gap-2">
                          <span className="text-xs text-muted-foreground">
                            Totale:
                          </span>
                          <span className="font-numeric text-base font-bold text-primary">
                            {formatMoney(totalEffective)}
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {/* RIGHE FIGLIE — visibili solo se padre espanso */}
                    {hasChildren && isOpen ? (
                      <div className="border-t border-border/60 bg-secondary/30 divide-y divide-border/40">
                        {kids.map((child) => {
                          const cBudgetInfo = budgetsByCategory.get(child.id);
                          const cBudget = cBudgetInfo?.amount ?? 0;
                          const cDirectEdit =
                            editDirectBudgets.get(child.id) ?? 0;
                          const cSpent = spentByCategory.get(child.id) ?? 0;
                          const cPct =
                            cBudget > 0 ? (cSpent / cBudget) * 100 : 0;
                          const cTint = computeTint(
                            cBudget,
                            cSpent,
                            pickColor(child.id, child.color ?? undefined)
                          );
                          return (
                            <div
                              key={child.id}
                              className="grid grid-cols-12 gap-3 items-center px-3.5 py-2.5 pl-12"
                            >
                              <div className="col-span-12 md:col-span-5 flex items-center gap-2 min-w-0">
                                <span className="text-muted-foreground text-xs">
                                  ↳
                                </span>
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{
                                    background: pickColor(
                                      child.id,
                                      child.color ?? undefined
                                    ),
                                  }}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm">
                                    {child.name}
                                  </p>
                                  <p className="text-[11px] text-muted-foreground">
                                    Speso {formatMoney(cSpent)}
                                    {cBudget > 0
                                      ? ` di ${formatMoney(cBudget)}`
                                      : ""}
                                  </p>
                                  {cBudgetInfo?.derived ? (
                                    <p className="text-[10px] text-primary flex items-center gap-1">
                                      <Sparkles className="h-2.5 w-2.5" />
                                      Deriva da budget periodo più ampio
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                              <div className="col-span-12 md:col-span-4">
                                <Progress
                                  value={Math.min(100, cPct)}
                                  tint={cTint}
                                />
                              </div>
                              <div className="col-span-8 md:col-span-2">
                                <Input
                                  key={`${period}-${selected}-${editAccountId ?? "overall"}-${child.id}-${cDirectEdit}`}
                                  type="number"
                                  inputMode="decimal"
                                  step="10"
                                  min="0"
                                  defaultValue={cDirectEdit || ""}
                                  onBlur={(e) =>
                                    handleSet(child.id, e.target.value)
                                  }
                                  placeholder={
                                    cBudgetInfo?.derived && cBudget > 0
                                      ? formatMoney(cBudget)
                                      : "0,00"
                                  }
                                  className="font-numeric text-right"
                                />
                              </div>
                              <div className="col-span-4 md:col-span-1 flex items-center justify-end">
                                {cBudget > 0 ? (
                                  <Badge
                                    variant={
                                      cSpent > cBudget
                                        ? "expense"
                                        : cPct > 85
                                          ? "warn"
                                          : "income"
                                    }
                                  >
                                    {Math.round(cPct)}%
                                  </Badge>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    —
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Helper di colorazione tint comune a padre e figli — niente cap, ma usato
// per scegliere il colore della Progress: rosso oltre 100%, giallo > 85%.
function computeTint(
  budget: number,
  spent: number,
  catColor?: string | null
): string {
  if (budget === 0) return "hsl(var(--muted-foreground))";
  if (spent > budget) return "hsl(var(--expense))";
  const pct = (spent / budget) * 100;
  if (pct > 85) return "hsl(var(--warn))";
  return catColor ?? "hsl(var(--income))";
}
