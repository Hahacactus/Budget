"use client";

import * as React from "react";
import {
  Wallet,
  Plus,
  Trash2,
  Pencil,
  Layers,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useToast } from "@/components/ui/toaster";
import { errorMessage, formatMoney, isCoarsePointer } from "@/lib/utils";
import { getCurrency } from "@/lib/i18n/runtime";
import { useT } from "@/lib/i18n/locale-context";
import type { Account } from "@/lib/types";
import { getAccountBalance, getBalanceHistory } from "@/lib/analytics";
import { BalanceSparkline } from "@/components/charts/balance-history-chart";

// Palette di colori suggeriti per i conti — coprono buona parte dello spettro
// senza confondersi tra loro. L'utente può comunque scegliere un hex custom.
const PALETTE = [
  "#3b82f6", // blu
  "#10b981", // verde
  "#f59e0b", // ambra
  "#ec4899", // rosa
  "#8b5cf6", // viola
  "#ef4444", // rosso
  "#06b6d4", // ciano
  "#84cc16", // lime
  "#f97316", // arancio
  "#6366f1", // indaco
];

interface FormState {
  name: string;
  color: string;
  initialBalance: number;
}

export default function AccountsPage() {
  const store = useStore();
  const { selectedAccountId, setSelectedAccountId } = useAccount();
  const [deleting, setDeleting] = React.useState<Account | null>(null);
  const [deleteBusy, setDeleteBusy] = React.useState(false);
  const deleteCancelRef = React.useRef<HTMLButtonElement>(null);
  const toast = useToast();
  const t = useT();

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Account | null>(null);
  const [form, setForm] = React.useState<FormState>({
    name: "",
    color: PALETTE[0],
    initialBalance: 0,
  });

  const initialBalances = React.useMemo(() => {
    const map = new Map<string, number>();
    store.accounts.forEach((a) => map.set(a.id, a.initialBalance));
    return map;
  }, [store.accounts]);

  // Storico degli ultimi 12 mesi, uno per conto più il complessivo. Tutto in un
  // memo solo: ogni serie scorre l'intero elenco dei movimenti, e su qualche
  // migliaio di righe rifarlo a ogni render si sente.
  const storici = React.useMemo(() => {
    const map = new Map<string, ReturnType<typeof getBalanceHistory>>();
    store.accounts.forEach((a) =>
      map.set(a.id, getBalanceHistory(store.transactions, initialBalances, a.id, 12))
    );
    return map;
  }, [store.accounts, store.transactions, initialBalances]);

  const storicoComplessivo = React.useMemo(
    () => getBalanceHistory(store.transactions, initialBalances, null, 12),
    [store.transactions, initialBalances]
  );

  const openNew = () => {
    setEditing(null);
    setForm({
      name: "",
      // Suggerisce un colore non già in uso (best effort, non strict)
      color:
        PALETTE.find(
          (c) => !store.accounts.some((a) => a.color.toLowerCase() === c)
        ) ?? PALETTE[0],
      initialBalance: 0,
    });
    setOpen(true);
  };

  const openEdit = (a: Account) => {
    setEditing(a);
    setForm({
      name: a.name,
      color: a.color,
      initialBalance: a.initialBalance,
    });
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return;
    try {
      if (editing) {
        await store.updateAccount({
          ...editing,
          name,
          color: form.color,
          initialBalance: form.initialBalance,
        });
        toast.success(t("accounts.updated"));
      } else {
        const created = await store.addAccount({
          name,
          color: form.color,
          initialBalance: form.initialBalance,
        });
        toast.success(t("accounts.created", { name: created.name }));
        // selezionalo come attivo, così l'utente vede subito il theming
        setSelectedAccountId(created.id);
      }
      setOpen(false);
    } catch (err) {
      toast.error(t("common.saveFailed"), errorMessage(err));
    }
  };

  const handleDelete = (a: Account) => {
    if (store.accounts.length <= 1) {
      toast.error(t("accounts.minOne"));
      return;
    }
    setDeleting(a);
  };

  // Il conto che eredita: lo stesso nominato nella finestra e passato allo
  // storage, così quello che si legge è quello che succede davvero.
  const heir = store.accounts.find((a) => a.id !== deleting?.id) ?? null;
  const deletingCount = deleting
    ? store.transactions.filter((x) => x.accountId === deleting.id).length
    : 0;

  const confirmDelete = async (moveTo: string | null) => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await store.deleteAccount(deleting.id, moveTo);
      // Se stavamo guardando il conto eliminato, torna a complessivo
      if (selectedAccountId === deleting.id) setSelectedAccountId(null);
      toast.success(t("accounts.deleted"));
      setDeleting(null);
    } catch (err) {
      toast.error(t("common.deleteFailed"), errorMessage(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t("accounts.title")}
        description={t("accounts.description")}
        actions={
          <Button data-tour="page-accounts-add" onClick={openNew}>
            <Plus className="h-4 w-4" />
            {t("accounts.new")}
          </Button>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {store.accounts.map((a) => {
          const balance = getAccountBalance(
            store.transactions,
            initialBalances,
            a.id
          );
          const txCount = store.transactions.filter(
            (t) => t.accountId === a.id
          ).length;
          const isActive = selectedAccountId === a.id;
          return (
            <Card
              key={a.id}
              className="relative overflow-hidden border-border/70"
            >
              {/* striscia colore in alto */}
              <div
                className="absolute inset-x-0 top-0 h-1.5"
                style={{ background: a.color }}
              />
              <CardContent className="p-5 pt-6">
                {/* `flex-wrap`: quando nome e targhetta non ci stanno in riga,
                    la targhetta scende sotto invece di rubare spazio al nome —
                        il nome si taglia solo se da solo supera la card. */}
                <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ background: a.color }}
                    />
                    <h3 className="text-base font-semibold truncate">
                      {a.name}
                    </h3>
                  </div>
                  {isActive ? (
                    <Badge variant="primary" className="gap-1 shrink-0">
                      <CheckCircle2 className="h-3 w-3" /> {t("accounts.active")}
                    </Badge>
                  ) : null}
                </div>
                {/* ⚠️ Non è una griglia a due colonne uguali: un importo
                    formattato è UNA parola sola (i separatori non spezzano),
                    quindi in mezza card di iPad usciva dalla sua colonna e si
                    stampava SOPRA il numero dei movimenti. Qui il conteggio
                    prende solo lo spazio che gli serve, il saldo si tiene il
                    resto, e se non bastasse il conteggio va a capo. */}
                <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      {t("accounts.balance")}
                    </p>
                    <p
                      className={`mt-0.5 font-numeric text-lg font-semibold break-words ${balance >= 0 ? "text-income" : "text-expense"}`}
                    >
                      {formatMoney(balance)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      {t("accounts.transactions")}
                    </p>
                    <p className="mt-0.5 font-numeric text-lg font-semibold">
                      {txCount}
                    </p>
                  </div>
                </div>
                {/* Un punto solo non disegna niente: succede sui conti senza
                    movimenti, e lì è meglio non mostrare il riquadro. */}
                {(storici.get(a.id)?.length ?? 0) >= 2 ? (
                  <div className="mt-3">
                    <BalanceSparkline
                      data={storici.get(a.id) ?? []}
                      color={a.color}
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {t("accounts.last12m")}
                    </p>
                  </div>
                ) : null}

                <div className="mt-3 text-xs text-muted-foreground">
                  {t("accounts.startingBalanceShort", {
                    x: formatMoney(a.initialBalance),
                  })}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {!isActive ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedAccountId(a.id)}
                    >
                      {t("accounts.view")}
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit(a)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {t("common.edit")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(a)}
                    disabled={store.accounts.length <= 1}
                    className="text-expense hover:bg-expense-soft hover:text-expense-foreground"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t("common.delete")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* card "Complessivo" visiva (non interattiva CRUD, solo info) */}
        <Card className="relative overflow-hidden border-dashed border-border/70 bg-secondary/40">
          <CardContent className="p-5 pt-6">
            {/* «Complessivo» è una parola NOSTRA e deve leggersi per intero:
                con la targhetta accanto restava «comples…». Stessa regola della
                card di un conto — a cedere la riga è la targhetta, non il nome.
                Distanza 6px e non 8: misurata, è quella che tiene tutto su una
                riga sull'iPad più largo e cede solo dove prima si tagliava. */}
            <div className="flex flex-wrap items-start justify-between gap-x-1.5 gap-y-1">
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="h-4 w-4 text-muted-foreground shrink-0" />
                <h3 className="text-base font-semibold truncate">
                  {t("accounts.overall")}
                </h3>
              </div>
              {selectedAccountId === null ? (
                <Badge variant="primary" className="gap-1 shrink-0">
                  <CheckCircle2 className="h-3 w-3" /> {t("accounts.active")}
                </Badge>
              ) : null}
            </div>
            <p className="mt-4 text-xs text-muted-foreground leading-relaxed">
              {t("accounts.overallDesc")}
            </p>
            <div className="mt-3">
              <p className="font-numeric text-lg font-semibold break-words">
                {formatMoney(
                  getAccountBalance(store.transactions, initialBalances, null)
                )}
              </p>
            </div>
            {storicoComplessivo.length >= 2 ? (
              <div className="mt-3">
                <BalanceSparkline data={storicoComplessivo} />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {t("accounts.last12m")}
                </p>
              </div>
            ) : null}
            {selectedAccountId !== null ? (
              <div className="mt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedAccountId(null)}
                >
                  {t("accounts.view")}
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {store.accounts.length === 1 ? (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-border/60 bg-card p-4 text-sm">
          <AlertCircle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
          <div className="text-muted-foreground">
            {t("accounts.singleHint")}
          </div>
        </div>
      ) : null}

      {/* Eliminazione: senza movimenti basta una conferma, con i movimenti si
          sceglie che fine fanno. Il focus parte da «Annulla»: Invio non deve
          eliminare niente. */}
      <Dialog
        open={deleting !== null}
        onOpenChange={(v) => {
          if (!v && !deleteBusy) setDeleting(null);
        }}
      >
        <DialogContent
          className="w-[calc(100%-2rem-env(safe-area-inset-left)-env(safe-area-inset-right))] max-w-sm rounded-2xl p-5"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            if (!isCoarsePointer()) deleteCancelRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle className="break-words pr-6 text-base leading-snug">
              {t("accounts.deleteTitle", { name: deleting?.name ?? "" })}
            </DialogTitle>
            <DialogDescription className="break-words">
              {deletingCount > 0
                ? t("accounts.deleteHas", {
                    n: deletingCount,
                    what: t(`common.transaction_${deletingCount === 1 ? "one" : "other"}`),
                    name: heir?.name ?? "",
                  })
                : t("accounts.deleteEmpty")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {deletingCount > 0 ? (
              <>
                <Button
                  variant="outline"
                  disabled={deleteBusy}
                  onClick={() => heir && void confirmDelete(heir.id)}
                >
                  {t("accounts.deleteMove")}
                </Button>
                <Button
                  variant="destructive"
                  disabled={deleteBusy}
                  onClick={() => void confirmDelete(null)}
                >
                  {t("accounts.deleteAll")}
                </Button>
              </>
            ) : (
              <Button
                variant="destructive"
                disabled={deleteBusy}
                onClick={() => heir && void confirmDelete(heir.id)}
              >
                {t("common.delete")}
              </Button>
            )}
            <Button
              ref={deleteCancelRef}
              variant="ghost"
              disabled={deleteBusy}
              onClick={() => setDeleting(null)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog per creare/modificare conto */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? t("accounts.editTitle") : t("accounts.new")}
            </DialogTitle>
            <DialogDescription>{t("accounts.dialogDesc")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">{t("accounts.name")}</Label>
              <Input
                id="name"
                data-tour="fill-name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder={t("accounts.namePlaceholder")}
                // Come negli altri moduli: sul telefono la tastiera non si
                // apre da sola, se no la finestra si apriva già schiacciata.
                autoFocus={!isCoarsePointer()}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t("accounts.color")}</Label>
              <div className="flex flex-wrap gap-2">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    // Il blu: il tutorial lo sceglie per il conto d'esempio.
                    data-tour={c === PALETTE[0] ? "fill-color" : undefined}
                    onClick={() => setForm((f) => ({ ...f, color: c }))}
                    className={`h-8 w-8 rounded-full border-2 transition-all ${
                      form.color.toLowerCase() === c.toLowerCase()
                        ? "border-foreground scale-110"
                        : "border-transparent hover:scale-105"
                    }`}
                    style={{ background: c }}
                    aria-label={t("txform.colorAria", { c })}
                  />
                ))}
                <input
                  type="color"
                  value={form.color}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, color: e.target.value }))
                  }
                  className="h-8 w-8 rounded-full border-2 border-border cursor-pointer overflow-hidden"
                  title={t("common.customColor")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="initialBalance">
                {t("accounts.startingBalanceLabel")} ({getCurrency()})
              </Label>
              <Input
                id="initialBalance"
                type="number"
                inputMode="decimal"
                step="0.01"
                value={form.initialBalance === 0 ? "" : form.initialBalance}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    initialBalance: parseFloat(e.target.value) || 0,
                  }))
                }
                placeholder="0,00"
                className="font-numeric"
              />
              <p className="text-xs text-muted-foreground">
                {t("accounts.startingHint")}
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" size="lg" data-tour="dialog-create">
                <Wallet className="h-4 w-4" />
                {editing ? t("accounts.update") : t("accounts.create")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
