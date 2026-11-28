"use client";

import * as React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { pickColor } from "@/components/charts/colors";
import { formatMoney, formatDate, formatPct } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import { txInPeriod, type CategoryHierarchyNode } from "@/lib/analytics";
import type { Account, BudgetPeriod, Transaction, Vendor } from "@/lib/types";

// =============================================================================
// CategoryHierarchyList — lista padri espandibili → figlie
// =============================================================================

export function CategoryHierarchyList({
  data,
  uncategorized,
  total,
  emptyText,
  tone,
  transactions,
  accounts,
  vendors,
  period,
  periodKey,
  scopeAccountId,
  kind,
  focusId,
}: {
  data: CategoryHierarchyNode[];
  uncategorized: number;
  total: number;
  emptyText: string;
  tone: "income" | "expense";
  /** Sotto si dropa al livello dei singoli movimenti: ci servono le tx grezze
   *  + accounts/vendors per le label. La componente fa il filtering quando
   *  l'utente espande una sotto-cat. */
  transactions: Transaction[];
  accounts: Account[];
  vendors: Vendor[];
  period: BudgetPeriod;
  periodKey: string;
  scopeAccountId: string | null;
  kind: "income" | "expense";
  /** Categoria (padre) da espandere automaticamente quando cambia — usata dal
   *  report mobile per "saltare" alla categoria toccata sulla torta. */
  focusId?: string | null;
}) {
  // expanded contiene un set di "id" (parent.id, child.id, oppure
  // "${parent.id}::direct" per la riga "direttamente sul padre"). Usiamo
  // Set generico per evitare di doppiare lo stato.
  const t = useT();
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());

  // Apertura guidata dalla torta (mobile): quando l'utente tocca una fetta,
  // espandiamo quella categoria padre nel dettaglio.
  React.useEffect(() => {
    if (focusId) setExpanded((prev) => new Set(prev).add(focusId));
  }, [focusId]);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (data.length === 0 && uncategorized === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }

  return (
    <ul className="space-y-2">
      {data.map((node) => {
        const isOpen = expanded.has(node.parent.id);
        const hasChildren = node.children.length > 0;
        const directOpen = expanded.has(`${node.parent.id}::direct`);
        return (
          <li
            key={node.parent.id}
            className="rounded-xl border border-border/60 overflow-hidden"
          >
            {/* RIGA PADRE — sempre clickable: se ha figli mostra le sotto,
                sennò mostra direttamente i movimenti. */}
            <button
              type="button"
              onClick={() => toggle(node.parent.id)}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-secondary/50 cursor-pointer transition-colors"
              aria-expanded={isOpen}
            >
              {isOpen ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              )}
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ background: node.parentColor }}
              />
              <div className="flex-1 min-w-0">
                <span className="block font-medium text-sm line-clamp-2 [overflow-wrap:anywhere]">
                  {node.parent.name}
                </span>
                <div className="mt-1.5 flex items-center gap-2">
                  <Progress
                    value={node.share * 100}
                    tint={node.parentColor}
                    className="flex-1"
                  />
                  {hasChildren ? (
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {t("budget.subcatsBadge", { n: node.children.length })}
                    </Badge>
                  ) : null}
                </div>
              </div>
              <div className="text-right shrink-0">
                <p
                  className={`font-numeric font-semibold text-sm ${tone === "income" ? "text-income" : "text-expense"}`}
                >
                  {formatMoney(node.totalAmount)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {t("reports.pctOfTotal", {
                    pct: formatPct(node.share * 100),
                  })}
                </p>
              </div>
            </button>

            {/* LIVELLO 2 — se padre espanso, mostra figli + "direttamente sul padre".
                Se non ha figli, mostra direttamente i movimenti del padre. */}
            {isOpen ? (
              <div className="border-t border-border/60 bg-secondary/30">
                {!hasChildren ? (
                  // Padre senza figli → drop diretto ai movimenti
                  <CategoryMovementsList
                    transactions={transactions}
                    accounts={accounts}
                    vendors={vendors}
                    period={period}
                    periodKey={periodKey}
                    scopeAccountId={scopeAccountId}
                    kind={kind}
                    categoryId={node.parent.id}
                    tone={tone}
                  />
                ) : (
                  <>
                    {/* Riga "direttamente sul padre" — espandibile */}
                    {node.directAmount > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => toggle(`${node.parent.id}::direct`)}
                          className="w-full flex items-center gap-3 px-3 py-2 pl-10 hover:bg-secondary/50 cursor-pointer transition-colors text-left"
                          aria-expanded={directOpen}
                        >
                          {directOpen ? (
                            <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
                          ) : (
                            <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                          )}
                          <span className="h-1.5 w-1.5 rounded-full bg-foreground/40 shrink-0" />
                          <span className="text-xs flex-1 italic text-muted-foreground">
                            {t("reports.directlyOnParent")}
                          </span>
                          <span className="shrink-0 text-xs font-numeric">
                            {formatMoney(node.directAmount)}
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground w-12 text-right">
                            {(
                              (node.directAmount / node.totalAmount) *
                              100
                            ).toFixed(0)}
                            %
                          </span>
                        </button>
                        {directOpen ? (
                          <div className="border-t border-border/40 bg-card/50">
                            <CategoryMovementsList
                              transactions={transactions}
                              accounts={accounts}
                              vendors={vendors}
                              period={period}
                              periodKey={periodKey}
                              scopeAccountId={scopeAccountId}
                              kind={kind}
                              categoryId={node.parent.id}
                              tone={tone}
                              indent={20}
                            />
                          </div>
                        ) : null}
                      </>
                    ) : null}
                    {/* Sotto-categorie — ogni riga è espandibile */}
                    {node.children.map((child) => {
                      const childOpen = expanded.has(child.category.id);
                      return (
                        <React.Fragment key={child.category.id}>
                          <button
                            type="button"
                            onClick={() => toggle(child.category.id)}
                            className="w-full flex items-center gap-3 px-3 py-2 pl-10 hover:bg-secondary/50 cursor-pointer transition-colors text-left border-t border-border/40"
                            aria-expanded={childOpen}
                          >
                            {childOpen ? (
                              <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
                            ) : (
                              <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                            )}
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{
                                background: pickColor(
                                  child.category.id,
                                  child.category.color ?? undefined
                                ),
                              }}
                            />
                            {/* `min-w-0`: senza, un nome lungo allargava la
                                scheda oltre lo schermo (22 novembre). */}
                            <span className="text-xs min-w-0 flex-1 line-clamp-2 [overflow-wrap:anywhere]">
                              ↳ {child.category.name}
                            </span>
                            <span className="shrink-0 text-xs font-numeric font-medium">
                              {formatMoney(child.amount)}
                            </span>
                            <span className="shrink-0 text-[11px] text-muted-foreground w-12 text-right">
                              {((child.amount / node.totalAmount) * 100).toFixed(
                                0
                              )}
                              %
                            </span>
                          </button>
                          {childOpen ? (
                            <div className="border-t border-border/40 bg-card/50">
                              <CategoryMovementsList
                                transactions={transactions}
                                accounts={accounts}
                                vendors={vendors}
                                period={period}
                                periodKey={periodKey}
                                scopeAccountId={scopeAccountId}
                                kind={kind}
                                categoryId={child.category.id}
                                tone={tone}
                                indent={20}
                              />
                            </div>
                          ) : null}
                        </React.Fragment>
                      );
                    })}
                  </>
                )}
              </div>
            ) : null}
          </li>
        );
      })}
      {uncategorized > 0 ? (
        <li className="rounded-xl border border-dashed border-border/60 px-3 py-2.5">
          <div className="flex items-center gap-3">
            <span className="w-4 shrink-0" />
            <span className="h-2.5 w-2.5 rounded-full bg-foreground/30 shrink-0" />
            <span className="font-medium text-sm flex-1 italic text-muted-foreground">
              {t("txrow.noCategory")}
            </span>
            <span
              className={`font-numeric font-semibold text-sm ${tone === "income" ? "text-income" : "text-expense"}`}
            >
              {formatMoney(uncategorized)}
            </span>
          </div>
        </li>
      ) : null}
    </ul>
  );
}

