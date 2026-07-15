"use client";

// =============================================================================
// edit-trade-dialog.tsx — vedi e MODIFICA una singola operazione (trade) di un
// asset già in portafoglio. A differenza di InvestmentForm (che parte dalla
// RICERCA di un titolo), qui l'asset è fisso: si toccano solo i dati del trade
// (tipo, quantità, prezzo, commissioni, cambio, data, conto, note). Gli
// investimenti sono gestiti A PARTE: niente categoria né fornitore. Il
// salvataggio ricalcola il movimento di cassa collegato.
// =============================================================================

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/lib/i18n/locale-context";
import { getCurrency } from "@/lib/i18n/runtime";
import { formatMoney } from "@/lib/utils";
import type {
  Account,
  InvestmentAsset,
  InvestmentSide,
  InvestmentTransaction,
} from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  trade: InvestmentTransaction;
  asset: InvestmentAsset;
  accounts: Account[];
  onSubmit: (input: {
    id: string;
    side: InvestmentSide;
    date: string;
    quantity: number;
    price: number;
    fees: number;
    fxRate: number;
    accountId: string;
    notes?: string | null;
  }) => Promise<unknown>;
}

export function EditTradeDialog(props: Props) {
  const { open, onOpenChange, trade, asset, accounts, onSubmit } = props;
  const t = useT();
  const base = getCurrency();

  const [side, setSide] = React.useState<InvestmentSide>(trade.side);
  const [date, setDate] = React.useState(trade.date);
  const [quantity, setQuantity] = React.useState(String(trade.quantity));
  const [price, setPrice] = React.useState(String(trade.price));
  const [fees, setFees] = React.useState(String(trade.fees));
  const [fxRate, setFxRate] = React.useState(String(trade.fxRate));
  const [accountId, setAccountId] = React.useState(trade.accountId);
  const [notes, setNotes] = React.useState(trade.notes ?? "");
  const [busy, setBusy] = React.useState(false);

  // Re-idrata alla riapertura o al cambio trade.
  React.useEffect(() => {
    if (!open) return;
    setSide(trade.side);
    setDate(trade.date);
    setQuantity(String(trade.quantity));
    setPrice(String(trade.price));
    setFees(String(trade.fees));
    setFxRate(String(trade.fxRate));
    setAccountId(trade.accountId);
    setNotes(trade.notes ?? "");
  }, [open, trade]);

  const q = Number(quantity) || 0;
  const p = Number(price) || 0;
  const f = Number(fees) || 0;
  const fx = Number(fxRate) || 1;
  const gross = q * p;
  const cash = (side === "buy" ? gross + f : gross - f) * fx;

  const canSubmit = q > 0 && p >= 0 && !!accountId && !busy;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      await onSubmit({
        id: trade.id,
        side,
        date,
        quantity: q,
        price: p,
        fees: f,
        fxRate: fx,
        accountId,
        notes: notes.trim() ? notes.trim() : null,
      });
      onOpenChange(false);
    } catch {
      // Errore già notificato dal chiamante: teniamo il form aperto per riprovare.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("investments.editOp")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            {asset.name} · {asset.symbol} · {asset.currency}
          </div>

          {/* Tipo operazione */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={side === "buy" ? "default" : "outline"}
              onClick={() => setSide("buy")}
            >
              {t("investments.buy")}
            </Button>
            <Button
              type="button"
              variant={side === "sell" ? "default" : "outline"}
              onClick={() => setSide("sell")}
            >
              {t("investments.sell")}
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label>{t("investments.quantity")}</Label>
            <Input
              type="number"
              inputMode="decimal"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("investments.date")}</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                {t("investments.execPrice")} ({asset.currency})
              </Label>
              <Input
                type="number"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                {t("investments.fees")} ({asset.currency})
              </Label>
              <Input
                type="number"
                inputMode="decimal"
                value={fees}
                onChange={(e) => setFees(e.target.value)}
              />
            </div>
            {asset.currency !== base ? (
              <div className="space-y-1.5">
                <Label>{t("investments.fxRate")}</Label>
                <Input
                  type="number"
                  inputMode="decimal"
                  value={fxRate}
                  onChange={(e) => setFxRate(e.target.value)}
                />
              </div>
            ) : null}
            <div className="space-y-1.5 col-span-2">
              <Label>{t("investments.cashAccount")}</Label>
              <Select value={accountId} onValueChange={(v) => v && setAccountId(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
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
            </div>
          </div>

          {/* Note */}
          <div className="space-y-1.5">
            <Label>{t("common.notes")}</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>

          <div className="rounded-lg bg-muted/40 p-3 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {t("investments.cashPreview")}
            </span>
            <span className="font-numeric font-semibold">
              {formatMoney(Math.abs(cash))}
            </span>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={submit} disabled={!canSubmit}>
              {t("common.save")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
