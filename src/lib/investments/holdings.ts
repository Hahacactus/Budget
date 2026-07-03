import type { InvestmentAsset, InvestmentTransaction } from "../types";
import { computeHolding, marketValue, unrealized, type Trade, type HoldingResult } from "./pnl";

/** Prezzo corrente da usare per la valorizzazione: manuale > cache live > null. */
export function resolveCurrentPrice(asset: InvestmentAsset | undefined): number | null {
  if (!asset) return null;
  if (asset.manualPrice != null) return asset.manualPrice;
  if (asset.lastPrice != null) return asset.lastPrice;
  return null;
}

export interface Holding {
  assetId: string;
  asset: InvestmentAsset;
  result: HoldingResult;
  currentPrice: number | null; // nativa
  marketValueNative: number | undefined;
  unrealizedNative: number | undefined;
  /** Ultimo fx_rate (nativa→base) inserito per l'asset in questo portafoglio. */
  fxRate: number;
  marketValueBase: number | undefined; // ≈ (usa fxRate)
  unrealizedBase: number | undefined; // ≈
  realizedNative: number;
  realizedBase: number; // ≈
}

/** Deriva le holding di un portafoglio dai suoi trade. */
export function deriveHoldings(
  portfolioId: string,
  txs: InvestmentTransaction[],
  assets: InvestmentAsset[]
): Holding[] {
  const assetById = new Map(assets.map((a) => [a.id, a]));
  const byAsset = new Map<string, InvestmentTransaction[]>();
  for (const t of txs) {
    if (t.portfolioId !== portfolioId) continue;
    const arr = byAsset.get(t.assetId) ?? [];
    arr.push(t);
    byAsset.set(t.assetId, arr);
  }

  const holdings: Holding[] = [];
  for (const [assetId, list] of byAsset) {
    const asset = assetById.get(assetId);
    if (!asset) continue;
    const trades: Trade[] = list.map((t) => ({
      side: t.side, date: t.date, quantity: t.quantity, price: t.price, fees: t.fees,
    }));
    const result = computeHolding(trades);
    const currentPrice = resolveCurrentPrice(asset);
    // fx_rate più recente per data (fallback 1)
    const latestFx = [...list].sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.fxRate ?? 1;
    const mvNative = marketValue(result, currentPrice);
    const unNative = unrealized(result, currentPrice);
    holdings.push({
      assetId,
      asset,
      result,
      currentPrice,
      marketValueNative: mvNative,
      unrealizedNative: unNative,
      fxRate: latestFx,
      marketValueBase: mvNative != null ? mvNative * latestFx : undefined,
      unrealizedBase: unNative != null ? unNative * latestFx : undefined,
      realizedNative: result.realized,
      realizedBase: result.realized * latestFx,
    });
  }
  return holdings;
}

export interface PortfolioTotals {
  marketValueBase: number; // ≈ somma (holding aperte con prezzo noto)
  unrealizedBase: number; // ≈
  realizedBase: number; // ≈
  hasApproxFx: boolean; // true se qualche holding usa fx ≠ 1
  missingPrice: boolean; // true se qualche holding aperta non ha prezzo
}

export function portfolioTotals(holdings: Holding[]): PortfolioTotals {
  let mv = 0, un = 0, re = 0, approx = false, missing = false;
  for (const h of holdings) {
    if (h.fxRate !== 1) approx = true;
    re += h.realizedBase;
    if (h.result.quantity > 0) {
      if (h.marketValueBase == null) missing = true;
      else {
        mv += h.marketValueBase;
        un += h.unrealizedBase ?? 0;
      }
    }
  }
  return { marketValueBase: mv, unrealizedBase: un, realizedBase: re, hasApproxFx: approx, missingPrice: missing };
}

/** Aggregato su tutti i portafogli (per la card dashboard). */
export function globalTotals(
  txs: InvestmentTransaction[],
  assets: InvestmentAsset[],
  portfolioIds: string[]
): PortfolioTotals {
  const all = portfolioIds.flatMap((pid) => deriveHoldings(pid, txs, assets));
  return portfolioTotals(all);
}
