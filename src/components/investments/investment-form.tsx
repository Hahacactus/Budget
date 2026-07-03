"use client";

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
import { getSystemVendorId, localizedVendorName } from "@/lib/seed";
import { searchAssets, getHistory } from "@/lib/market/client";
import type { AssetSearchResult } from "@/lib/market/types";
import type {
  Account,
  Category,
  InvestmentAsset,
  InvestmentSide,
  Vendor,
} from "@/lib/types";

interface SelectedAsset {
  symbol: string;
  name: string;
  currency: string;
  assetType?: string | null;
  exchange?: string | null;
  livePrice?: number | null;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  portfolioId: string;
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  defaultAccountId: string;
  existingAssets: InvestmentAsset[];
  /** quantità posseduta per assetId (per validare la vendita). */
  ownedByAssetId: Map<string, number>;
  onSubmit: (input: {
    portfolioId: string;
    asset: SelectedAsset;
    side: InvestmentSide;
    date: string;
    quantity: number;
    price: number;
    fees: number;
    fxRate: number;
    accountId: string;
    categoryId: string | null;
    vendorId: string | null;
    notes?: string;
  }) => Promise<unknown>;
}

const todayIso = () => new Date().toISOString().slice(0, 10);
const NONE = "__none__";

export function InvestmentForm(props: Props) {
  const {
    open,
    onOpenChange,
    portfolioId,
    accounts,
    categories,
    vendors,
    defaultAccountId,
    existingAssets,
    ownedByAssetId,
    onSubmit,
  } = props;
  const t = useT();
  const base = getCurrency();
  const systemVendorId = getSystemVendorId(vendors);

  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<AssetSearchResult[]>([]);
  const [asset, setAsset] = React.useState<SelectedAsset | null>(null);
  const [side, setSide] = React.useState<InvestmentSide>("buy");
  const [date, setDate] = React.useState(todayIso());
  const [quantity, setQuantity] = React.useState("");
  const [price, setPrice] = React.useState("");
  const [fees, setFees] = React.useState("0");
  const [fxRate, setFxRate] = React.useState("1");
  const [accountId, setAccountId] = React.useState(defaultAccountId);
  const [categoryId, setCategoryId] = React.useState<string | null>(null);
  const [vendorId, setVendorId] = React.useState<string>(systemVendorId);
  const [busy, setBusy] = React.useState(false);

  // Reset alla riapertura.
  React.useEffect(() => {
    if (open) {
      setQuery("");
      setResults([]);
      setAsset(null);
      setSide("buy");
      setDate(todayIso());
      setQuantity("");
      setPrice("");
      setFees("0");
      setFxRate("1");
      setAccountId(defaultAccountId);
      setCategoryId(null);
      setVendorId(systemVendorId);
    }
  }, [open, defaultAccountId, systemVendorId]);

  // Ricerca asset (debounce 250ms).
  React.useEffect(() => {
    if (!query.trim() || asset) return;
    const id = setTimeout(async () => {
      setResults(await searchAssets(query.trim()));
    }, 250);
    return () => clearTimeout(id);
  }, [query, asset]);

  const pickAsset = async (r: AssetSearchResult) => {
    const hist = await getHistory(r.symbol, "1mo", "1d");
    const currency = hist?.currency ?? "USD";
    setAsset({
      symbol: r.symbol,
      name: r.name,
      currency,
      assetType: r.type,
      exchange: r.exchange,
      livePrice: hist?.price ?? null,
    });
    setResults([]);
    setQuery(`${r.name} (${r.symbol})`);
    if (hist?.price != null) setPrice(String(hist.price));
    setFxRate("1");
  };

  const q = Number(quantity) || 0;
  const p = Number(price) || 0;
  const f = Number(fees) || 0;
  const fx = Number(fxRate) || 1;
  const gross = q * p;
  const cash = (side === "buy" ? gross + f : gross - f) * fx;

  const ownedAsset = asset
    ? existingAssets.find(
        (a) => a.symbol.toLowerCase() === asset.symbol.toLowerCase()
      )
    : undefined;
  const owned = ownedAsset ? ownedByAssetId.get(ownedAsset.id) ?? 0 : 0;
  const sellExceeds = side === "sell" && q > owned;

  const categoriesForSide = categories.filter(
    (c) => c.kind === (side === "buy" ? "expense" : "income")
  );

  const canSubmit =
    !!asset && q > 0 && p >= 0 && !!accountId && !sellExceeds && !busy;

  const submit = async () => {
    if (!canSubmit || !asset) return;
    setBusy(true);
    try {
      await onSubmit({
        portfolioId,
        asset,
        side,
        date,
        quantity: q,
        price: p,
        fees: f,
        fxRate: fx,
        accountId,
        categoryId,
        vendorId: vendorId || null,
        notes: undefined,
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
          <DialogTitle>{t("investments.registerOp")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Ricerca asset */}
          <div className="space-y-1.5">
            <Label>{t("investments.asset")}</Label>
            <Input
              value={query}
              placeholder={t("investments.searchAsset")}
              onChange={(e) => {
                setQuery(e.target.value);
                setAsset(null);
              }}
            />
            {results.length > 0 && !asset ? (
              <ul className="rounded-md border border-border/60 bg-card max-h-56 overflow-y-auto">
                {results.map((r) => (
                  <li key={r.symbol}>
                    <button
                      type="button"
                      onClick={() => pickAsset(r)}
                      className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm"
                    >
                      <span className="font-medium">{r.symbol}</span> · {r.name}
                      {r.exchange ? (
                        <span className="text-muted-foreground"> · {r.exchange}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("investments.date")}</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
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
            <div className="space-y-1.5">
              <Label>
                {t("investments.execPrice")}
                {asset ? ` (${asset.currency})` : ""}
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
                {t("investments.fees")}
                {asset ? ` (${asset.currency})` : ""}
              </Label>
              <Input
                type="number"
                inputMode="decimal"
                value={fees}
                onChange={(e) => setFees(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("investments.fxRate")}</Label>
              <Input
                type="number"
                inputMode="decimal"
                value={fxRate}
                onChange={(e) => setFxRate(e.target.value)}
                disabled={!asset || asset.currency === base}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("investments.cashAccount")}</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {sellExceeds ? (
            <p className="text-xs text-expense">
              {t("investments.sellExceeds", { owned })}
            </p>
          ) : null}

          {/* Categoria + Fornitore per il movimento di cassa collegato */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("nav.categories")}</Label>
              <Select
                value={categoryId ?? NONE}
                onValueChange={(v) => setCategoryId(v === NONE ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>—</SelectItem>
                  {categoriesForSide.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("nav.vendors")}</Label>
              <Select value={vendorId} onValueChange={setVendorId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {localizedVendorName(v.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
              {t("investments.registerOp")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
