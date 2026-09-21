"use client";

// =============================================================================
// DETTAGLIO ASSET — /investments/asset?portfolio=<uuid>&asset=<uuid>
// =============================================================================
// Era /investments/[portfolioId]/[assetId]: convertita a query-param per
// compatibilità con l'export statico (build nativa Capacitor). I vecchi URL
// sono coperti da redirects() in next.config.mjs (solo web).
// useSearchParams richiede un boundary <Suspense> per il prerender statico.
// =============================================================================

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AssetPriceChart,
  type TradeMarker,
} from "@/components/charts/asset-price-chart";
import { EditTradeDialog } from "@/components/investments/edit-trade-dialog";
import { useScopedStore } from "@/lib/groups/scope-context";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { computeHolding, unrealized, type Trade } from "@/lib/investments/pnl";
import { resolveCurrentPrice } from "@/lib/investments/holdings";
import { getHistory } from "@/lib/market/client";
import type { HistoryResult } from "@/lib/market/types";
import type { InvestmentTransaction } from "@/lib/types";
import { errorMessage } from "@/lib/utils";
import { askConfirm, askText } from "@/components/ui/confirm";

const RANGES: Array<{ key: string; label: string }> = [
  { key: "1mo", label: "1M" },
  { key: "6mo", label: "6M" },
  { key: "1y", label: "1A" },
  { key: "5y", label: "5A" },
];

const fmt = (n: number) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function AssetDetailPage() {
  return (
    <React.Suspense fallback={null}>
      <AssetDetail />
    </React.Suspense>
  );
}

