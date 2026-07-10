"use client";

// =============================================================================
// DETTAGLIO PORTAFOGLIO — /investments/portfolio?id=<uuid>
// =============================================================================
// Era /investments/[portfolioId]: convertita a query-param per compatibilità
// con l'export statico (build nativa Capacitor: output "export" non supporta
// segmenti dinamici senza generateStaticParams). I vecchi URL sono coperti da
// redirects() in next.config.mjs (solo web).
// useSearchParams richiede un boundary <Suspense> per il prerender statico.
// =============================================================================

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Pencil, Trash2, LineChart } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { HoldingRow } from "@/components/investments/holding-row";
import { InvestmentForm } from "@/components/investments/investment-form";
import { NewPortfolioDialog } from "@/components/investments/new-portfolio-dialog";
import { useScopedStore } from "@/lib/groups/scope-context";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { errorMessage, formatMoney } from "@/lib/utils";
import { deriveHoldings, portfolioTotals } from "@/lib/investments/holdings";
import { getQuotes } from "@/lib/market/client";

export default function PortfolioDetailPage() {
  return (
    <React.Suspense fallback={null}>
      <PortfolioDetail />
    </React.Suspense>
  );
}

function PortfolioDetail() {
  // Store SCOPED: dataset dello scope attivo ([I miei | <nome> | Insieme]).
  const store = useScopedStore();
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const portfolioId = searchParams.get("id") ?? "";
  const [formOpen, setFormOpen] = React.useState(false);
  const [renameOpen, setRenameOpen] = React.useState(false);

  // Flusso "crea + aggiungi": se arrivo con &add=1, apro subito il form
  // operazioni (solo sui MIEI portafogli: negli scope condivisi niente form).
  React.useEffect(() => {
    if (searchParams.get("add") === "1" && store.scope === "mine") {
      setFormOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const portfolio = store.portfolios.find((p) => p.id === portfolioId);

  const holdings = React.useMemo(
    () =>
      portfolio
        ? deriveHoldings(
            portfolio.id,
            store.investmentTransactions,
            store.investmentAssets
          )
        : [],
    [portfolio, store.investmentTransactions, store.investmentAssets]
  );
  const totals = React.useMemo(() => portfolioTotals(holdings), [holdings]);
  const ownedByAssetId = React.useMemo(
    () => new Map(holdings.map((h) => [h.assetId, h.result.quantity])),
    [holdings]
  );

  // Formato `SYM~ISIN~CCY`: l'ISIN abilita il fallback prezzi EU (ETF/fondi).
  const symbolsKey = React.useMemo(
    () =>
      Array.from(
        new Set(
          holdings.map((h) =>
            [h.asset.symbol, h.asset.isin ?? "", h.asset.currency ?? ""]
              .join("~")
              .replace(/~+$/, "")
          )
        )
      ).join(","),
    [holdings]
  );
  React.useEffect(() => {
    // Solo sui MIEI asset (negli scope condivisi valgono i prezzi cachati
    // dal proprietario; applyQuotes lì è comunque no-op).
    if (!symbolsKey || store.scope !== "mine") return;
    let cancelled = false;
    getQuotes(symbolsKey.split(","))
      .then((quotes) => {
        if (!cancelled && quotes.length) store.applyQuotes(quotes);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolsKey, store.scope]);

  if (!portfolio) {
    return (
      <div>
        <PageHeader title={t("investments.title")} />
        <EmptyState
          icon={LineChart}
          title={t("investments.emptyTitle")}
          description={t("investments.emptyDesc")}
        />
        <div className="mt-4">
          <Link href="/investments">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4" />
              {t("investments.title")}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const handleDelete = async () => {
    if (!window.confirm(t("investments.confirmDeletePortfolio"))) return;
    try {
      await store.deletePortfolio(portfolio.id);
      toast.success(t("investments.deletePortfolio"));
      router.push("/investments");
    } catch (err) {
      toast.error(t("common.deleteFailed"), errorMessage(err));
    }
  };

  const approx = (n: number) =>
    `${totals.hasApproxFx ? "≈ " : ""}${formatMoney(n)}`;

  return (
    <div>
      <Link
        href="/investments"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("investments.title")}
      </Link>
      <PageHeader
        title={portfolio.name}
        description={`${holdings.length} ${t("investments.assets")}`}
        actions={
          // Portafoglio di un altro membro (scope condiviso) = sola lettura.
          store.scope === "mine" ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="h-4 w-4" />
                {t("investments.registerOp")}
              </Button>
              <Button variant="outline" onClick={() => setRenameOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />
                {t("investments.rename")}
              </Button>
              <Button
                variant="ghost"
                onClick={handleDelete}
                className="text-expense hover:bg-expense-soft hover:text-expense-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("common.delete")}
              </Button>
            </div>
          ) : null
        }
      />

      {portfolio.note ? (
        <p className="mb-4 text-sm text-muted-foreground rounded-xl border border-border/60 bg-secondary/30 px-4 py-2.5 whitespace-pre-wrap">
          {portfolio.note}
        </p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-3 mb-6">
        <SummaryCard
          label={t("investments.totalValue")}
          value={approx(totals.marketValueBase)}
        />
        <SummaryCard
          label={t("investments.unrealized")}
          value={approx(totals.unrealizedBase)}
          tone={totals.unrealizedBase >= 0 ? "income" : "expense"}
        />
        <SummaryCard
          label={t("investments.realized")}
          value={approx(totals.realizedBase)}
          tone={totals.realizedBase >= 0 ? "income" : "expense"}
        />
      </section>

      {holdings.length === 0 ? (
        <EmptyState
          icon={LineChart}
          title={t("investments.noHoldings")}
          description={t("investments.noHoldingsDesc")}
        />
      ) : (
        <div className="space-y-2">
          {holdings.map((h) => (
            <HoldingRow
              key={h.assetId}
              holding={h}
              onClick={() =>
                router.push(
                  `/investments/asset?portfolio=${portfolio.id}&asset=${h.assetId}`
                )
              }
            />
          ))}
        </div>
      )}

      <InvestmentForm
        open={formOpen}
        onOpenChange={setFormOpen}
        portfolioId={portfolio.id}
        accounts={store.accounts}
        categories={store.categories}
        vendors={store.vendors}
        defaultAccountId={store.defaultAccountId()}
        existingAssets={store.investmentAssets}
        ownedByAssetId={ownedByAssetId}
        onCreateCategory={store.addCategory}
        onCreateVendor={store.addVendor}
        onSubmit={async (input) => {
          try {
            await store.addInvestmentTransaction(input);
            toast.success(t("investments.registerOp"));
          } catch (err) {
            toast.error(t("common.saveFailed"), errorMessage(err));
            throw err;
          }
        }}
      />

      <NewPortfolioDialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        initial={portfolio}
        onSave={async (v) => {
          await store.updatePortfolio({
            ...portfolio,
            name: v.name,
            note: v.note ?? null,
            color: v.color ?? portfolio.color ?? null,
          });
        }}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "income" | "expense";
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
      </CardContent>
    </Card>
  );
}
