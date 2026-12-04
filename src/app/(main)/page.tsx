"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  ScanLine,
  Plus,
  Wallet,
  TrendingUp,
  ListChecks,
  Calendar,
  CalendarRange,
  CalendarClock,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { AccountSwitcher } from "@/components/layout/account-switcher";
import { StatCard } from "@/components/dashboard/stat-card";
import dynamic from "next/dynamic";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { AddTransactionDialog } from "@/components/transactions/add-transaction-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNewTransaction, useScopedStore } from "@/lib/groups/scope-context";
import { PersonSwitcher } from "@/components/sharing/person-switcher";
import { useAccount } from "@/lib/account-context";
import {
  getAccountBalance,
  getMonthSummary,
  getYearMonthly,
  getYearSummary,
  getCategoryBreakdown,
  isPending,
} from "@/lib/analytics";
import { globalTotals } from "@/lib/investments/holdings";
import { INVESTMENTS_ENABLED } from "@/lib/features";
import { monthKey, monthName, formatMoney, formatPct, yearKey } from "@/lib/utils";
import { useDashboardUIState } from "@/lib/ui-state-context";
import { useT } from "@/lib/i18n/locale-context";
import { upcomingDates } from "@/lib/recurring-rules";

// I grafici a richiesta: la libreria (recharts) sono ~350 KB che il telefono
// leggeva prima di disegnare la home. Ora la home compare subito coi numeri, e
// i grafici arrivano un istante dopo al posto della loro sagoma, alta uguale
// così niente salta.
const CashflowChart = dynamic(
  () => import("@/components/charts/cashflow-chart").then((m) => m.CashflowChart),
  { ssr: false, loading: () => <div className="skeleton h-[260px] w-full" /> }
);
const CategoryDonut = dynamic(
  () => import("@/components/charts/category-donut").then((m) => m.CategoryDonut),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[220px] items-center justify-center">
        <div className="skeleton h-[184px] w-[184px] rounded-full" />
      </div>
    ),
  }
);

