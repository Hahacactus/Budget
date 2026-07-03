import type { InvestmentSide } from "../types";

export interface Trade {
  side: InvestmentSide;
  date: string;
  quantity: number;
  price: number; // valuta nativa
  fees: number; // valuta nativa
}

export interface HoldingResult {
  quantity: number; // quantità attualmente posseduta
  avgCost: number; // costo medio ponderato per unità (nativa)
  costBasis: number; // costo totale della posizione aperta (nativa)
  realized: number; // P&L realizzato cumulato (nativa)
}

/** Calcola la posizione corrente a COSTO MEDIO PONDERATO processando i trade
 *  in ordine di data (poi per stabilità: buy prima di sell a parità di data).
 *  Le vendite che eccedono la quantità posseduta vengono clampate a ciò che
 *  c'è (difensivo; il form le blocca comunque). */
export function computeHolding(trades: Trade[]): HoldingResult {
  const ordered = [...trades].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    // buy prima di sell a parità di data (evita sell "impossibili")
    if (a.side !== b.side) return a.side === "buy" ? -1 : 1;
    return 0;
  });

  let qty = 0;
  let costBasis = 0;
  let realized = 0;

  for (const t of ordered) {
    if (t.side === "buy") {
      qty += t.quantity;
      costBasis += t.quantity * t.price + t.fees;
    } else {
      const sellQty = Math.min(t.quantity, qty);
      const avg = qty > 0 ? costBasis / qty : 0;
      realized += t.price * sellQty - t.fees - avg * sellQty;
      qty -= sellQty;
      costBasis -= avg * sellQty;
    }
  }

  const avgCost = qty > 0 ? costBasis / qty : 0;
  return { quantity: qty, avgCost, costBasis, realized };
}

/** Non realizzato dato il prezzo corrente (nativa). undefined se il prezzo
 *  corrente non è disponibile. */
export function unrealized(holding: HoldingResult, currentPrice: number | null | undefined): number | undefined {
  if (currentPrice == null || !Number.isFinite(currentPrice)) return undefined;
  return holding.quantity * (currentPrice - holding.avgCost);
}

/** Valore di mercato corrente (nativa). undefined se prezzo non disponibile. */
export function marketValue(holding: HoldingResult, currentPrice: number | null | undefined): number | undefined {
  if (currentPrice == null || !Number.isFinite(currentPrice)) return undefined;
  return holding.quantity * currentPrice;
}
