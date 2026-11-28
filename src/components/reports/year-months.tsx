"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import { localizedVendorName } from "@/lib/seed";
import { useStore } from "@/lib/store";
import {
  getCategoryBreakdown,
  getVendorBreakdownByPeriod,
  getYearMonthly,
} from "@/lib/analytics";

// =============================================================================
// YearMonthsExpandable — riga mese che si espande mostrando le top categorie
// =============================================================================

export function YearMonthsExpandable({
  year,
  yearly,
  accountId,
}: {
  year: number;
  yearly: ReturnType<typeof getYearMonthly>;
  accountId: string | null;
}) {
  const store = useStore();
  const t = useT();
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="space-y-2">
      {yearly.map((m) => {
        const isOpen = expanded.has(m.monthKey);
        const hasActivity = m.income + m.expense > 0;
        return (
          <div
            key={m.monthKey}
            className="rounded-xl border border-border/60 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => hasActivity && toggle(m.monthKey)}
              disabled={!hasActivity}
              className={`w-full grid grid-cols-12 gap-1.5 md:gap-3 items-center px-3 py-2.5 text-left ${hasActivity ? "hover:bg-secondary/50 cursor-pointer" : "cursor-default opacity-60"} transition-colors`}
              aria-expanded={hasActivity ? isOpen : undefined}
            >
              <span className="col-span-1 flex items-center justify-center">
                {hasActivity ? (
                  isOpen ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )
                ) : null}
              </span>
              <span className="col-span-3 min-w-0 truncate font-medium text-xs md:text-sm">
                {m.label}
              </span>
              <span className="col-span-3 text-right font-numeric text-income text-[11px] md:text-sm">
                {m.income ? formatMoney(m.income) : "—"}
              </span>
              <span className="col-span-3 text-right font-numeric text-expense text-[11px] md:text-sm">
                {m.expense ? formatMoney(m.expense) : "—"}
              </span>
              <span
                className={`col-span-2 text-right font-numeric font-semibold text-[11px] md:text-sm ${m.balance >= 0 ? "text-income" : "text-expense"}`}
              >
                {hasActivity ? formatMoney(m.balance) : "—"}
              </span>
            </button>
            {isOpen ? (
              <div className="border-t border-border/60 bg-secondary/30 p-3 space-y-3">
                <MonthDetailCategories
                  monthKey={m.monthKey}
                  accountId={accountId}
                />
                <MonthDetailVendors
                  monthKey={m.monthKey}
                  accountId={accountId}
                />
                {/* Link a pagina dettaglio: schermata separata con TUTTI i
                    movimenti del mese, non lasciamo una nav permanente. */}
                <div className="pt-2 border-t border-border/40 flex justify-end">
                  <Link
                    href={`/reports/month?key=${m.monthKey}${
                      accountId ? `&account=${encodeURIComponent(accountId)}` : ""
                    }`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-card px-3 py-1.5 text-xs font-medium text-primary hover:bg-accent transition-colors"
                  >
                    <Info className="h-3.5 w-3.5" />
                    {t("reports.moreInfo")}
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
      {/* Header tabella sopra la lista (sticky-style nella mente) */}
      <div className="grid grid-cols-12 gap-1.5 md:gap-3 px-3 py-1 text-[10px] uppercase tracking-wider text-muted-foreground border-t border-border/60 mt-2">
        <span className="col-span-1" />
        <span className="col-span-3">{t("tx.month")}</span>
        <span className="col-span-3 text-right">{t("common.incomes")}</span>
        <span className="col-span-3 text-right">{t("common.expenses")}</span>
        <span className="col-span-2 text-right">{t("tx.balance")}</span>
      </div>
      <div className="grid grid-cols-12 gap-1.5 md:gap-3 px-3 py-2 text-xs md:text-sm border-t border-border/60 font-semibold">
        <span className="col-span-1" />
        <span className="col-span-3">
          {t("reports.totalYearRow", { year })}
        </span>
        <span className="col-span-3 text-right font-numeric text-income">
          {formatMoney(yearly.reduce((s, m) => s + m.income, 0))}
        </span>
        <span className="col-span-3 text-right font-numeric text-expense">
          {formatMoney(yearly.reduce((s, m) => s + m.expense, 0))}
        </span>
        <span
          className={`col-span-2 text-right font-numeric ${
            yearly.reduce((s, m) => s + m.balance, 0) >= 0
              ? "text-income"
              : "text-expense"
          }`}
        >
          {formatMoney(yearly.reduce((s, m) => s + m.balance, 0))}
        </span>
      </div>
    </div>
  );
}

function MonthDetailCategories({
  monthKey: key,
  accountId,
}: {
  monthKey: string;
  accountId: string | null;
}) {
  const store = useStore();
  const t = useT();
  const expenses = getCategoryBreakdown(
    store.transactions,
    store.categories,
    key,
    "expense",
    accountId
  ).slice(0, 6);
  const incomes = getCategoryBreakdown(
    store.transactions,
    store.categories,
    key,
    "income",
    accountId
  ).slice(0, 4);

  if (expenses.length === 0 && incomes.length === 0) {
    return (
      <p className="text-xs text-muted-foreground italic">
        {t("reports.noActivityMonth")}
      </p>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {expenses.length > 0 ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-expense mb-1.5">
            {t("reports.topExpenses")}
          </p>
          <ul className="space-y-1">
            {expenses.map((e) => (
              <li
                key={e.categoryId ?? "none"}
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ background: e.color }}
                />
                <span className="min-w-0 flex-1 line-clamp-2 [overflow-wrap:anywhere]">{e.name}</span>
                <span className="shrink-0 font-numeric font-medium">
                  {formatMoney(e.amount)}
                </span>
                <span className="text-[10px] text-muted-foreground w-9 text-right">
                  {(e.share * 100).toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {incomes.length > 0 ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-income mb-1.5">
            {t("common.incomes")}
          </p>
          <ul className="space-y-1">
            {incomes.map((e) => (
              <li
                key={e.categoryId ?? "none"}
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ background: e.color }}
                />
                <span className="min-w-0 flex-1 line-clamp-2 [overflow-wrap:anywhere]">{e.name}</span>
                <span className="shrink-0 font-numeric font-medium">
                  {formatMoney(e.amount)}
                </span>
                <span className="text-[10px] text-muted-foreground w-9 text-right">
                  {(e.share * 100).toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function MonthDetailVendors({
  monthKey: key,
  accountId,
}: {
  monthKey: string;
  accountId: string | null;
}) {
  const store = useStore();
  const t = useT();
  const vendors = getVendorBreakdownByPeriod(
    store.transactions,
    store.vendors,
    "monthly",
    key,
    "expense",
    accountId
  ).slice(0, 5);

  if (vendors.length === 0) return null;

  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
        {t("reports.topVendorsMonth")}
      </p>
      <ul className="space-y-1">
        {vendors.map((v) => (
          <li key={v.vendorId} className="flex items-center gap-2 text-xs">
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ background: v.color }}
            />
            <span className="min-w-0 flex-1 line-clamp-2 [overflow-wrap:anywhere]">
              {localizedVendorName(v.name)}
            </span>
            <Badge variant="outline" className="shrink-0 text-[9px] py-0">
              {v.count}×
            </Badge>
            <span className="font-numeric font-medium">
              {formatMoney(v.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