// =============================================================================
// CategoryMovementsList — lista movimenti per una specifica categoria, periodo
// e scope (con conto sempre visibile come chip distinto).
// =============================================================================

function CategoryMovementsList({
  transactions,
  accounts,
  period,
  periodKey,
  scopeAccountId,
  kind,
  categoryId,
  tone,
  indent = 0,
}: {
  transactions: Transaction[];
  accounts: Account[];
  vendors: Vendor[];
  period: BudgetPeriod;
  periodKey: string;
  scopeAccountId: string | null;
  kind: "income" | "expense";
  categoryId: string;
  tone: "income" | "expense";
  /** Indentazione extra a sinistra (px) per allinearsi al livello padre. */
  indent?: number;
}) {
  const t = useT();
  const accountById = React.useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );
  const items = React.useMemo(() => {
    return transactions
      .filter(
        (t) =>
          t.kind === kind &&
          t.categoryId === categoryId &&
          (!scopeAccountId || t.accountId === scopeAccountId) &&
          txInPeriod(t.date, period, periodKey)
      )
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [transactions, kind, categoryId, scopeAccountId, period, periodKey]);

  if (items.length === 0) {
    return (
      <p
        className="text-[11px] text-muted-foreground italic px-3 py-2"
        style={{ paddingLeft: 12 + indent }}
      >
        {t("reports.noDetailedTx")}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border/30">
      {items.map((tx) => {
        const acc = accountById.get(tx.accountId);
        return (
          /* 🔴 DUE LIVELLI, e non una riga di colonne fisse.
             Misurato il 19 agosto: data 64px + targhetta conto 112px +
             importo 80px + spazi e rientri = 324px MINIMI, prima ancora di
             dare un pixel al nome del negozio. Dentro questa card, su un
             iPhone da 375pt, ce ne sono 303: da lì i 21px che facevano
             scorrere la pagina di lato, e sotto i 360px il negozio spariva
             del tutto. Ora niente ha una larghezza fissa: sopra i due dati
             che si leggono davvero (negozio e importo), sotto i due di
             contorno. Nessuna colonna, nessuna fuoriuscita. */
          <li
            key={tx.id}
            className="px-3 py-1.5 text-[11px]"
            style={{ paddingLeft: 12 + indent }}
          >
            <div className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 line-clamp-2 [overflow-wrap:anywhere] font-medium">
                {tx.vendor || t("txrow.noVendor")}
              </span>
              <span
                className={`font-numeric shrink-0 font-semibold ${tone === "income" ? "text-income" : "text-expense"}`}
              >
                {tone === "income" ? "+" : "−"}
                {formatMoney(tx.amount)}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted-foreground">
              <span className="font-numeric shrink-0">
                {formatDate(tx.date)}
              </span>
              {acc ? (
                <span
                  className="inline-flex min-w-0 items-center gap-1 rounded-md bg-secondary/40 pl-1.5 pr-1.5 py-0.5 border-l-[3px]"
                  style={{ borderLeftColor: acc.color, color: acc.color }}
                  title={t("txrow.accountTitle", { name: acc.name })}
                >
                  <span className="text-muted-foreground/80 shrink-0">
                    {t("txrow.accountLabel")}
                  </span>
                  <span className="line-clamp-1 [overflow-wrap:anywhere] font-semibold">{acc.name}</span>
                </span>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
