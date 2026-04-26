"use client";

import * as React from "react";
import { Copy, Wallet, Layers, Sparkles } from "lucide-react";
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
import type { BudgetPeriod } from "@/lib/types";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";

// id sentinella per "Complessivo (tutti i conti)" nel selettore.
// Non possiamo usare value="" o value=null direttamente con Radix Select.
const ACCOUNT_OVERALL = "__overall__";

// Helpers per generare le opzioni del selettore in base al periodo. ----------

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
  const { selectedAccountId, selectedAccount, selectedLabel } = useAccount();
  const toast = useToast();
  const today = React.useMemo(() => new Date(), []);

  const [period, setPeriod] = React.useState<BudgetPeriod>("monthly");

  const [selected, setSelected] = React.useState<string>(
    getPeriodKey(today, "monthly")
  );

  const periodOptions = React.useMemo(() => {
    if (period === "monthly") return buildMonthOptions(today);
    if (period === "quarterly") return buildQuarterOptions(today);
    return buildYearOptions(today);
  }, [period, today]);

  const handlePeriodChange = (next: BudgetPeriod) => {
    setPeriod(next);
    setSelected(getPeriodKey(today, next));
  };

  // Conto su cui editiamo. Può essere:
  //  - id di un conto specifico
  //  - null = "Complessivo" (account_id = null nei budget = vale per tutti)
  // Default = conto attivo se siamo su uno specifico, altrimenti "Complessivo".
  const [editAccountId, setEditAccountId] = React.useState<string | null>(
    selectedAccountId
  );

  React.useEffect(() => {
    setEditAccountId(selectedAccountId);
  }, [selectedAccountId]);

  const editAccount = editAccountId
    ? store.accounts.find((a) => a.id === editAccountId)
    : null;

  const expenseCategories = store.categories.filter(
    (c) => c.kind === "expense"
  );

  // ---- Calcoli ----------------------------------------------------------

  // Speso per categoria nel periodo (filtrato per conto attivo della pagina)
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

  // Budget VISUALIZZATI: "diretti" (esattamente al periodo) per il filtro
  // pagina (selectedAccountId). Quando selectedAccountId è null mostriamo
  // l'aggregato di tutti i conti + i budget complessivi.
  const periodBudgets = React.useMemo(() => {
    const map = new Map<string, number>();
    store.budgets
      .filter((b) => {
        if (b.monthKey !== selected) return false;
        if ((b.period ?? "monthly") !== period) return false;
        // Scope: se filtriamo su un conto, includiamo i budget di quel conto
        // + i complessivi (account_id = null) che valgono per tutti.
        if (selectedAccountId) {
          return b.accountId === selectedAccountId || b.accountId === null;
        }
        return true;
      })
      .forEach((b) =>
        map.set(b.categoryId, (map.get(b.categoryId) ?? 0) + b.amount)
      );
    return map;
  }, [store.budgets, selected, period, selectedAccountId]);

  // Budget DIRETTI per il conto in editing — quelli che possiamo modificare
  // dall'input. Il valore mostrato nell'input riflette ESATTAMENTE quello che
  // c'è in DB per (period, key, editAccount). Se è 0 e c'è un budget derivato
  // dal padre, lo mostriamo come hint sotto l'input.
  const editDirectBudgets = React.useMemo(
    () => getDirectBudgets(store.budgets, selected, period, editAccountId),
    [store.budgets, selected, period, editAccountId]
  );

  const totalBudget = Array.from(periodBudgets.values()).reduce(
    (s, n) => s + n,
    0
  );
  const totalSpent = Array.from(spentByCategory.values()).reduce(
    (s, n) => s + n,
    0
  );

  // ---- Mutations --------------------------------------------------------

  const handleSet = async (categoryId: string, raw: string) => {
    const amount = parseFloat(raw.replace(",", ".")) || 0;
    try {
      if (amount <= 0) {
        // Cerca un budget esistente al livello esatto da eliminare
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
        editAccountId, // null = complessivo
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

      {/* Selettore conto destinazione (sempre visibile, anche con un solo conto)
          così l'utente sa sempre dove sta scrivendo i budget. La voce
          "Complessivo (tutti i conti)" salva con account_id = null. */}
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

      {/* Riepilogo numerico */}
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
              value={totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0}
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
              {expenseCategories.map((c) => {
                const totalShownBudget = periodBudgets.get(c.id) ?? 0;
                const directEdit = editDirectBudgets.get(c.id) ?? 0;
                const spent = spentByCategory.get(c.id) ?? 0;
                // Cascading: se non c'è budget DIRETTO per (period, key,
                // editAccount), proviamo a derivarlo dal periodo padre. Per
                // esempio: l'utente è in vista mensile ma ha solo un budget
                // annuale → mostriamo "deriva da €X annuali → €Y/mese".
                const derived =
                  directEdit === 0
                    ? getDerivedBudget(
                        store.budgets,
                        selected,
                        period,
                        c.id,
                        editAccountId
                      )
                    : null;
                const effectiveBudget =
                  totalShownBudget > 0
                    ? totalShownBudget
                    : derived?.amount ?? 0;
                const pct =
                  effectiveBudget > 0
                    ? Math.min(150, (spent / effectiveBudget) * 100)
                    : 0;
                const tint =
                  effectiveBudget === 0
                    ? "hsl(var(--muted-foreground))"
                    : spent > effectiveBudget
                      ? "hsl(var(--expense))"
                      : pct > 85
                        ? "hsl(var(--warn))"
                        : c.color ?? "hsl(var(--income))";
                return (
                  <div
                    key={c.id}
                    className="grid grid-cols-12 gap-3 items-center rounded-2xl border border-border/60 bg-card p-3.5 shadow-soft"
                  >
                    <div className="col-span-12 md:col-span-5 flex items-center gap-3 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ background: c.color ?? "currentColor" }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{c.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Speso {formatMoney(spent)}
                          {effectiveBudget > 0
                            ? ` di ${formatMoney(effectiveBudget)}`
                            : ""}
                        </p>
                        {derived && derived.amount > 0 ? (
                          <p className="text-[10px] text-primary flex items-center gap-1 mt-0.5">
                            <Sparkles className="h-2.5 w-2.5" />
                            Deriva da {formatMoney(
                              derived.sourceAmount
                            )}{" "}
                            {derived.derivedFrom === "yearly"
                              ? "annuali"
                              : "trimestrali"}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="col-span-12 md:col-span-4">
                      <Progress value={Math.min(100, pct)} tint={tint} />
                    </div>
                    <div className="col-span-8 md:col-span-2">
                      <Input
                        // forza re-mount al cambio mese/conto/period così defaultValue
                        // riflette il valore corrente
                        key={`${period}-${selected}-${editAccountId ?? "overall"}-${directEdit}`}
                        type="number"
                        inputMode="decimal"
                        step="10"
                        min="0"
                        defaultValue={directEdit || ""}
                        onBlur={(e) => handleSet(c.id, e.target.value)}
                        placeholder={
                          derived ? formatMoney(derived.amount) : "0,00"
                        }
                        className="font-numeric text-right"
                      />
                    </div>
                    <div className="col-span-4 md:col-span-1 flex items-center justify-end">
                      {effectiveBudget > 0 ? (
                        <Badge
                          variant={
                            spent > effectiveBudget
                              ? "expense"
                              : pct > 85
                                ? "warn"
                                : "income"
                          }
                        >
                          {Math.round(pct)}%
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </div>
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
