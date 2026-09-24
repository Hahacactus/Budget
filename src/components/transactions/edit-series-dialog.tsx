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
import { useStore } from "@/lib/store";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useT } from "@/lib/i18n/locale-context";
import type { RecurrenceFrequency } from "@/lib/recurrence";
import { localizedVendorName } from "@/lib/seed";
import type { Category, RecurringRule } from "@/lib/types";
import { errorMessage } from "@/lib/utils";

const NO_CATEGORY = "__nocat__";
const NO_END = "__noend__";

// =============================================================================
// Modifica di un movimento ricorrente.
// =============================================================================
// Si modifica la REGOLA, quindi la modifica vale per i movimenti che devono
// ancora nascere. Quelli già creati non si toccano: sono spese realmente
// avvenute con quei valori, riscriverle falsificherebbe lo storico.
// =============================================================================

export function EditRuleDialog({
  rule,
  onClose,
}: {
  rule: RecurringRule | null;
  onClose: () => void;
}) {
  const t = useT();
  // Una regola MIA si sceglie fra i miei elenchi (lo store non filtrato); una
  // sul conto di un altro membro fra le SUE categorie e i SUOI fornitori, e si
  // salva sul suo conto.
  const store = useStore();
  const share = useSharedScope();
  const toast = useToast();
  const theirs =
    !!rule && !store.recurringRules.some((r) => r.id === rule.id);
  const picks = rule ? share.pickablesByEditableAccount.get(rule.accountId) : undefined;
  const categories = React.useMemo(
    () => (theirs ? picks?.categories ?? [] : store.categories),
    [theirs, picks, store.categories]
  );
  const vendors = React.useMemo(
    () => (theirs ? picks?.vendors ?? [] : store.vendors),
    [theirs, picks, store.vendors]
  );

  const [amount, setAmount] = React.useState("");
  const [categoryId, setCategoryId] = React.useState<string>(NO_CATEGORY);
  const [vendorId, setVendorId] = React.useState<string>("");
  const [notes, setNotes] = React.useState("");
  const [frequency, setFrequency] =
    React.useState<RecurrenceFrequency>("monthly");
  const [endMode, setEndMode] = React.useState<string>(NO_END);
  const [endDate, setEndDate] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!rule) return;
    setAmount(String(rule.amount));
    setCategoryId(rule.categoryId ?? NO_CATEGORY);
    setVendorId(rule.vendorId ?? "");
    setNotes(rule.notes ?? "");
    setFrequency(rule.frequency);
    setEndMode(rule.endDate ? "until" : NO_END);
    setEndDate(rule.endDate ?? "");
    setSaving(false);
  }, [rule]);

  const groupedCategories = React.useMemo(() => {
    const tops = categories.filter((c) => !c.parentId);
    const out: Array<{ category: Category; depth: number }> = [];
    for (const top of tops) {
      out.push({ category: top, depth: 0 });
      for (const child of categories.filter((c) => c.parentId === top.id))
        out.push({ category: child, depth: 1 });
    }
    return out;
  }, [categories]);

  const sortedVendors = React.useMemo(
    () =>
      vendors.slice().sort((a, b) => {
        if (a.isSystem !== b.isSystem) return a.isSystem ? 1 : -1;
        return a.name.localeCompare(b.name);
      }),
    [vendors]
  );

  const handleSave = async () => {
    if (!rule) return;
    const parsedAmount = Number(amount.replace(",", "."));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      toast.error(t("common.saveFailed"), t("rec.amount"));
      return;
    }
    setSaving(true);
    try {
      const next: RecurringRule = {
        ...rule,
        amount: parsedAmount,
        categoryId: categoryId === NO_CATEGORY ? null : categoryId,
        vendorId: vendorId || null,
        vendor: vendorId
          ? vendors.find((v) => v.id === vendorId)?.name ?? rule.vendor
          : rule.vendor,
        notes,
        frequency,
        endDate: endMode === "until" && endDate ? endDate : null,
      };
      if (theirs) await share.updateSharedRule(next);
      else await store.updateRecurringRule(next);
      toast.success(t("rec.editSaved"));
      onClose();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!rule} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("rec.editTitle")}</DialogTitle>
          <DialogDescription>{t("rec.editHint")}</DialogDescription>
        </DialogHeader>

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
            <Select value={categoryId} onValueChange={(v) => v && setCategoryId(v)}>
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
                        <span className="text-xs text-muted-foreground">↳</span>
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
          <div className="space-y-1.5">
            <Label className="text-xs">{t("txform.repeat")}</Label>
            <Select
              value={frequency}
              onValueChange={(v) => v && setFrequency(v as RecurrenceFrequency)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="weekly">{t("txform.freqWeekly")}</SelectItem>
                <SelectItem value="monthly">{t("txform.freqMonthly")}</SelectItem>
                <SelectItem value="quarterly">
                  {t("txform.freqQuarterly")}
                </SelectItem>
                <SelectItem value="yearly">{t("txform.freqYearly")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t("txform.endMode")}</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={endMode} onValueChange={(v) => v && setEndMode(v)}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_END}>{t("txform.endNever")}</SelectItem>
                  <SelectItem value="until">{t("txform.endUntil")}</SelectItem>
                </SelectContent>
              </Select>
              {endMode === "until" ? (
                <Input
                  type="date"
                  value={endDate}
                  min={rule?.startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="flex-1"
                />
              ) : null}
            </div>
          </div>
          {/* La data di partenza è l'ancora della cadenza: cambiarla sposterebbe
              anche le occorrenze già create. Si mostra, non si modifica. */}
          <p className="text-[11px] text-muted-foreground">
            {t("rec.startedOn", { date: rule?.startDate ?? "" })}
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {t("common.save")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