export default function DashboardPage() {
  // Store SCOPED: con lo switcher [I miei | <nome> | Insieme] gli array
  // (transactions/accounts/…) cambiano da soli e la pagina si ricalcola.
  const store = useScopedStore();
  const { canAdd } = useNewTransaction();
  const t = useT();
  const { selectedAccountId, selectedAccount, selectedLabel } = useAccount();
  const today = React.useMemo(() => new Date(), []);
  const plural = (n: number, base: string) =>
    t(n === 1 ? `${base}_one` : `${base}_other`);

  // Selettori "locali" della Dashboard: mese e anno scelti per l'analisi.
  // Persistiti via UIStateContext così naviga via → torna mantiene la scelta.
  const [dashboardUI, setDashboardUI] = useDashboardUIState();
  const selectedMonth = dashboardUI.monthKey;
  const selectedYear = dashboardUI.year;
  const setSelectedMonth = React.useCallback(
    (m: string) => setDashboardUI((s) => ({ ...s, monthKey: m })),
    [setDashboardUI]
  );
  const setSelectedYear = React.useCallback(
    (y: number) => setDashboardUI((s) => ({ ...s, year: y })),
    [setDashboardUI]
  );

  // Liste opzioni: ultimi 18 mesi + tutti gli anni con movimenti
  const monthOptions = React.useMemo(() => {
    const set = new Set<string>([monthKey(today)]);
    store.transactions.forEach((t) => set.add(monthKey(t.date)));
    // Aggiungi anche gli ultimi 12 mesi così il selettore è popolato anche
    // su un DB vuoto (utile durante il setup iniziale).
    for (let i = -12; i <= 0; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
      set.add(monthKey(d));
    }
    // …e i mesi FUTURI in cui è attesa un'occorrenza di un ricorrente. Prima
    // arrivavano da soli perché le righe future esistevano; ora che non
    // esistono più, senza questo il "In arrivo" non sarebbe raggiungibile.
    const horizon = new Date(today.getFullYear(), today.getMonth() + 12, 0);
    const horizonISO = monthKey(horizon) + "-28";
    store.recurringRules.forEach((r) =>
      upcomingDates(r, horizonISO).forEach((d) => set.add(monthKey(d)))
    );
    return Array.from(set).sort().reverse();
  }, [store.transactions, store.recurringRules, today]);

  const yearOptions = React.useMemo(() => {
    // Mostriamo sempre: anno corrente, anno prossimo (per pianificare avanti),
    // e tutti gli anni con movimenti reali (anche passati). Niente da
    // configurare manualmente quando arriva un nuovo anno: si aggiunge da solo.
    const cur = today.getFullYear();
    const set = new Set<number>([cur, cur + 1]);
    // yearKey: TZ-safe (new Date("yyyy-mm-dd") è UTC → anno sbagliato in UTC−)
    store.transactions.forEach((t) => set.add(Number(yearKey(t.date))));
    return Array.from(set).sort((a, b) => b - a);
  }, [store.transactions, today]);

  // Riepilogo del mese scelto (filtrato per conto attivo)
  const currentMonth = getMonthSummary(
    store.transactions,
    selectedMonth,
    selectedAccountId
  );
  // Mese precedente al mese scelto, per il trend
  const previousMonthKey = React.useMemo(() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    return monthKey(d);
  }, [selectedMonth]);
  const previousMonth = getMonthSummary(
    store.transactions,
    previousMonthKey,
    selectedAccountId
  );

  // Andamento annuo (per il chart cashflow)
  const yearMonthly = getYearMonthly(
    store.transactions,
    selectedYear,
    selectedAccountId
  );
  const yearSummary = getYearSummary(
    store.transactions,
    selectedYear,
    selectedAccountId
  );

  // Spese per categoria del mese scelto
  const breakdown = getCategoryBreakdown(
    store.transactions,
    store.categories,
    selectedMonth,
    "expense",
    selectedAccountId
  ).slice(0, 8);

  // 🔴 **Il bandone è i soldi che hai ADESSO, e non dipende dall'anno scelto.**
  // Prima era «iniziale + flussi dell'anno selezionato», e sbagliava due volte:
  // contava i movimenti con data futura (bastava scordare la spunta
  // «pianificato»: un movimento datato dicembre spostava il saldo di oggi) e
  // buttava via gli anni precedenti, quindi chi usa la app da più di un anno
  // leggeva un numero che non è mai stato il suo saldo. Il netto dell'anno sta
  // accanto, nella stessa card: quello segue il selettore, questo no.
  // ⚠️ Passa da `getAccountBalance` e NON ricalcola: è la stessa funzione della
  // pagina Conti, del widget e dello storico. Averne una copia qui è ciò che ha
  // fatto sopravvivere il difetto a una correzione già fatta altrove.
  const initialBalances = React.useMemo(() => {
    const map = new Map<string, number>();
    store.accounts.forEach((a) => map.set(a.id, a.initialBalance));
    return map;
  }, [store.accounts]);
  const currentBalance = React.useMemo(
    () =>
      getAccountBalance(store.transactions, initialBalances, selectedAccountId),
    [store.transactions, initialBalances, selectedAccountId]
  );

  // I due addendi del saldo, scritti sotto al numero.
  // 🔴 Non è un dettaglio decorativo: «il saldo è sbagliato» non si può
  // verificare guardando un totale, e la causa sta sempre in uno dei due — o i
  // saldi iniziali dei conti, o i movimenti. Mostrandoli, chi guarda vede da
  // sé quale dei due non torna, senza doverlo chiedere a nessuno.
  const parteIniziale = React.useMemo(() => {
    if (selectedAccountId) return initialBalances.get(selectedAccountId) ?? 0;
    let s = 0;
    initialBalances.forEach((v) => {
      s += v;
    });
    return s;
  }, [initialBalances, selectedAccountId]);

  // Previsto: movimenti pianificati ancora in attesa (futuri) nel mese scelto,
  // nello scope conto. Mostrato come card "In arrivo" separata dal reale.
  const pendingMonth = React.useMemo(() => {
    const txs = store.transactions.filter(
      (tx) =>
        isPending(tx) &&
        monthKey(tx.date) === selectedMonth &&
        (!selectedAccountId || tx.accountId === selectedAccountId)
    );
    let income = txs
      .filter((tx) => tx.kind === "income")
      .reduce((s, tx) => s + tx.amount, 0);
    let expense = txs
      .filter((tx) => tx.kind === "expense")
      .reduce((s, tx) => s + tx.amount, 0);
    let count = txs.length;

    // I ricorrenti non hanno più righe future da sommare: le loro occorrenze
    // in arrivo si CALCOLANO dalla regola. È la ragione per cui esiste ancora
    // un "previsto" pur non esistendo movimenti futuri nel database.
    const [y, m] = selectedMonth.split("-").map(Number);
    const monthEnd = `${selectedMonth}-${String(
      new Date(y ?? 1970, m ?? 1, 0).getDate()
    ).padStart(2, "0")}`;
    for (const rule of store.recurringRules) {
      if (selectedAccountId && rule.accountId !== selectedAccountId) continue;
      for (const date of upcomingDates(rule, monthEnd)) {
        if (monthKey(date) !== selectedMonth) continue;
        if (rule.kind === "income") income += rule.amount;
        else expense += rule.amount;
        count++;
      }
    }
    return { income, expense, net: income - expense, count };
  }, [
    store.transactions,
    store.recurringRules,
    selectedMonth,
    selectedAccountId,
  ]);

  // Movimenti recenti del conto attivo
  const recent = React.useMemo(() => {
    return store.transactions
      .filter((t) => !selectedAccountId || t.accountId === selectedAccountId)
      .slice(0, 6);
  }, [store.transactions, selectedAccountId]);

  const investTotals = React.useMemo(
    () =>
      globalTotals(
        store.investmentTransactions,
        store.investmentAssets,
        store.portfolios.map((p) => p.id)
      ),
    [store.investmentTransactions, store.investmentAssets, store.portfolios]
  );

  const expenseTrend =
    previousMonth.expense > 0
      ? ((currentMonth.expense - previousMonth.expense) / previousMonth.expense) *
        100
      : 0;
  const incomeTrend =
    previousMonth.income > 0
      ? ((currentMonth.income - previousMonth.income) / previousMonth.income) *
        100
      : 0;
  const balanceTrend =
    previousMonth.balance !== 0
      ? ((currentMonth.balance - previousMonth.balance) /
          Math.abs(previousMonth.balance)) *
        100
      : 0;

  const monthLabel = currentMonth.label;
  const accentColor = selectedAccount?.color ?? "hsl(var(--primary))";

  return (
    <div>
      <PageHeader
        title={monthLabel}
        description={t("dashboard.overviewFor", { label: selectedLabel })}
        accountSwitcher={<AccountSwitcher />}
        actions={
          // «Scansiona scontrino» e «Nuovo movimento» ci sono dovunque si possa
          // scrivere: anche guardando un altro membro, se un suo conto mi è
          // condiviso con permesso di modifica (il salvataggio lo manda sul
          // SUO conto, con le sue categorie e i suoi fornitori). La dashboard
          // di Team Greco è uguale alla mia.
          canAdd ? (
          <>
            <Link href="/scan">
              <Button variant="outline" size="default">
                <ScanLine className="h-4 w-4" />
                {t("dashboard.scanReceipt")}
              </Button>
            </Link>
            <AddTransactionDialog
              trigger={
                <Button size="default">
                  <Plus className="h-4 w-4" />
                  {t("dashboard.newTransaction")}
                </Button>
              }
            />
          </>
          ) : null
        }
      />
      <PersonSwitcher />

      {/* Saldo a oggi — bandone in primo piano */}
      <Card className="mb-4 overflow-hidden border-border/60 relative">
        <div
          className="absolute inset-y-0 left-0 w-1.5"
          style={{ background: accentColor }}
        />
        <CardContent className="p-5 md:p-6 pl-7 md:pl-8">
          {/* Una colonna sola: i riquadri prendono tutta la larghezza della
              card e i selettori stanno sotto. Prima erano affiancati ai numeri
              e li stringevano da destra — metà del motivo per cui la card
              sembrava schiacciata non erano i due importi, erano queste due
              caselle. */}
          <div>
              {/* 🔴 DUE RIQUADRI, non due numeri sulla stessa riga.
                  Affiancati si schiacciavano a vicenda e nessuno dei due era
                  il protagonista (segnalato il 19 agosto). Ognuno nel suo
                  riquadro ha la sua etichetta e il suo spazio; su schermo
                  largo si mettono in fila, sul telefono uno sotto l'altro.
                  ⚠️ Il titolo della card è lo SCOPE e basta («Complessivo», o
                  il nome del conto): dire «Saldo attuale» lassù e poi ripeterlo
                  nel riquadro sotto è la stessa parola due volte, e su schermo
                  largo farebbe da titolo anche al netto dell'anno, che è
                  un'altra cosa. */}
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {selectedLabel}
              </p>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {t("dashboard.balanceNow")}
                  </p>
                  <p
                    className={`mt-1 font-numeric text-3xl md:text-4xl font-semibold tracking-tight ${currentBalance >= 0 ? "text-foreground" : "text-expense"}`}
                  >
                    {formatMoney(currentBalance)}
                  </p>
                  {/* ⚠️ Da tablet in su. Su telefono questa riga andava a capo
                      e da sola valeva un pezzo dell'altezza della card, per un
                      dato che si va a cercare solo quando un numero non torna. */}
                  <p className="mt-1 hidden text-[11px] text-muted-foreground md:block">
                    {t(
                      selectedAccount
                        ? "dashboard.balanceHintAccount"
                        : "dashboard.balanceHintAll",
                      {
                        a: formatMoney(parteIniziale),
                        b: formatMoney(currentBalance - parteIniziale),
                      }
                    )}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    {t("dashboard.balanceOf", { p: selectedYear })}
                  </p>
                  <p
                    className={`mt-1 font-numeric text-2xl md:text-3xl font-semibold tracking-tight ${yearSummary.balance >= 0 ? "text-income" : "text-expense"}`}
                  >
                    {formatMoney(yearSummary.balance)}
                  </p>
                  {yearSummary.income > 0 ? (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {t("dashboard.savingsOfIncome", {
                        pct: formatPct((yearSummary.balance / yearSummary.income) * 100),
                      })}
                    </p>
                  ) : null}
                </div>
              </div>
            <div className="mt-4 flex items-center gap-2 flex-wrap">
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="min-w-[180px]">
                  <span className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    <SelectValue />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {monthOptions.map((m) => {
                    const [y, mm] = m.split("-");
                    return (
                      <SelectItem key={m} value={m}>
                        {monthName(Number(mm) - 1)} {y}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <Select
                value={String(selectedYear)}
                onValueChange={(v) => setSelectedYear(Number(v))}
              >
                <SelectTrigger className="min-w-[120px]">
                  <span className="flex items-center gap-2">
                    <CalendarRange className="h-3.5 w-3.5 text-muted-foreground" />
                    <SelectValue />
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Riepilogo MESE selezionato */}
      <section className="grid gap-4 md:grid-cols-3">
        <StatCard
          label={t("dashboard.incomeOf", {
            p: monthName(Number(selectedMonth.split("-")[1]) - 1),
          })}
          value={currentMonth.income}
          tone="income"
          icon={ArrowUpRight}
          trend={previousMonth.income ? { delta: incomeTrend } : undefined}
          href="/reports?tab=month"
        />
        <StatCard
          label={t("dashboard.expensesOf", {
            p: monthName(Number(selectedMonth.split("-")[1]) - 1),
          })}
          value={currentMonth.expense}
          tone="expense"
          icon={ArrowDownRight}
          trend={
            previousMonth.expense
              ? // Spendere di più del mese scorso è un MALE → +X% rosso.
                { delta: expenseTrend, goodWhenPositive: false }
              : undefined
          }
          href="/reports?tab=month"
        />
        <StatCard
          label={t("dashboard.netMonth")}
          value={currentMonth.balance}
          tone={currentMonth.balance >= 0 ? "income" : "expense"}
          icon={Wallet}
          trend={
            previousMonth.balance !== 0 ? { delta: balanceTrend } : undefined
          }
        />
      </section>

      {/* In arrivo (previsto): movimenti pianificati futuri del mese scelto.
          Visibile solo se ce ne sono → niente rumore quando non usi i piani. */}
      {pendingMonth.count > 0 ? (
        <Card className="mt-4 border-dashed border-warn/50 bg-warn-soft/30">
          <CardContent className="p-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-warn" />
              <span className="text-sm font-medium">
                {t("dashboard.upcoming")}
              </span>
              <Badge variant="outline">{pendingMonth.count}</Badge>
            </div>
            <div className="flex items-center gap-4 text-sm ml-auto font-numeric">
              <span className="text-income">
                +{formatMoney(pendingMonth.income)}
              </span>
              <span className="text-expense">
                −{formatMoney(pendingMonth.expense)}
              </span>
              <span
                className={`font-semibold ${pendingMonth.net >= 0 ? "text-income" : "text-expense"}`}
              >
                {t("dashboard.plannedNet")}: {formatMoney(pendingMonth.net)}
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Riepilogo ANNO selezionato — due card: il netto sta in cima, accanto
          al saldo, perche' e' quello che si va a cercare. */}
      <section className="grid gap-4 md:grid-cols-2 mt-4">
        <StatCard
          label={t("dashboard.incomeOf", { p: selectedYear })}
          value={yearSummary.income}
          tone="income"
          icon={ArrowUpRight}
          hint={t("dashboard.yearTotal")}
          href="/reports?tab=year"
        />
        <StatCard
          label={t("dashboard.expensesOf", { p: selectedYear })}
          value={yearSummary.expense}
          tone="expense"
          icon={ArrowDownRight}
          hint={t("dashboard.yearTotal")}
          href="/reports?tab=year"
        />
      </section>

      {INVESTMENTS_ENABLED && store.portfolios.length > 0 ? (
        <section className="mt-6">
          <Link href="/investments">
            <Card className="hover:border-primary/40 transition-colors">
              <CardContent className="p-5 flex flex-wrap items-center gap-x-8 gap-y-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">
                    {t("investments.title")}
                  </span>
                </div>
                <div className="ml-auto flex items-center gap-6 font-numeric">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("investments.totalValue")}
                    </p>
                    <p className="font-semibold">
                      {investTotals.hasApproxFx ? "≈ " : ""}
                      {formatMoney(investTotals.marketValueBase)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {t("investments.unrealized")}
                    </p>
                    <p
                      className={`font-semibold ${investTotals.unrealizedBase >= 0 ? "text-income" : "text-expense"}`}
                    >
                      {investTotals.hasApproxFx ? "≈ " : ""}
                      {formatMoney(investTotals.unrealizedBase)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        </section>
      ) : null}

      <section className="grid gap-4 mt-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div>
              <CardTitle>
                {t("dashboard.trend", { year: selectedYear })}
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                {t("dashboard.trendSub", { label: selectedLabel })}
              </p>
            </div>
            <Badge variant="primary" className="gap-1.5">
              <TrendingUp className="h-3 w-3" />
              {t("dashboard.activeMonths", {
                n: yearMonthly.filter((m) => m.income + m.expense > 0).length,
              })}
            </Badge>
          </CardHeader>
          <CardContent className="pt-2">
            <CashflowChart data={yearMonthly} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>{t("dashboard.expensesByCategory")}</CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">{monthLabel}</p>
          </CardHeader>
          <CardContent className="pt-2">
            <CategoryDonut
              data={breakdown}
              centerLabel={t("dashboard.totalExpenses")}
              centerValue={currentMonth.expense}
            />
            {breakdown.length > 0 ? (
              <ul className="mt-4 space-y-1.5 max-h-40 overflow-y-auto scrollbar-thin pr-1">
                {breakdown.map((b) => (
                  <li
                    key={b.categoryId ?? "none"}
                    className="flex items-start gap-2 text-xs"
                  >
                    <span
                      className="mt-1 h-2 w-2 shrink-0 rounded-full"
                      style={{ background: b.color }}
                    />
                    {/* `min-w-0`: senza, un nome lungo allargava la colonna e
                        la Home intera scorreva di lato (22 novembre). */}
                    <span className="min-w-0 flex-1 line-clamp-2 [overflow-wrap:anywhere] text-foreground/80">
                      {b.name}
                    </span>
                    <span className="shrink-0 font-numeric font-medium">
                      {(b.share * 100).toFixed(0)}%
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      </section>

      {/* In Complessivo: breakdown del saldo per ogni conto, così l'utente
          vede subito chi pesa di più e dove si trovano i soldi.
          ⚠️ Stessa funzione del bandone, per forza: la somma di queste righe
          DEVE fare il numero grande in alto, sennò la stessa schermata mostra
          due verità. */}
      {!selectedAccount && store.accounts.length > 0 ? (
        <section className="mt-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>{t("dashboard.balanceByAccount")}</CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                {t("dashboard.asOfToday")}
              </p>
            </CardHeader>
            <CardContent>
              {/* Colonne da almeno 15rem, quante ne stanno: a tre colonne fisse,
                  sull'iPad, il conteggio usciva dalla card. Stile inline perché
                  Tailwind non genera i valori con la virgola. */}
              <ul
                className="grid gap-2"
                style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(15rem, 100%), 1fr))" }}
              >
                {store.accounts.map((a) => {
                  const bal = getAccountBalance(
                    store.transactions,
                    initialBalances,
                    a.id
                  );
                  const txCount = store.transactions.filter(
                    (t) => t.accountId === a.id
                  ).length;
                  return (
                    <li
                      key={a.id}
                      className="flex items-center gap-3 rounded-xl border border-border/60 bg-card p-3"
                    >
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ background: a.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{a.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {txCount} {plural(txCount, "common.transaction")}
                        </p>
                      </div>
                      <p
                        className={`font-numeric text-sm font-semibold ${bal >= 0 ? "text-foreground" : "text-expense"}`}
                      >
                        {formatMoney(bal)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </section>
      ) : null}

      <section className="mt-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="flex items-center gap-2">
              <ListChecks className="h-4 w-4" />
              {t("dashboard.recentTransactions")}
            </CardTitle>
            <Link
              href="/transactions"
              className="text-xs font-medium text-primary hover:underline"
            >
              {t("common.seeAll")}
            </Link>
          </CardHeader>
          <CardContent className="pt-2">
            {recent.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title={t("dashboard.emptyTitle")}
                description={t("dashboard.emptyDesc")}
              />
            ) : (
              <div className="-mx-2">
                {recent.map((t) => (
                  <TransactionRow
                    key={t.id}
                    transaction={t}
                    category={
                      store.categories.find((c) => c.id === t.categoryId) ??
                      undefined
                    }
                    account={store.accounts.find((a) => a.id === t.accountId)}
                    onToggle={
                      store.isMineTx(t) ? () => store.toggleCheck(t.id) : undefined
                    }
                    compact
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
