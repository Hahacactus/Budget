"use client";

import * as React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Pencil,
  Trash2,
  Wallet,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDate, formatMoney } from "@/lib/utils";
import type { Account, Category, Transaction } from "@/lib/types";

interface TransactionRowProps {
  transaction: Transaction;
  category?: Category;
  /** Conto del movimento. Mostrato sempre come pallino + nome accanto al
   *  fornitore — l'utente ci ha chiesto visibilità immediata di quale conto
   *  ha generato il movimento (utile soprattutto in modalità Complessivo). */
  account?: Account;
  onToggle?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  compact?: boolean;
  /** Se true, mostra la checkbox di selezione bulk a sinistra (sostituisce il
   *  toggle "verificato"). */
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}

function TransactionRowImpl({
  transaction,
  category,
  account,
  onToggle,
  onEdit,
  onDelete,
  compact = false,
  selectable = false,
  selected = false,
  onToggleSelect,
}: TransactionRowProps) {
  const isIncome = transaction.kind === "income";
  // In modalità selezione, click in qualunque punto della riga toggla la
  // selezione — molto più veloce di mirare al checkbox a sinistra. I bottoni
  // edit/delete e il checkbox stesso usano stopPropagation per non triggerare.
  const rowClickHandler =
    selectable && onToggleSelect ? onToggleSelect : undefined;
  return (
    <div
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-200",
        "hover:bg-secondary/50",
        transaction.checked && "opacity-70",
        selected && "bg-accent/40 ring-1 ring-primary/30",
        rowClickHandler ? "cursor-pointer" : ""
      )}
      onClick={rowClickHandler}
      role={rowClickHandler ? "button" : undefined}
      aria-pressed={selectable ? selected : undefined}
    >
      {/* Modalità bulk-select prevale sul toggle "verificato": una sola
          checkbox a sinistra, sennò sarebbero due adiacenti e confondenti. */}
      {selectable ? (
        <Checkbox
          checked={selected}
          onCheckedChange={onToggleSelect}
          aria-label={`Seleziona movimento ${transaction.vendor || ""}`}
          // Stop propagation: la riga ha già il click handler per selezionare.
          // Senza stop, click sul checkbox triggerrebbe due volte (toggle off+on).
          onClick={(e) => e.stopPropagation()}
        />
      ) : onToggle ? (
        <Checkbox
          checked={transaction.checked}
          onCheckedChange={onToggle}
          aria-label={`Segna come ${transaction.checked ? "non verificato" : "verificato"}`}
        />
      ) : null}

      <div
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl shrink-0 shadow-inset",
          isIncome
            ? "bg-income-soft text-income-foreground"
            : "bg-expense-soft text-expense-foreground"
        )}
      >
        {isIncome ? (
          <ArrowUpRight className="h-4 w-4" strokeWidth={2.25} />
        ) : (
          <ArrowDownRight className="h-4 w-4" strokeWidth={2.25} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="truncate text-sm font-medium">
            {transaction.vendor || "Senza fornitore"}
          </p>
          {/* Categoria — pill bordata con pallino, nessun prefisso. */}
          {category ? (
            <Badge
              variant="outline"
              className="text-[10px] gap-1.5"
              style={
                category.color
                  ? {
                      borderColor: `${category.color}55`,
                      color: category.color,
                      background: `${category.color}10`,
                    }
                  : undefined
              }
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: category.color ?? "currentColor" }}
              />
              {category.name}
            </Badge>
          ) : null}
          {/* Conto — chip distinto: bordo SINISTRO grosso colorato + icona
              wallet + prefisso "Conto:". Sufficienti differenze visive (forma,
              icona, prefisso) da non confondersi con la categoria. */}
          {account ? (
            <span
              className="inline-flex items-center gap-1 rounded-md bg-secondary/40 pl-1.5 pr-2 py-0.5 text-[10px] font-medium border-l-[3px]"
              style={{
                borderLeftColor: account.color,
                color: account.color,
              }}
              title={`Conto: ${account.name}`}
            >
              <Wallet className="h-2.5 w-2.5" strokeWidth={2.5} />
              <span className="text-muted-foreground/80 mr-0.5">Conto:</span>
              <span>{account.name}</span>
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {formatDate(transaction.date)}
          {transaction.notes ? ` • ${transaction.notes}` : ""}
        </p>
      </div>

      <div className="text-right">
        <p
          className={cn(
            "font-numeric text-sm font-semibold",
            isIncome ? "text-income" : "text-expense"
          )}
        >
          {isIncome ? "+" : "−"}
          {formatMoney(transaction.amount)}
        </p>
        {!compact && (onEdit || onDelete) ? (
          <div
            className="mt-1 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
            // Bottoni d'azione non devono propagare il click sulla riga
            // (sennò modifica/elimina togglerebbe la selezione in selectMode).
            onClick={(e) => e.stopPropagation()}
          >
            {onEdit ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={onEdit}
                aria-label="Modifica"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            {onDelete ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-expense hover:bg-expense-soft"
                onClick={onDelete}
                aria-label="Elimina"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

// React.memo: con una lista di 1000+ righe, ogni keystroke nella search
// rerendererebbe TUTTE le righe se non memo-izziamo. Il custom equality
// confronta solo i campi che davvero cambiano l'output visivo (la transaction
// stessa, l'id di category/account, e gli stati di selezione). Riduce
// drasticamente il lag a parità di dataset.
export const TransactionRow = React.memo(TransactionRowImpl, (prev, next) => {
  return (
    prev.transaction === next.transaction &&
    prev.category?.id === next.category?.id &&
    prev.category?.color === next.category?.color &&
    prev.category?.name === next.category?.name &&
    prev.account?.id === next.account?.id &&
    prev.account?.color === next.account?.color &&
    prev.account?.name === next.account?.name &&
    prev.compact === next.compact &&
    prev.selectable === next.selectable &&
    prev.selected === next.selected &&
    // Le funzioni callback NON sono confrontate: assumiamo che il chiamante
    // le ridefinisca al render (vero) ma che il loro effetto sia sempre lo
    // stesso per la stessa transaction.id. Memoizzarle nel parent sarebbe
    // overkill per il caso d'uso.
    true
  );
});
