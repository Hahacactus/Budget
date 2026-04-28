"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams, useParams } from "next/navigation";
import {
  ArrowLeft,
  TrendingDown,
  TrendingUp,
  Wallet,
  Store as StoreIcon,
  ListChecks,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useStore } from "@/lib/store";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { CategoryDonut } from "@/components/charts/category-donut";
import {
  getCategoryBreakdown,
  getMonthSummary,
  getVendorBreakdownByPeriod,
} from "@/lib/analytics";
import { MONTHS_IT, formatMoney, monthKey } from "@/lib/utils";
import type { Transaction } from "@/lib/types";

// =============================================================================
// PAGINA DETTAGLIO MESE — /reports/month/[key]
// =============================================================================
// Pagina raggiungibile SOLO dal pulsante "Più informazioni" dentro
// "Dettaglio mese per mese" della Reports. Non c'è voce di nav permanente.
// Mostra TUTTI i movimenti del mese in lista piatta con conto/categoria/
// fornitore, più i totali, breakdown categorie e top fornitori del mese.
//
// Query string supportata:
//   ?account=<uuid> — filtra per conto specifico (sennò complessivo)
// =============================================================================

export default function MonthDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const store = useStore();

  // params.key è del tipo "2026-04" (URL-safe). Validiamo e parsi-amo.
  const key = String(params?.key ?? "");
  const accountId = searchParams.get("account") || null;

  // Validate format
  const m = key.match(/^(\d{4})-(\d{2})$/);
  const valid = !!m;
  const year = m ? Number(m[1]) : 0;
  const monthNum = m ? Number(m[2]) : 0;
  const monthLabel = valid ? `${MONTHS_IT[monthNum - 1]} ${year}` : key;

  const account = accountId
    ? store.accounts.find((a) => a.id === accountId)
    : null;

  // ===== Dati =====
  const summary = valid
    ? getMonthSummary(store.transactions, key, accountId)
    : null;
  const expenseBreakdown = valid
    ? getCategoryBreakdown(
        store.transactions,
        store.categories,
        key,
        "expense",
        accountId
      )
    : [];
  const incomeBreakdown = valid
    ? getCategoryBreakdown(
        store.transactions,
        store.categories,
        key,
        "income",
        accountId
      )
    : [];
  const vendors = valid
    ? getVendorBreakdownByPeriod(
        store.transactions,
        store.vendors,
        "monthly",
        key,
        "expense",
        accountId
      )
    : [];

  const accountById = React.useMemo(
    () => new Map(store.accounts.map((a) => [a.id, a])),
    [store.accounts]
  );

  const monthTransactions = React.useMemo(() => {
    if (!valid) return [];
    return store.transactions
      .filter(
        (t) =>
          monthKey(t.date) === key && (!accountId || t.accountId === accountId)
      )
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [store.transactions, key, accountId, valid]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of monthTransactions) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return Array.from(map.entries()).sort((a, b) =>
      a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0
    );
  }, [monthTransactions]);

  if (!valid) {
    return (
      <div>
        <PageHeader
          title="Mese non valido"
          description={`Chiave "${key}" non corrisponde a un mese.`}
        />
        <Card>
          <CardContent className="p-6">
            <Link
              href="/reports"
              className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              Torna ai Report
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`Dettaglio ${monthLabel}`}
        description={
          account
            ? `Tutti i movimenti del mese sul conto "${account.name}".`
            : "Tutti i movimenti del mese su tutti i conti (Complessivo)."
        }
        actions={
          <Link
            href="/reports"
            className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-secondary transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Torna ai Report
          </Link>
        }
      />

      {/* Cards riepilogo */}
      {summary ? (
        <div className="grid gap-3 md:grid-cols-4 mb-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Entrate
              </p>
              <p className="mt-1 font-numeric text-xl font-semibold text-income flex items-center gap-1">
                <TrendingUp className="h-4 w-4" />
                {formatMoney(summary.income)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Uscite
              </p>
              <p className="mt-1 font-numeric text-xl font-semibold text-expense flex items-center gap-1">
                <TrendingDown className="h-4 w-4" />
                {formatMoney(summary.expense)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Saldo
              </p>
              <p
                className={`mt-1 font-numeric text-xl font-semibold ${summary.balance >= 0 ? "text-income" : "text-expense"}`}
              >
                {formatMoney(summary.balance)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">
                Movimenti
              </p>
              <p className="mt-1 font-numeric text-xl font-semibold flex items-center gap-1">
                <Wallet className="h-4 w-4 text-muted-foreground" />
                {monthTransactions.length}
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Donut entrate/uscite affiancate */}
      <div className="grid gap-4 lg:grid-cols-2 mb-4">
        <Card>
          <CardHeader>
            <CardTitle>Uscite per categoria</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryDonut
              data={expenseBreakdown}
              centerLabel="Uscite"
              centerValue={summary?.expense ?? 0}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Entrate per categoria</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryDonut
              data={incomeBreakdown}
              centerLabel="Entrate"
              centerValue={summary?.income ?? 0}
            />
          </CardContent>
        </Card>
      </div>

      {/* Top fornitori */}
      {vendors.length > 0 ? (
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <StoreIcon className="h-4 w-4" />
              Top fornitori — {monthLabel}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {vendors.slice(0, 8).map((v) => (
                <li key={v.vendorId} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: v.color }}
                      />
                      <span className="font-medium">{v.name}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {v.count} mov.
                      </Badge>
                    </span>
                    <span className="font-numeric font-medium">
                      {formatMoney(v.amount)}
                    </span>
                  </div>
                  <Progress value={v.share * 100} tint={v.color} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {/* Lista TUTTI i movimenti del mese, raggruppati per giorno */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ListChecks className="h-4 w-4" />
            Tutti i movimenti — {monthLabel}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2 md:p-3">
          {grouped.length === 0 ? (
            <p className="px-3 py-6 text-sm text-muted-foreground text-center">
              Nessun movimento in questo mese.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {grouped.map(([date, items]) => (
                <div key={date} className="py-2">
                  <div className="flex items-center justify-between px-3 py-1.5">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      {new Date(date).toLocaleDateString("it-IT", {
                        weekday: "short",
                        day: "2-digit",
                        month: "short",
                      })}
                    </p>
                    <p className="font-numeric text-xs text-muted-foreground">
                      {formatMoney(
                        items.reduce(
                          (s, t) =>
                            s + (t.kind === "income" ? t.amount : -t.amount),
                          0
                        )
                      )}
                    </p>
                  </div>
                  {items.map((t) => (
                    <TransactionRow
                      key={t.id}
                      transaction={t}
                      category={
                        store.categories.find((c) => c.id === t.categoryId) ??
                        undefined
                      }
                      account={accountById.get(t.accountId)}
                      compact
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
