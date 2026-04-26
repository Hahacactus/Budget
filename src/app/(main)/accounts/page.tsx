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
import { formatMoney } from "@/lib/utils";
import { PRIMARY_ACCOUNT_ID } from "@/lib/seed";
import type { Account } from "@/lib/types";
import { getAccountBalance } from "@/lib/analytics";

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
  const toast = useToast();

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
        toast.success("Conto aggiornato");
      } else {
        const created = await store.addAccount({
          name,
          color: form.color,
          initialBalance: form.initialBalance,
        });
        toast.success(`Conto «${created.name}» creato`);
        // selezionalo come attivo, così l'utente vede subito il theming
        setSelectedAccountId(created.id);
      }
      setOpen(false);
    } catch (err: any) {
      toast.error("Salvataggio non riuscito", String(err?.message ?? err));
    }
  };

  const handleDelete = async (a: Account) => {
    if (store.accounts.length <= 1) {
      toast.error("Devi avere almeno un conto");
      return;
    }
    if (
      !window.confirm(
        `Eliminare il conto «${a.name}»? I movimenti e budget verranno spostati sul primo conto rimanente.`
      )
    )
      return;
    try {
      await store.deleteAccount(a.id);
      // Se stavamo guardando il conto eliminato, torna a complessivo
      if (selectedAccountId === a.id) setSelectedAccountId(null);
      toast.success("Conto eliminato");
    } catch (err: any) {
      toast.error("Eliminazione non riuscita", String(err?.message ?? err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Gestisci conti"
        description="Crea conti familiari, dai a ognuno un colore identificativo e un saldo iniziale. Il colore tinge l'interfaccia quando il conto è selezionato."
        actions={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            Nuovo conto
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
          const isPrimary = a.id === PRIMARY_ACCOUNT_ID;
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
                <div className="flex items-start justify-between gap-2">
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
                    <Badge variant="primary" className="gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Attivo
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Saldo
                    </p>
                    <p
                      className={`mt-0.5 font-numeric text-lg font-semibold ${balance >= 0 ? "text-income" : "text-expense"}`}
                    >
                      {formatMoney(balance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Movimenti
                    </p>
                    <p className="mt-0.5 font-numeric text-lg font-semibold">
                      {txCount}
                    </p>
                  </div>
                </div>
                <div className="mt-3 text-xs text-muted-foreground">
                  Saldo iniziale {formatMoney(a.initialBalance)}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {!isActive ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedAccountId(a.id)}
                    >
                      Visualizza
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit(a)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Modifica
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(a)}
                    disabled={store.accounts.length <= 1}
                    className="text-expense hover:bg-expense-soft hover:text-expense-foreground"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isPrimary ? "Elimina" : "Elimina"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* card "Complessivo" visiva (non interattiva CRUD, solo info) */}
        <Card className="relative overflow-hidden border-dashed border-border/70 bg-secondary/40">
          <CardContent className="p-5 pt-6">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-base font-semibold truncate">
                  Complessivo
                </h3>
              </div>
              {selectedAccountId === null ? (
                <Badge variant="primary" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Attivo
                </Badge>
              ) : null}
            </div>
            <p className="mt-4 text-xs text-muted-foreground leading-relaxed">
              Vista aggregata di tutti i conti. Si attiva automaticamente
              quando vuoi vedere il quadro generale.
            </p>
            <div className="mt-3">
              <p className="font-numeric text-lg font-semibold">
                {formatMoney(
                  getAccountBalance(store.transactions, initialBalances, null)
                )}
              </p>
            </div>
            {selectedAccountId !== null ? (
              <div className="mt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedAccountId(null)}
                >
                  Visualizza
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
            Hai un solo conto. Crea un secondo conto (es. Risparmio,
            Spese comuni, Lavoro…) per vedere il theming dinamico in azione
            e separare i flussi.
          </div>
        </div>
      ) : null}

      {/* Dialog per creare/modificare conto */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Modifica conto" : "Nuovo conto"}
            </DialogTitle>
            <DialogDescription>
              Nome, colore identificativo e saldo iniziale. Il colore tinge
              l&apos;interfaccia quando il conto è selezionato.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="es. Risparmio, Conto comune, Lavoro…"
                autoFocus
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Colore</Label>
              <div className="flex flex-wrap gap-2">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, color: c }))}
                    className={`h-8 w-8 rounded-full border-2 transition-all ${
                      form.color.toLowerCase() === c.toLowerCase()
                        ? "border-foreground scale-110"
                        : "border-transparent hover:scale-105"
                    }`}
                    style={{ background: c }}
                    aria-label={`Colore ${c}`}
                  />
                ))}
                <input
                  type="color"
                  value={form.color}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, color: e.target.value }))
                  }
                  className="h-8 w-8 rounded-full border-2 border-border cursor-pointer overflow-hidden"
                  title="Colore personalizzato"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="initialBalance">Saldo iniziale (EUR)</Label>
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
                Il saldo a oggi è calcolato come: saldo iniziale +
                (entrate − uscite).
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Annulla
              </Button>
              <Button type="submit" size="lg">
                <Wallet className="h-4 w-4" />
                {editing ? "Aggiorna conto" : "Crea conto"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
