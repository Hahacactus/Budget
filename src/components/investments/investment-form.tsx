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
import { pickColor } from "@/components/charts/colors";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SearchPicker,
  type SearchPickerItemBase,
} from "@/components/ui/search-picker";
import {
  QuickCreateCategoryButton,
  QuickCreateVendorButton,
} from "@/components/transactions/transaction-form";
import { useT } from "@/lib/i18n/locale-context";
import { getCurrency } from "@/lib/i18n/runtime";
import { formatMoney } from "@/lib/utils";
import { getSystemVendorId, localizedVendorName } from "@/lib/seed";
import { searchAssets, getHistory, resolveIsin } from "@/lib/market/client";
import type { AssetSearchResult } from "@/lib/market/types";
import type {
  Account,
  Category,
  InvestmentAsset,
  InvestmentSide,
  TransactionKind,
  Vendor,
} from "@/lib/types";

interface SelectedAsset {
  symbol: string;
  name: string;
  currency: string;
  assetType?: string | null;
  exchange?: string | null;
  isin?: string | null;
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
  /** Crea al volo una categoria dal popover "+" (come /movimenti). Se assente,
   *  il pulsante "+" non compare. */
  onCreateCategory?: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId?: string | null;
  }) => Promise<Category>;
  /** Crea al volo un fornitore dal popover "+". */
  onCreateVendor?: (input: {
    name: string;
    color?: string;
    icon?: string | null;
    notes?: string;
  }) => Promise<Vendor>;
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
const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;

// Borse USA: lì prezzo/grafico arrivano da Twelve Data (nessun ISIN richiesto);
// per i titoli europei serve invece l'ISIN (justETF).
const US_EXCHANGES = new Set(
  ["NASDAQ", "NYSE", "NYSE American", "NYSE Arca", "AMEX", "ARCA", "OTC", "IEX", "BATS"].map(
    (s) => s.toUpperCase()
  )
);
const isUsExchange = (exchange?: string | null) =>
  !!exchange && US_EXCHANGES.has(exchange.toUpperCase());

