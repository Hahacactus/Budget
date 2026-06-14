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
import { getPeriodKey, prettyPeriodLabel } from "@/lib/analytics";
import type { BudgetPeriod } from "@/lib/types";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { pickColor } from "@/components/charts/colors";
import { useBudgetUIState } from "@/lib/ui-state-context";
import {
  ACCOUNT_OVERALL,
  buildMonthOptions,
  buildQuarterOptions,
  buildYearOptions,
  previousPeriodKey,
  PERIOD_LABEL,
  PERIOD_COPY_LABEL,
  PERIOD_DERIVE_LABEL,
  computeTint,
} from "./budget-helpers";
import { useBudgetData } from "./use-budget-data";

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

  const {
    expenseCategories,
    spentByCategory,
    budgetsByCategory,
    editDirectBudgets,
    parents,
    childrenByParent,
    parentAggregates,
    totalBudget,
    totalSpent,
  } = useBudgetData(period, selected, selectedAccountId, editAccountId);

  // Espansione padri nella tabella categoria
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const toggleExpanded = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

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
