"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, LineChart, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { InvestmentsTour } from "@/components/onboarding/investments-tour";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NewPortfolioDialog } from "@/components/investments/new-portfolio-dialog";
import { useScopedStore } from "@/lib/groups/scope-context";
import { PersonSwitcher } from "@/components/sharing/person-switcher";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { errorMessage, formatMoney } from "@/lib/utils";
import {
  deriveHoldings,
  portfolioTotals,
  globalTotals,
} from "@/lib/investments/holdings";
import { useLiveQuotes } from "@/lib/investments/use-live-quotes";
import { pickColor } from "@/components/charts/colors";

export default function InvestmentsPage() {
  // Store SCOPED: dataset dello scope attivo ([I miei | <nome> | Insieme]).
  const store = useScopedStore();
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);

  // Aggiorna i prezzi live all'apertura della pagina (live al reload). La chiave
  // è la lista simboli (formato `SYM~ISIN~CCY`: l'ISIN abilita il fallback
  // prezzi EU per ETF e fondi): cambia solo se aggiungi/togli asset o ISIN,
  // non ad ogni quote applicata → nessun loop.
  const symbolsKey = React.useMemo(
    () =>
      Array.from(
        new Set(
          store.investmentAssets.map((a) =>
            [a.symbol, a.isin ?? "", a.currency ?? ""].join("~").replace(/~+$/, "")
          )
        )
      ).join(","),
    [store.investmentAssets]
  );
  // Prezzi live aggiornati e VISIBILMENTE freschi: al mount, al ritorno in primo
  // piano (resume nativo / tab di nuovo visibile) e ogni 5 min mentre è aperta.
  // Solo sui MIEI asset: negli scope condivisi i prezzi restano quelli cachati
  // dal proprietario (applyQuotes lì è comunque un no-op).
  const { lastUpdated, refreshing, refresh } = useLiveQuotes(
    symbolsKey,
    store.scope === "mine",
    store.applyQuotes
  );

  const totals = React.useMemo(
    () =>
      globalTotals(
        store.investmentTransactions,
        store.investmentAssets,
        store.portfolios.map((p) => p.id)
      ),
    [store.investmentTransactions, store.investmentAssets, store.portfolios]
  );
  const approx = (n: number) => `${totals.hasApproxFx ? "≈ " : ""}${formatMoney(n)}`;

  return (
    <div>
      <PageHeader
        title={t("investments.title")}
        description={t("investments.subtitle")}
        actions={
          store.scope === "mine" ? (
            <Button onClick={() => setOpen(true)} data-invtour="new-portfolio">
              <Plus className="h-4 w-4" />
              {t("investments.newPortfolio")}
            </Button>
          ) : null
        }
      />
      <PersonSwitcher />
      {/* Tutorial dedicato alla prima visita (sostituisce il PageTip: qui il
          tour è approfondito e guidato, un tip in più sarebbe doppione). */}
      <InvestmentsTour />

      {store.portfolios.length > 0 ? (
        <div className="mb-6">
          <section className="grid gap-4 sm:grid-cols-3" data-invtour="summary">
            <SummaryCard
              label={t("investments.totalValue")}
              value={approx(totals.marketValueBase)}
              hint={t("investments.totalValueHint")}
            />
            <SummaryCard
              label={t("investments.unrealized")}
              value={approx(totals.unrealizedBase)}
              tone={totals.unrealizedBase >= 0 ? "income" : "expense"}
              hint={t("investments.unrealizedHint")}
            />
            <SummaryCard
              label={t("investments.realized")}
              value={approx(totals.realizedBase)}
              tone={totals.realizedBase >= 0 ? "income" : "expense"}
              hint={t("investments.realizedHint")}
            />
          </section>
          {/* Freschezza prezzi VISIBILE: l'utente lamentava di non vedere gli
              aggiornamenti. Mostra l'orario dell'ultimo refresh + bottone. */}
          {store.scope === "mine" ? (
            <div
              className="mt-2 flex items-center justify-end gap-2 text-[11px] text-muted-foreground"
              data-invtour="refresh"
            >
              <span>
                {lastUpdated
                  ? t("investments.updatedAt", {
                      x: lastUpdated.toLocaleTimeString(undefined, {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    })
                  : t("investments.updating")}
              </span>
              <button
                type="button"
                onClick={refresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-secondary disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                {t("investments.refresh")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {store.portfolios.length === 0 ? (
        <EmptyState
          icon={LineChart}
          title={t("investments.emptyTitle")}
          description={t("investments.emptyDesc")}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3" data-invtour="portfolios">
          {store.portfolios.map((p) => {
            const holdings = deriveHoldings(
              p.id,
              store.investmentTransactions,
              store.investmentAssets
            );
            const pt = portfolioTotals(holdings);
            const color = p.color ?? pickColor(p.id);
            return (
              <Link key={p.id} href={`/investments/portfolio?id=${p.id}`}>
                <Card className="relative overflow-hidden border-border/70 hover:border-primary/40 transition-colors h-full">
                  <div
                    className="absolute inset-x-0 top-0 h-1.5"
                    style={{ background: color }}
                  />
                  <CardContent className="p-5 pt-6">
                    <h3 className="text-base font-semibold truncate">{p.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {holdings.length}{" "}
                      {t(holdings.length === 1 ? "investments.assets_one" : "investments.assets_other")}
                    </p>
                    {/* Come nelle card dei conti: due importi in mezza card di
                        iPad si sovrappongono, perché un importo formattato non
                        si spezza. Se non ci stanno affiancati, il secondo va a
                        capo e si prende tutta la larghezza. */}
                    <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                          {t("investments.totalValue")}
                        </p>
                        <p className="mt-0.5 font-numeric text-lg font-semibold break-words">
                          {pt.hasApproxFx ? "≈ " : ""}
                          {formatMoney(pt.marketValueBase)}
                        </p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                          {t("investments.unrealized")}
                        </p>
                        <p
                          className={`mt-0.5 font-numeric text-lg font-semibold break-words ${pt.unrealizedBase >= 0 ? "text-income" : "text-expense"}`}
                        >
                          {pt.hasApproxFx ? "≈ " : ""}
                          {formatMoney(pt.unrealizedBase)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <NewPortfolioDialog
        open={open}
        onOpenChange={setOpen}
        onSave={async (v) => {
          try {
            const p = await store.addPortfolio(v);
            // Flusso "crea + aggiungi": apri subito il form operazioni sul nuovo
            // portafoglio (senza doverlo prima creare e poi riaprire).
            router.push(`/investments/portfolio?id=${p.id}&add=1`);
          } catch (err) {
            toast.error(t("common.saveFailed"), errorMessage(err));
          }
        }}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
  hint,
}: {
  label: string;
  value: string;
  tone?: "income" | "expense";
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p
          className={`mt-1 font-numeric text-xl font-semibold ${tone === "income" ? "text-income" : tone === "expense" ? "text-expense" : ""}`}
        >
          {value}
        </p>
        {hint ? (
          <p className="mt-1 text-[11px] leading-tight text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
