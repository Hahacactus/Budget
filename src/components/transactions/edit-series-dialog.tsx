"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toaster";
import { pickColor } from "@/components/charts/colors";
import { isPending } from "@/lib/analytics";
import { useScopedStore } from "@/lib/groups/scope-context";
import { useT } from "@/lib/i18n/locale-context";
import {
  generateOccurrenceDates,
  MAX_OCCURRENCES,
  type RecurrenceFrequency,
} from "@/lib/recurrence";
import type { RecurringSeries } from "@/lib/recurring-series";
import { localizedVendorName } from "@/lib/seed";
import type { Category, TransactionBulkChanges } from "@/lib/types";
import { errorMessage, formatDate } from "@/lib/utils";

const NO_CATEGORY = "__nocat__";

// =============================================================================
// Modifica di un movimento ricorrente: informazioni + cadenza.
// =============================================================================
// Tutto agisce SOLO sulle occorrenze future — quelle già avvenute sono movimenti
// reali e riscriverli falsificherebbe lo storico.
//
// Due strade a seconda di cosa si tocca:
//  - solo le informazioni  → una bulkUpdate sulle righe future;
//  - anche la cadenza      → le righe future si cancellano e si rigenerano dalla
//    prossima data, mantenendo lo STESSO seriesId (resta un unico ricorrente).
// =============================================================================

