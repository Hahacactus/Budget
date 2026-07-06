"use client";

import * as React from "react";
import { Loader2, Users, Plus, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { cn, formatMoney, formatDate } from "@/lib/utils";
import {
  fetchGroupSharedData,
  type GroupSharedData,
  type SharedAccount,
} from "@/lib/groups/shared-data";
import {
  listEditableAccountIds,
  listAccountCategories,
  addSharedTransaction,
  deleteSharedTransaction,
} from "@/lib/groups/shared-edit";
import type { Category } from "@/lib/types";

/** Vista combinata: conti/movimenti/portafogli che gli altri membri condividono
 *  (con etichetta proprietario). Sui conti con permesso 'edit' posso aggiungere
 *  ed eliminare movimenti. */
export function GroupView({ groupId }: { groupId: string }) {
  const t = useT();
  const toast = useToast();
  const [data, setData] = React.useState<GroupSharedData | null>(null);
  const [editableIds, setEditableIds] = React.useState<Set<string>>(new Set());
  const [loading, setLoading] = React.useState(true);
  const [addFor, setAddFor] = React.useState<SharedAccount | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const [d, ids] = await Promise.all([
        fetchGroupSharedData(groupId),
        listEditableAccountIds(groupId),
      ]);
      setData(d);
      setEditableIds(new Set(ids));
    } catch (e) {
      toast.error(t("family.loadError"), String((e as Error)?.message ?? e));
    } finally {
      setLoading(false);
    }
  }, [groupId, t, toast]);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  const catById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const c of data?.categories ?? []) m.set(c.id, c.name);
    return m;
  }, [data]);
  const venById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const v of data?.vendors ?? []) m.set(v.id, v.name);
    return m;
  }, [data]);

  const shortOwner = (label: string) => label.split("@")[0];

  const handleDelete = async (txId: string) => {
    if (!window.confirm(t("family.confirmDeleteMovement"))) return;
    try {
      await deleteSharedTransaction(groupId, txId);
      await refresh();
    } catch (e) {
      toast.error(t("common.saveFailed"), String((e as Error)?.message ?? e));
    }
  };

  const editableAccounts = (data?.accounts ?? []).filter((s) =>
    editableIds.has(s.account.id)
  );
  const isEmpty =
    !!data &&
    data.accounts.length === 0 &&
    data.transactions.length === 0 &&
    data.portfolios.length === 0;

  return (
    <Card>
      <CardContent className="p-5 md:p-6">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">{t("family.groupViewTitle")}</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("family.groupViewDesc")}
        </p>

        {loading ? (
          <div className="mt-4 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : isEmpty ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {t("family.groupViewEmpty")}
          </p>
        ) : (
          <>
            {/* Conti condivisi */}
            {data!.accounts.length > 0 ? (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("family.sharedAccounts")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {data!.accounts.map((s) => (
                    <span
                      key={s.account.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-2.5 py-1 text-xs"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: s.account.color }}
                      />
                      <span className="font-medium">{s.account.name}</span>
                      <span className="text-muted-foreground">
                        · {shortOwner(s.ownerLabel)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Aggiungi movimento (conti con permesso modifica) */}
            {editableAccounts.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {editableAccounts.map((s) => (
                  <Button
                    key={s.account.id}
                    size="sm"
                    variant="outline"
                    onClick={() => setAddFor(s)}
                  >
                    <Plus className="h-4 w-4" />
                    {s.account.name}
                  </Button>
                ))}
              </div>
            ) : null}

            {/* Portafogli condivisi */}
            {data!.portfolios.length > 0 ? (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("family.sharedPortfolios")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {data!.portfolios.map((s) => (
                    <span
                      key={s.portfolio.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-2.5 py-1 text-xs"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: s.portfolio.color ?? "var(--primary)" }}
                      />
                      <span className="font-medium">{s.portfolio.name}</span>
                      <span className="text-muted-foreground">
                        · {shortOwner(s.ownerLabel)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Movimenti condivisi (recenti) */}
            {data!.transactions.length > 0 ? (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("family.sharedMovements")}
                </p>
                <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                  {data!.transactions.slice(0, 60).map((s) => (
                    <li key={s.tx.id} className="flex items-center gap-2 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {(s.tx.vendorId && venById.get(s.tx.vendorId)) ||
                            s.tx.vendor ||
                            (s.tx.categoryId && catById.get(s.tx.categoryId)) ||
                            t("family.movement")}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span>{formatDate(s.tx.date)}</span>
                          {s.tx.categoryId && catById.get(s.tx.categoryId) ? (
                            <span className="truncate">
                              · {catById.get(s.tx.categoryId)}
                            </span>
                          ) : null}
                          <Badge variant="outline" className="ml-1 text-[10px]">
                            {shortOwner(s.ownerLabel)}
                          </Badge>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "font-numeric text-sm font-semibold tabular-nums",
                          s.tx.kind === "income" ? "text-income" : "text-expense"
                        )}
                      >
                        {s.tx.kind === "income" ? "+" : "−"}
                        {formatMoney(s.tx.amount)}
                      </span>
                      {editableIds.has(s.tx.accountId) ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          title={t("family.deleteMovement")}
                          onClick={() => handleDelete(s.tx.id)}
                        >
                          <Trash2 className="h-4 w-4 text-expense" />
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </CardContent>

      <AddSharedTxDialog
        groupId={groupId}
        shared={addFor}
        onClose={() => setAddFor(null)}
        onSaved={refresh}
      />
    </Card>
  );
}

const todayIso = () => new Date().toISOString().slice(0, 10);

function AddSharedTxDialog({
  groupId,
  shared,
  onClose,
  onSaved,
}: {
  groupId: string;
  shared: SharedAccount | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const t = useT();
  const toast = useToast();
  const [kind, setKind] = React.useState<"income" | "expense">("expense");
  const [amount, setAmount] = React.useState("");
  const [date, setDate] = React.useState(todayIso());
  const [categoryId, setCategoryId] = React.useState<string>("__none__");
  const [notes, setNotes] = React.useState("");
  const [cats, setCats] = React.useState<Category[]>([]);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!shared) return;
    setKind("expense");
    setAmount("");
    setDate(todayIso());
    setCategoryId("__none__");
    setNotes("");
    listAccountCategories(groupId, shared.account.id)
      .then(setCats)
      .catch(() => setCats([]));
  }, [shared, groupId]);

  const catsForKind = cats.filter((c) => c.kind === kind);

  const save = async () => {
    if (!shared) return;
    const amt = Number(amount);
    if (!(amt > 0)) return;
    setBusy(true);
    try {
      await addSharedTransaction(groupId, {
        accountId: shared.account.id,
        kind,
        amount: amt,
        date,
        categoryId: categoryId === "__none__" ? null : categoryId,
        notes: notes.trim() || null,
      });
      toast.success(t("family.movementAdded"));
      await onSaved();
      onClose();
    } catch (e) {
      toast.error(t("common.saveFailed"), String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!shared} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("family.addMovementTo")} {shared?.account.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={kind === "expense" ? "default" : "outline"}
              onClick={() => setKind("expense")}
            >
              {t("common.typeExpense")}
            </Button>
            <Button
              type="button"
              variant={kind === "income" ? "default" : "outline"}
              onClick={() => setKind("income")}
            >
              {t("common.typeIncome")}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label>{t("txform.amount")}</Label>
              <Input
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("txform.date")}</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t("nav.categories")}</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">—</SelectItem>
                {catsForKind.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t("common.notes")}</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} disabled={busy || !(Number(amount) > 0)}>
              {t("common.save")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