// Prezzo "sul momento" formattato con 2 decimali (valuta mostrata a parte).
const fmtPrice = (n: number) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
    onCreateCategory,
    onCreateVendor,
    onSubmit,
  } = props;
  const t = useT();
  const base = getCurrency();
  const systemVendorId = getSystemVendorId(vendors);

  // Badge di classe strumento nei risultati: aiuta a distinguere il FONDO
  // (EODHD) o l'obbligazione/certificato (OpenFIGI) dall'omonimo ETF/azione.
  const typeBadge = (type?: string | null): string | null => {
    if (!type) return null;
    if (/fund/i.test(type)) return t("investments.typeFund");
    if (/bond/i.test(type)) return t("investments.typeBond");
    return null;
  };

  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<AssetSearchResult[]>([]);
  const [searching, setSearching] = React.useState(false);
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
  const [isinInput, setIsinInput] = React.useState("");
  const [resolvingIsin, setResolvingIsin] = React.useState(false);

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
      setIsinInput("");
      setResolvingIsin(false);
    }
  }, [open, defaultAccountId, systemVendorId]);

  // Ricerca asset (debounce 250ms) → dropdown che si aggiorna a digitazione.
  React.useEffect(() => {
    if (!query.trim() || asset) {
      setResults([]);
      return;
    }
    setSearching(true);
    const id = setTimeout(async () => {
      const r = await searchAssets(query.trim());
      setResults(r);
      setSearching(false);
    }, 250);
    return () => clearTimeout(id);
  }, [query, asset]);

  const pickAsset = async (r: AssetSearchResult) => {
    // La valuta arriva già dalla ricerca (specifica per borsa): impostiamo
    // subito l'asset, così il form reagisce anche se lo storico (prezzo) tarda
    // o manca la chiave API. Il prezzo live è best-effort.
    let isin = r.isin ?? null;
    setAsset({
      symbol: r.symbol,
      name: r.name,
      currency: r.currency ?? "USD",
      assetType: r.type,
      exchange: r.exchange,
      isin,
      livePrice: r.price ?? null,
    });
    setIsinInput(isin ?? "");
    setResults([]);
    setQuery(`${r.name} (${r.symbol})`);
    setFxRate("1");
    // Il prezzo dalla ricerca è già un buon default.
    if (r.price != null) setPrice(String(r.price));

    // Storico/prezzo: justETF se ISIN, Twelve Data se USA.
    let hist = await getHistory(r.symbol, "1mo", "1d", isin, r.currency);

    // Titolo EUROPEO senza ISIN e senza prezzo → prova a risolvere l'ISIN da
    // solo (una volta), così grafico e prezzo partono senza inserirlo a mano.
    if ((!hist || hist.price == null) && !isin && !isUsExchange(r.exchange)) {
      setResolvingIsin(true);
      const resolved = await resolveIsin(r.symbol, r.exchange, r.currency);
      setResolvingIsin(false);
      if (resolved.isin) {
        isin = resolved.isin;
        setIsinInput(isin);
        setAsset((a) => (a && a.symbol === r.symbol ? { ...a, isin } : a));
        hist = await getHistory(r.symbol, "1mo", "1d", isin, r.currency);
      }
    }

    if (hist?.price != null) {
      setPrice(String(hist.price));
      setAsset((a) =>
        a && a.symbol === r.symbol ? { ...a, isin, livePrice: hist!.price } : a
      );
    }
  };

  // Campo ISIN modificabile: alla scrittura di un ISIN valido, ricarica
  // prezzo/grafico via justETF (titoli europei) e lo tiene per il salvataggio.
  const applyIsin = async (value: string) => {
    setIsinInput(value);
    if (!asset) return;
    const v = value.trim().toUpperCase();
    const isin = ISIN_RE.test(v) ? v : null;
    setAsset((a) => (a ? { ...a, isin } : a));
    if (isin) {
      const hist = await getHistory(asset.symbol, "1mo", "1d", isin, asset.currency);
      if (hist?.price != null) {
        setPrice(String(hist.price));
        setAsset((a) =>
          a && a.symbol === asset.symbol
            ? { ...a, isin, livePrice: hist.price }
            : a
        );
      }
    }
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

  const kindForSide: TransactionKind = side === "buy" ? "expense" : "income";
  const categoriesForSide = React.useMemo(
    () => categories.filter((c) => c.kind === kindForSide),
    [categories, kindForSide]
  );

  // Items per la lente (SearchPicker) — stesso pattern di /movimenti.
  const categorySearchItems = React.useMemo<SearchPickerItemBase[]>(
    () =>
      categoriesForSide.map((c) => {
        const parent = c.parentId
          ? categories.find((p) => p.id === c.parentId)
          : null;
        return {
          id: c.id,
          name: c.name,
          color: c.color ?? undefined,
          parentName: parent?.name ?? undefined,
        };
      }),
    [categoriesForSide, categories]
  );
  const vendorSearchItems = React.useMemo<SearchPickerItemBase[]>(
    () =>
      vendors.map((v) => ({
        id: v.id,
        name: localizedVendorName(v.name),
        color: v.color ?? undefined,
        sublabel: v.isSystem ? `(${t("vendors.system")})` : undefined,
      })),
    [vendors, t]
  );

  const selectedCategory = categories.find((c) => c.id === categoryId) ?? null;
  const selectedVendor = vendors.find((v) => v.id === vendorId) ?? null;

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
          {/* Ricerca asset — menu a tendina che si aggiorna a digitazione */}
          <div className="space-y-1.5">
            <Label>{t("investments.asset")}</Label>
            <div className="relative">
              <Input
                value={query}
                placeholder={t("investments.searchAsset")}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setAsset(null);
                }}
                autoComplete="off"
              />
              {query.trim() && !asset ? (
                <ul
                  // Scroll col dito su iOS dentro il Dialog: overscroll-contain
                  // evita lo scroll-chaining, touch-action/webkit abilitano il
                  // pan verticale (senza, la lista risultava bloccata).
                  className="absolute z-50 mt-1 w-full rounded-xl border border-border bg-popover text-popover-foreground shadow-soft-lg max-h-72 overflow-y-auto overscroll-contain"
                  style={{
                    WebkitOverflowScrolling: "touch",
                    touchAction: "pan-y",
                  }}
                >
                  {searching && results.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-muted-foreground">
                      {t("common.loading")}
                    </li>
                  ) : results.length === 0 ? (
                    <li className="px-3 py-2 text-sm text-muted-foreground">
                      {t("investments.noResults")}
                      <span className="mt-1 block text-xs">
                        {t("investments.noResultsIsinHint")}
                      </span>
                    </li>
                  ) : (
                    results.map((r) => (
                      // Stesso simbolo su più borse → chiave symbol@exchange.
                      <li key={`${r.symbol}@${r.exchange ?? ""}`}>
                        <button
                          type="button"
                          onClick={() => pickAsset(r)}
                          className="w-full text-left px-3 py-2.5 hover:bg-secondary/70 active:bg-secondary"
                        >
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium">
                              {r.name}
                            </span>
                            <span className="ml-auto flex shrink-0 items-center gap-1.5">
                              {r.price != null ? (
                                <span className="font-numeric text-sm font-semibold tabular-nums">
                                  {fmtPrice(r.price)}
                                </span>
                              ) : null}
                              {typeBadge(r.type) ? (
                                <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                  {typeBadge(r.type)}
                                </span>
                              ) : null}
                              {r.currency ? (
                                <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {r.currency}
                                </span>
                              ) : null}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground truncate">
                            {r.symbol}
                            {r.exchange ? ` · ${r.exchange}` : ""}
                            {r.isin ? ` · ${r.isin}` : ""}
                          </div>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              ) : null}
            </div>
          </div>

          {/* ISIN del titolo selezionato — abilita prezzo/grafico EU (justETF).
              Precompilato quando risolto in automatico; sempre modificabile. */}
          {asset ? (
            <div className="space-y-1.5">
              <Label>{t("investments.isinLabel")}</Label>
              <Input
                value={isinInput}
                placeholder={t("investments.isinPlaceholder")}
                onChange={(e) => applyIsin(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
              {resolvingIsin ? (
                <p className="text-xs text-muted-foreground">
                  {t("investments.isinResolving")}
                </p>
              ) : !asset.isin && !isUsExchange(asset.exchange) ? (
                <p className="text-xs text-muted-foreground">
                  {t("investments.isinEuHint")}
                </p>
              ) : null}
            </div>
          ) : null}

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

          {/* Quantità — sopra la Data */}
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
            {asset && asset.currency !== base ? (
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
              <Select value={accountId} onValueChange={setAccountId}>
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

          {sellExceeds ? (
            <p className="text-xs text-expense">
              {t("investments.sellExceeds", { owned })}
            </p>
          ) : null}

          {/* Categoria — Select + lente + "+" (come /movimenti) */}
          <div className="space-y-1.5">
            <Label>{t("nav.categories")}</Label>
            <div className="flex items-center gap-2">
              <Select
                value={categoryId ?? NONE}
                onValueChange={(v) => {
                  // "" = reset spurio di Radix quando il value (categoria
                  // appena creata col "+") non ha ancora un item → ignora.
                  if (!v) return;
                  setCategoryId(v === NONE ? null : v);
                }}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue>
                    {selectedCategory ? (
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            background: pickColor(
                              selectedCategory.id,
                              selectedCategory.color ?? undefined
                            ),
                          }}
                        />
                        {selectedCategory.name}
                      </span>
                    ) : (
                      "—"
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>—</SelectItem>
                  {categoriesForSide.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: pickColor(c.id, c.color ?? undefined) }}
                        />
                        {c.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <SearchPicker
                items={categorySearchItems}
                currentId={categoryId ?? ""}
                placeholder={t("txform.searchCategoryPlaceholder")}
                title={t("txform.searchCategoryTitle")}
                ariaLabel={t("txform.searchCategoryAria")}
                emptyText={t("txform.noCategoryMatch")}
                onSelect={(id) => setCategoryId(id)}
              />
              {onCreateCategory ? (
                <QuickCreateCategoryButton
                  kind={kindForSide}
                  categories={categories}
                  onCreateCategory={onCreateCategory}
                  onSelected={(c) => setCategoryId(c.id)}
                />
              ) : null}
            </div>
          </div>

          {/* Fornitore — Select + lente + "+" (come /movimenti) */}
          <div className="space-y-1.5">
            <Label>{t("nav.vendors")}</Label>
            <div className="flex items-center gap-2">
              <Select
                value={vendorId}
                onValueChange={(v) => {
                  // Come sopra: ignora il reset spurio "" di Radix.
                  if (v) setVendorId(v);
                }}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue>
                    {selectedVendor ? (
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            background: pickColor(
                              selectedVendor.id,
                              selectedVendor.color ?? undefined
                            ),
                          }}
                        />
                        {localizedVendorName(selectedVendor.name)}
                      </span>
                    ) : null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: pickColor(v.id, v.color ?? undefined) }}
                        />
                        {localizedVendorName(v.name)}
                        {v.isSystem ? (
                          <span className="ml-1 text-[10px] text-muted-foreground">
                            ({t("vendors.system")})
                          </span>
                        ) : null}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <SearchPicker
                items={vendorSearchItems}
                currentId={vendorId}
                placeholder={t("txform.searchVendorPlaceholder")}
                title={t("txform.searchVendorTitle")}
                ariaLabel={t("txform.searchVendorAria")}
                emptyText={t("txform.noVendorMatch")}
                onSelect={(id) => setVendorId(id)}
              />
              {onCreateVendor ? (
                <QuickCreateVendorButton
                  vendors={vendors}
                  onCreateVendor={onCreateVendor}
                  onSelected={(v) => setVendorId(v.id)}
                />
              ) : null}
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
