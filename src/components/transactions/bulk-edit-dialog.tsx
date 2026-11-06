"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStore } from "@/lib/store";
import { pickColor } from "@/components/charts/colors";
import { localizedVendorName } from "@/lib/seed";
import { byName } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import type { Category } from "@/lib/types";

const NO_CHANGE = "__nochange__";
const SET_NO_CATEGORY = "__nocat__";

export function BulkEditDialog({
  open,
  onOpenChange,
  count,
  accounts,
  categories,
  vendors,
  onApply,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  count: number;
  accounts: ReturnType<typeof useStore>["accounts"];
  categories: ReturnType<typeof useStore>["categories"];
  vendors: ReturnType<typeof useStore>["vendors"];
  onApply: (changes: {
    categoryId?: string | null;
    vendorId?: string;
    accountId?: string;
    checked?: boolean;
  }) => Promise<void>;
}) {
  const t = useT();
  const [categoryId, setCategoryId] = React.useState<string>(NO_CHANGE);
  const [vendorId, setVendorId] = React.useState<string>(NO_CHANGE);
  const [accountId, setAccountId] = React.useState<string>(NO_CHANGE);
  const [checked, setChecked] = React.useState<string>(NO_CHANGE);

  // Reset quando si apre/chiude
  React.useEffect(() => {
    if (open) {
      setCategoryId(NO_CHANGE);
      setVendorId(NO_CHANGE);
      setAccountId(NO_CHANGE);
      setChecked(NO_CHANGE);
    }
  }, [open]);

  const sortedVendors = React.useMemo(() => {
    const list = vendors.slice();
    list.sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return byName(a, b);
    });
    return list;
  }, [vendors]);

  const groupedCategories = React.useMemo(() => {
    const sorted = categories.slice().sort(byName);
    // Figlia senza padre in elenco: fra i padri, al suo posto (sennò spariva).
    const ids = new Set(sorted.map((c) => c.id));
    const tops = sorted.filter((c) => !c.parentId || !ids.has(c.parentId));
    const result: Array<{ category: Category; depth: number }> = [];
    for (const top of tops) {
      result.push({ category: top, depth: 0 });
      const children = sorted.filter((c) => c.parentId === top.id);
      for (const child of children) result.push({ category: child, depth: 1 });
    }
    return result;
  }, [categories]);

  const handleApply = async () => {
    const changes: Parameters<typeof onApply>[0] = {};
    if (categoryId !== NO_CHANGE) {
      changes.categoryId = categoryId === SET_NO_CATEGORY ? null : categoryId;
    }
    if (vendorId !== NO_CHANGE) changes.vendorId = vendorId;
    if (accountId !== NO_CHANGE) changes.accountId = accountId;
    if (checked !== NO_CHANGE) changes.checked = checked === "true";
    await onApply(changes);
  };

  const hasChanges =
    categoryId !== NO_CHANGE ||
    vendorId !== NO_CHANGE ||
    accountId !== NO_CHANGE ||
    checked !== NO_CHANGE;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("bulk.title", { count })}</DialogTitle>
          <DialogDescription>{t("bulk.desc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium mb-1.5">{t("txform.category")}</p>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>{t("bulk.noChange")}</SelectItem>
                <SelectItem value={SET_NO_CATEGORY}>
                  {t("bulk.setNoCategory")}
                </SelectItem>
                {groupedCategories.map(({ category: c, depth }) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span
                      className="flex items-center gap-2"
                      style={{ paddingLeft: depth * 14 }}
                    >
                      {depth > 0 ? (
                        <span className="text-muted-foreground text-xs">↳</span>
                      ) : null}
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
          </div>
          <div>
            <p className="text-xs font-medium mb-1.5">{t("txform.vendor")}</p>
            <Select value={vendorId} onValueChange={setVendorId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>{t("bulk.noChange")}</SelectItem>
                {sortedVendors.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: pickColor(v.id, v.color ?? undefined) }}
                      />
                      {localizedVendorName(v.name)}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-xs font-medium mb-1.5">{t("txform.account")}</p>
            <Select value={accountId} onValueChange={setAccountId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>{t("bulk.noChange")}</SelectItem>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: a.color }}
                      />
                      {a.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-xs font-medium mb-1.5">
              {t("bulk.verifiedStatus")}
            </p>
            <Select value={checked} onValueChange={setChecked}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>{t("bulk.noChange")}</SelectItem>
                <SelectItem value="true">{t("bulk.markVerified")}</SelectItem>
                <SelectItem value="false">{t("bulk.markPending")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleApply} disabled={!hasChanges}>
            {t("bulk.apply", { count })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
