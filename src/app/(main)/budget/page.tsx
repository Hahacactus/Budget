"use client";

import * as React from "react";
import { Copy, Wallet, Layers } from "lucide-react";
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
import { MONTHS_IT, formatMoney, monthKey } from "@/lib/utils";
import {
  getPeriodKey,
  prettyPeriodLabel,
  txInPeriod,
} from "@/lib/analytics";
import type { BudgetPeriod } from "@/lib/types";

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
  // Ultimi 8 trimestri + prossimi 4. Iteriamo per mese e dedup tramite Set.
  const set = new Set<string>();
  for (let i = -24; i <= 12; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    set.add(getPeriodKey(d, "quarterly"));
  }
  // Ordina yyyy-Qx descrescente
  return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
}

function buildYearOptions(today: Date): string[] {
  const cur = today.getFullYear();
  const out: string[] = [];
  for (let i = cur + 1; i >= cur - 5; i--) out.push(String(i));
  return out;
}

/** Restituisce la chiave del periodo PRECEDENTE alla key data, in base al period. */
function previousPeriodKey(key: string, period: BudgetPeriod): string {
  if (period === "monthly") {
    const [y, m] = key.split("-").map(Number);
    const d = new Date(y, m - 2, 1); // mese -1
    return getPeriodKey(d, "monthly");
  }
  if (period === "quarterly") {
    const [y, q] = key.split("-Q").map(Number);
    if (q > 1) return `${y}-Q${q - 1}`;
    return `${y - 1}-Q4`;
  }
  // yearly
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

export default function BudgetPage() {
  const store = useStore();
  const { selectedAccountId, selectedAccount, selectedLabel } = useAccount();
  const toast = useToast();
  const today = React.useMemo(() => new Date(), []);

  // Periodo del budget (Mensile / Trimestrale / Annuale)
  const [period, setPeriod] = React.useState<BudgetPeriod>("monthly");

  // Chiave del periodo selezionato. Forma dipende da `period`:
  //   monthly  → "2026-04"
  //   quarterly → "2026-Q2"
  //   yearly   → "2026"
  const [selected, setSelected] = React.useState<string>(
    getPeriodKey(today, "monthly")
  );

  // Opzioni del Select in base al periodo
  const periodOptions = React.useMemo(() => {
    if (period === "monthly") return buildMonthOptions(today);
    if (period === "quarterly") return buildQuarterOptions(today);
    return buildYearOptions(today);
  }, [period, today]);

  // Quando l'utente cambia periodo: rimappa `selected` al periodo "che contiene
  // OGGI" del nuovo tipo, così non resta una chiave incompatibile (es. "2026-04"
  // mentre period è "yearly").
  const handlePeriodChange = (next: BudgetPeriod) => {
    setPeriod(next);
    setSelected(getPeriodKey(today, next));
  };

  // Conto su cui applichiamo le modifiche di budget. In modalità Complessivo
  // l'utente sceglie il "destinatario" delle nuove voci tra i conti disponibili.
  // Default = conto attivo se siamo su uno specifico, altrimenti il primo conto.
  const [editAccountId, setEditAccountId] = React.useState<string>(
    selectedAccountId ?? store.accounts[0]?.id ?? store.defaultAccountId()
  );

  React.useEffect(() => {
    if (selectedAccountId) {
      setEditAccountId(selectedAccountId);
    } else if (
      store.accounts.length > 0 &&
      !store.accounts.find((a) => a.id === editAccountId)
    ) {
      setEditAccountId(store.accounts[0].id);
    }
  }, [selectedAccountId, store.accounts, editAccountId]);

  const editAccount = store.accounts.find((a) => a.id === editAccountId);

  const expenseCategories = store.categories.filter(
    (c) => c.kind === "expense"
  );

  // ---- Calcoli ----------------------------------------------------------

  // Speso per categoria nel periodo selezionato (filtrato per conto attivo)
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

  // Budget visualizzati (somma cross-conto se Complessivo) per il periodo+kind
  const periodBudgets = React.useMemo(() => {
    const map = new Map<string, number>();
    store.budgets
      .filter(
        (b) =>
          b.monthKey === selected &&
          (b.period ?? "monthly") === period &&
          (!selectedAccountId || b.accountId === selectedAccountId)
      )
      .forEach((b) =>
        map.set(b.categoryId, (map.get(b.categoryId) ?? 0) + b.amount)
      );
    return map;
  }, [store.budgets, selected, period, selectedAccountId]);

  // Budget editati (solo del conto editAccountId): usato per defaultValue
  // dell'input, sennò modificare il totale aggregato è confondente.
  const editBudgets = React.useMemo(() => {
    const map = new Map<string, number>();
    store.budgets
      .filter(
        (b) =>
          b.monthKey === selected &&
          (b.period ?? "monthly") === period &&
          b.accountId === editAccountId
      )
      .forEach((b) => map.set(b.categoryId, b.amount));
    return map;
  }, [store.budgets, selected, period, editAccountId]);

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
    if (!editAccountId) return;
    const amount = parseFloat(raw.replace(",", ".")) || 0;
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
      }
      return;
    }
    await store.setBudget(selected, categoryId, amount, editAccountId, period);
  };

  const copyFromPrevious = async () => {
    if (!editAccountId) return;
    const prevKey = previousPeriodKey(selected, period);
    const prevBudgets = store.budgets.filter(
      (b) =>
        b.monthKey === prevKey &&
        (b.period ?? "monthly") === period &&
        b.accountId === editAccountId
    );
    if (prevBudgets.length === 0) {
      toast.info(
        `Nessun budget nel ${period === "monthly" ? "mese" : period === "quarterly" ? "trimestre" : "anno"} precedente per questo conto`
      );
      return;
    }
    for (const b of prevBudgets) {
      await store.setBudget(
        selected,
        b.categoryId,
        b.amount,
        editAccountId,
        period
      );
    }
    toast.success(
      `${prevBudgets.length} voci copiate dal periodo precedente`
    );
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

      {/* Switch periodo: Mensile / Trimestrale / Annuale */}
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

      {/* Avviso modalità Complessivo: scelta conto destinazione modifiche */}
      {!selectedAccount && store.accounts.length > 0 ? (
        <Card className="mb-4">
          <CardContent className="flex flex-wrap items-center gap-3 p-4 text-sm">
            <Layers className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="text-muted-foreground">
              Stai vedendo i budget aggregati. Le modifiche andranno su:
            </span>
            <Select value={editAccountId} onValueChange={setEditAccountId}>
              <SelectTrigger className="min-w-[180px] w-auto">
                <SelectValue>
                  {editAccount ? (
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
          </CardContent>
        </Card>
      ) : null}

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

      {/* Tabella categorie con input editabili */}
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
                const budget = periodBudgets.get(c.id) ?? 0;
                const editBudget = editBudgets.get(c.id) ?? 0;
                const spent = spentByCategory.get(c.id) ?? 0;
                const pct =
                  budget > 0 ? Math.min(150, (spent / budget) * 100) : 0;
                const tint =
                  budget === 0
                    ? "hsl(var(--muted-foreground))"
                    : spent > budget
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
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{c.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Speso {formatMoney(spent)}
                          {budget > 0 ? ` di ${formatMoney(budget)}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="col-span-12 md:col-span-4">
                      <Progress value={Math.min(100, pct)} tint={tint} />
                    </div>
                    <div className="col-span-8 md:col-span-2">
                      <Input
                        // forza re-mount al cambio mese/conto/period così defaultValue
                        // riflette il valore corrente
                        key={`${period}-${selected}-${editAccountId}-${editBudget}`}
                        type="number"
                        inputMode="decimal"
                        step="10"
                        min="0"
                        defaultValue={editBudget || ""}
                        onBlur={(e) => handleSet(c.id, e.target.value)}
                        placeholder="0,00"
                        className="font-numeric text-right"
                      />
                    </div>
                    <div className="col-span-4 md:col-span-1 flex items-center justify-end">
                      {budget > 0 ? (
                        <Badge
                          variant={
                            spent > budget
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