function AssetDetail() {
  // Store SCOPED: dataset dello scope attivo ([I miei | <nome> | Insieme]).
  const store = useScopedStore();
  const t = useT();
  const toast = useToast();
  const searchParams = useSearchParams();
  const portfolioId = searchParams.get("portfolio") ?? "";
  const assetId = searchParams.get("asset") ?? "";
  const [range, setRange] = React.useState("1y");
  const [hist, setHist] = React.useState<HistoryResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [editing, setEditing] = React.useState<InvestmentTransaction | null>(null);

  const asset = store.investmentAssets.find((a) => a.id === assetId);

  const trades = React.useMemo(
    () =>
      store.investmentTransactions
        .filter(
          (tx) => tx.portfolioId === portfolioId && tx.assetId === assetId
        )
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [store.investmentTransactions, portfolioId, assetId]
  );

  const symbol = asset?.symbol;
  const isin = asset?.isin ?? null;
  const assetCurrency = asset?.currency ?? null;
  React.useEffect(() => {
    if (!symbol) return;
    let cancelled = false;
    setLoading(true);
    // isin + valuta abilitano il fallback justETF (titoli europei) lato server.
    getHistory(symbol, range, "1d", isin, assetCurrency)
      .then((h) => {
        if (cancelled) return;
        setHist(h);
        if (h?.price != null) store.applyQuotes([{ symbol, price: h.price }]);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, range, isin, assetCurrency]);

  if (!asset) {
    return (
      <div>
        <PageHeader title={t("investments.title")} />
        <div className="mt-4">
          <Link href={`/investments/portfolio?id=${portfolioId}`}>
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4" />
              {t("common.back")}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const tradeList: Trade[] = trades.map((tx) => ({
    side: tx.side,
    date: tx.date,
    quantity: tx.quantity,
    price: tx.price,
    fees: tx.fees,
  }));
  const holding = computeHolding(tradeList);
  const currentPrice = resolveCurrentPrice(asset);
  const un = unrealized(holding, currentPrice);
  const markers: TradeMarker[] = trades.map((tx) => ({
    t: Math.floor(new Date(tx.date).getTime() / 1000),
    price: tx.price,
    side: tx.side,
  }));
  const ccy = asset.currency;

  const setManual = async () => {
    const raw = await askText(
      t("investments.manualPrice"),
      currentPrice != null ? String(currentPrice) : ""
    );
    if (raw == null) return;
    // «12,50» all'italiana: senza, Number() dà NaN e il prezzo si perde.
    const v = Number(raw.trim().replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) return;
    store.setManualPrice(asset.id, v);
  };

  const editIsin = async () => {
    const raw = await askText(t("investments.isinPrompt"), asset.isin ?? "");
    if (raw == null) return;
    const v = raw.trim().toUpperCase();
    if (v && !/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(v)) {
      toast.error(t("investments.isinInvalid"));
      return;
    }
    void store.updateInvestmentAsset({ ...asset, isin: v || null });
  };

  const deleteTrade = async (id: string) => {
    if (!await askConfirm(t("investments.confirmDeleteOp"))) return;
    try {
      await store.deleteInvestmentTransaction(id);
      toast.success(t("investments.deleteOp"));
    } catch (err) {
      toast.error(t("common.deleteFailed"), errorMessage(err));
    }
  };

  const saveTrade = async (
    input: Parameters<typeof store.updateInvestmentTransaction>[0]
  ) => {
    try {
      await store.updateInvestmentTransaction(input);
      toast.success(t("common.saved"));
    } catch (err) {
      toast.error(t("common.saveFailed"), errorMessage(err));
      throw err; // tiene il dialog aperto per riprovare
    }
  };

  return (
    <div>
      <PageHeader
        title={asset.name}
        description={`${asset.symbol} · ${ccy}`}
        actions={
          <Link href={`/investments/portfolio?id=${portfolioId}`}>
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4" />
              {t("common.back")}
            </Button>
          </Link>
        }
      />

      <Card className="mb-4">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex gap-1">
              {RANGES.map((r) => (
                <Button
                  key={r.key}
                  size="sm"
                  variant={range === r.key ? "default" : "outline"}
                  onClick={() => setRange(r.key)}
                >
                  {r.label}
                </Button>
              ))}
            </div>
            <div className="text-right">
              <span className="font-numeric text-lg font-semibold">
                {currentPrice != null
                  ? `${fmt(currentPrice)} ${ccy}`
                  : t("investments.noPrice")}
              </span>
              {store.scope !== "mine" ? null : asset.manualPrice != null ? (
                <button
                  className="ml-2 text-xs text-primary hover:underline"
                  onClick={() => store.setManualPrice(asset.id, null)}
                >
                  {t("investments.clearManualPrice")}
                </button>
              ) : (
                <button
                  className="ml-2 text-xs text-primary hover:underline"
                  onClick={setManual}
                >
                  {t("investments.setManualPrice")}
                </button>
              )}
            </div>
          </div>
          {hist && hist.series.length > 0 ? (
            <AssetPriceChart series={hist.series} markers={markers} />
          ) : (
            <div className="h-[280px] flex flex-col items-center justify-center gap-3 text-center px-6">
              {loading ? (
                <span className="text-sm text-muted-foreground">
                  {t("common.loading")}
                </span>
              ) : (
                <>
                  <span className="text-sm text-muted-foreground max-w-xs">
                    {t("investments.noChartHint")}
                  </span>
                  {store.scope === "mine" ? (
                    <Button size="sm" variant="outline" onClick={editIsin}>
                      {asset.isin
                        ? `${t("investments.editIsin")} · ${asset.isin}`
                        : t("investments.addIsin")}
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <section className="grid gap-4 grid-cols-2 sm:grid-cols-4 mb-6">
        <Stat label={t("investments.quantity")} value={fmt(holding.quantity)} />
        <Stat label={t("investments.avgCost")} value={`${fmt(holding.avgCost)} ${ccy}`} />
        <Stat
          label={t("investments.value")}
          value={
            currentPrice != null
              ? `${fmt(holding.quantity * currentPrice)} ${ccy}`
              : "—"
          }
        />
        <Stat
          label={t("investments.unrealized")}
          value={un != null ? `${un >= 0 ? "+" : ""}${fmt(un)} ${ccy}` : "—"}
          tone={un != null ? (un >= 0 ? "income" : "expense") : undefined}
        />
      </section>

      <Card>
        <CardContent className="p-4">
          <h3 className="text-sm font-semibold mb-3">{t("investments.trades")}</h3>
          {trades.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("investments.noHoldingsDesc")}
            </p>
          ) : (
            <ul className="space-y-2">
              {trades.map((tx) => (
                <li
                  key={tx.id}
                  className="flex items-center gap-3 rounded-lg border border-border/60 p-2.5"
                >
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${tx.side === "buy" ? "bg-income-soft text-income" : "bg-expense-soft text-expense"}`}
                  >
                    {tx.side === "buy" ? t("investments.buy") : t("investments.sell")}
                  </span>
                  <div className="flex-1 min-w-0 text-sm">
                    <span className="font-numeric">
                      {fmt(tx.quantity)} @ {fmt(tx.price)} {ccy}
                    </span>
                    <span className="text-muted-foreground text-xs ml-2">
                      {tx.date}
                    </span>
                  </div>
                  {store.scope === "mine" ? (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditing(tx)}
                        aria-label={t("investments.editOp")}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteTrade(tx.id)}
                        className="text-expense hover:bg-expense-soft"
                        aria-label={t("investments.deleteOp")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {editing ? (
        <EditTradeDialog
          open={!!editing}
          onOpenChange={(v) => {
            if (!v) setEditing(null);
          }}
          trade={editing}
          asset={asset}
          accounts={store.accounts}
          onSubmit={saveTrade}
        />
      ) : null}
    </div>
  );
}

function Stat({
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
          className={`mt-1 font-numeric text-lg font-semibold ${tone === "income" ? "text-income" : tone === "expense" ? "text-expense" : ""}`}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