export function EditSeriesDialog({
  series,
  onClose,
}: {
  series: RecurringSeries | null;
  onClose: () => void;
}) {
  const t = useT();
  const store = useScopedStore();
  const toast = useToast();

  const [amount, setAmount] = React.useState("");
  const [categoryId, setCategoryId] = React.useState<string>(NO_CATEGORY);
  const [vendorId, setVendorId] = React.useState<string>("");
  const [notes, setNotes] = React.useState("");
  /** null = sezione cadenza non toccata → le occorrenze future NON si rigenerano. */
  const [cadence, setCadence] = React.useState<{
    freq: RecurrenceFrequency;
    count: number;
  } | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Prefill a ogni apertura: qui si modifica qualcosa che esiste già, quindi i
  // campi devono partire dai valori attuali (non da "nessuna modifica").
  React.useEffect(() => {
    if (!series) return;
    setAmount(String(series.amount));
    setCategoryId(series.categoryId ?? NO_CATEGORY);
    setVendorId(series.vendorId ?? "");
    setNotes(series.notes ?? "");
    setCadence(null);
    setSaving(false);
  }, [series]);

  const futureItems = React.useMemo(
    () => (series ? series.items.filter((x) => isPending(x)) : []),
    [series]
  );

  const groupedCategories = React.useMemo(() => {
    const tops = store.categories.filter((c) => !c.parentId);
    const out: Array<{ category: Category; depth: number }> = [];
    for (const top of tops) {
      out.push({ category: top, depth: 0 });
      for (const child of store.categories.filter((c) => c.parentId === top.id))
        out.push({ category: child, depth: 1 });
    }
    return out;
  }, [store.categories]);

  const sortedVendors = React.useMemo(
    () =>
      store.vendors.slice().sort((a, b) => {
        if (a.isSystem !== b.isSystem) return a.isSystem ? 1 : -1;
        return a.name.localeCompare(b.name);
      }),
    [store.vendors]
  );

  const handleSave = async () => {
    if (!series || futureItems.length === 0) return;
    const parsedAmount = Number(amount.replace(",", "."));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      toast.error(t("common.saveFailed"), t("rec.amount"));
      return;
    }
    const nextCategoryId = categoryId === NO_CATEGORY ? null : categoryId;
    const vendorName = vendorId
      ? store.vendors.find((v) => v.id === vendorId)?.name ?? series.vendor
      : series.vendor;

    setSaving(true);
    try {
      const futureIds = futureItems.map((x) => x.id);
      if (cadence) {
        // Cadenza cambiata: si riparte dalla prima occorrenza ancora futura,
        // così l'appuntamento già fissato non si sposta sotto i piedi.
        const from = futureItems[0]!.date;
        const dates = generateOccurrenceDates(from, cadence.freq, cadence.count);
        await store.bulkDeleteTransactions(futureIds);
        const n = await store.bulkAddTransactions(
          dates.map((date) => ({
            date,
            kind: series.kind,
            accountId: series.accountId,
            categoryId: nextCategoryId,
            vendorId: vendorId || null,
            vendor: vendorName,
            amount: parsedAmount,
            notes,
            checked: false,
            planned: true,
            seriesId: series.id,
          }))
        );
        toast.success(t("rec.editSaved", { n }));
      } else {
        const changes: TransactionBulkChanges = {
          amount: parsedAmount,
          categoryId: nextCategoryId,
          notes,
        };
        if (vendorId) changes.vendorId = vendorId;
        const n = await store.bulkUpdateTransactions(futureIds, changes);
        toast.success(t("rec.editSaved", { n }));
      }
      onClose();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const stopped = !!series && futureItems.length === 0;
  const shownFreq = cadence?.freq ?? series?.frequency ?? "monthly";
  const shownCount = cadence?.count ?? futureItems.length;

  return (
    <Dialog open={!!series} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("rec.editTitle")}</DialogTitle>
          <DialogDescription>
            {stopped ? t("rec.editNoFuture") : t("rec.editHint")}
          </DialogDescription>
        </DialogHeader>

        {stopped ? (
          <div className="flex justify-end pt-2">
            <Button variant="outline" onClick={onClose}>
              {t("common.close")}
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("rec.editInfoSection")}
              </p>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("rec.amount")}</Label>
                <Input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="font-numeric"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("txform.category")}</Label>
                <Select
                  value={categoryId}
                  onValueChange={(v) => v && setCategoryId(v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_CATEGORY}>
                      {t("bulk.setNoCategory")}
                    </SelectItem>
                    {groupedCategories.map(({ category: c, depth }) => (
                      <SelectItem key={c.id} value={c.id}>
                        <span
                          className="flex items-center gap-2"
                          style={{ paddingLeft: depth * 14 }}
                        >
                          {depth > 0 ? (
                            <span className="text-xs text-muted-foreground">
                              ↳
                            </span>
                          ) : null}
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              background: pickColor(c.id, c.color ?? undefined),
                            }}
                          />
                          {c.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("txform.vendor")}</Label>
                <Select value={vendorId} onValueChange={(v) => v && setVendorId(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sortedVendors.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        <span className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              background: pickColor(v.id, v.color ?? undefined),
                            }}
                          />
                          {localizedVendorName(v.name)}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("common.notes")}</Label>
                <Textarea
                  rows={2}
                  value={notes}
                  placeholder={t("txform.notesPlaceholder")}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-border/60 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t("rec.editCadenceSection")}
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[10rem] flex-1 space-y-1.5">
                  <Label className="text-xs">{t("txform.repeat")}</Label>
                  <Select
                    value={shownFreq}
                    onValueChange={(v) =>
                      v &&
                      setCadence({
                        freq: v as RecurrenceFrequency,
                        count: shownCount,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">
                        {t("txform.freqWeekly")}
                      </SelectItem>
                      <SelectItem value="monthly">
                        {t("txform.freqMonthly")}
                      </SelectItem>
                      <SelectItem value="quarterly">
                        {t("txform.freqQuarterly")}
                      </SelectItem>
                      <SelectItem value="yearly">
                        {t("txform.freqYearly")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("rec.occurrencesCount")}</Label>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_OCCURRENCES}
                    value={shownCount}
                    onChange={(e) =>
                      setCadence({
                        freq: shownFreq,
                        count: Math.max(
                          1,
                          Math.min(
                            MAX_OCCURRENCES,
                            parseInt(e.target.value, 10) || 1
                          )
                        ),
                      })
                    }
                    className="w-28 font-numeric"
                  />
                </div>
              </div>
              {cadence ? (
                <p className="text-[11px] text-primary">
                  {t("rec.editCadenceHint", {
                    n: cadence.count,
                    from: formatDate(futureItems[0]!.date),
                  })}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={onClose} disabled={saving}>
                {t("common.cancel")}
              </Button>
              <Button onClick={handleSave} disabled={saving}>
                {t("common.save")}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
