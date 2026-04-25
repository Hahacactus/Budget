"use client";

import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Category, Transaction, TransactionKind } from "@/lib/types";

export interface TransactionFormValues {
  date: string;
  kind: TransactionKind;
  categoryId: string | null;
  vendor: string;
  amount: number;
  notes: string;
  checked: boolean;
  receiptImage?: string | null;
}

interface TransactionFormProps {
  initial?: Partial<TransactionFormValues> | Transaction;
  categories: Category[];
  onSubmit: (values: TransactionFormValues) => Promise<void> | void;
  onCancel?: () => void;
  submitLabel?: string;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

function defaults(
  initial?: Partial<TransactionFormValues> | Transaction
): TransactionFormValues {
  return {
    date: initial?.date ?? todayIso(),
    kind: (initial?.kind as TransactionKind) ?? "expense",
    categoryId: initial?.categoryId ?? null,
    vendor: initial?.vendor ?? "",
    amount: typeof initial?.amount === "number" ? initial.amount : 0,
    notes: initial?.notes ?? "",
    checked: initial?.checked ?? false,
    receiptImage: initial?.receiptImage ?? null,
  };
}

export function TransactionForm({
  initial,
  categories,
  onSubmit,
  onCancel,
  submitLabel = "Salva movimento",
}: TransactionFormProps) {
  const [values, setValues] = React.useState<TransactionFormValues>(() =>
    defaults(initial)
  );
  const [submitting, setSubmitting] = React.useState(false);

  const visibleCategories = categories.filter((c) => c.kind === values.kind);

  // Reset categoryId when kind changes if not compatible
  React.useEffect(() => {
    if (
      values.categoryId &&
      !visibleCategories.find((c) => c.id === values.categoryId)
    ) {
      setValues((v) => ({ ...v, categoryId: null }));
    }
  }, [values.kind, values.categoryId, visibleCategories]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.amount || values.amount <= 0) return;
    setSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Kind toggle — large, tactile */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary/70 p-1">
        <button
          type="button"
          onClick={() => setValues((v) => ({ ...v, kind: "expense" }))}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-all duration-200",
            values.kind === "expense"
              ? "bg-card shadow-soft text-expense-foreground"
              : "text-muted-foreground"
          )}
        >
          <ArrowDownRight className="h-4 w-4" />
          Uscita
        </button>
        <button
          type="button"
          onClick={() => setValues((v) => ({ ...v, kind: "income" }))}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-all duration-200",
            values.kind === "income"
              ? "bg-card shadow-soft text-income-foreground"
              : "text-muted-foreground"
          )}
        >
          <ArrowUpRight className="h-4 w-4" />
          Entrata
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="amount">Importo (EUR)</Label>
          <Input
            id="amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={values.amount === 0 ? "" : values.amount}
            onChange={(e) =>
              setValues((v) => ({
                ...v,
                amount: parseFloat(e.target.value) || 0,
              }))
            }
            placeholder="0,00"
            required
            className="font-numeric text-lg"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="date">Data</Label>
          <Input
            id="date"
            type="date"
            value={values.date}
            onChange={(e) =>
              setValues((v) => ({ ...v, date: e.target.value }))
            }
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Categoria</Label>
        <Select
          value={values.categoryId ?? ""}
          onValueChange={(val) =>
            setValues((v) => ({ ...v, categoryId: val || null }))
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="Seleziona categoria" />
          </SelectTrigger>
          <SelectContent>
            {visibleCategories.length === 0 ? (
              <div className="px-3 py-2 text-sm text-muted-foreground">
                Nessuna categoria disponibile
              </div>
            ) : (
              visibleCategories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: c.color ?? "currentColor" }}
                    />
                    {c.name}
                  </span>
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="vendor">Fornitore</Label>
        <Input
          id="vendor"
          type="text"
          value={values.vendor}
          onChange={(e) =>
            setValues((v) => ({ ...v, vendor: e.target.value }))
          }
          placeholder="es. Esselunga, Enel, Stipendio..."
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Note</Label>
        <Textarea
          id="notes"
          value={values.notes}
          onChange={(e) =>
            setValues((v) => ({ ...v, notes: e.target.value }))
          }
          placeholder="Aggiungi un dettaglio per ricordarti il contesto"
        />
      </div>

      <label className="flex items-center gap-3 rounded-xl bg-secondary/50 px-3 py-2.5 cursor-pointer">
        <Checkbox
          checked={values.checked}
          onCheckedChange={(c) =>
            setValues((v) => ({ ...v, checked: Boolean(c) }))
          }
        />
        <span className="text-sm">
          Verifica/Contabilizza questo movimento
        </span>
      </label>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Annulla
          </Button>
        ) : null}
        <Button type="submit" disabled={submitting} variant="default" size="lg">
          {submitting ? "Salvataggio..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
