"use client";

import { ArrowDownRight, ArrowUpRight, Pencil, Trash2 } from "lucide-react";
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
}

export function TransactionRow({
  transaction,
  category,
  account,
  onToggle,
  onEdit,
  onDelete,
  compact = false,
}: TransactionRowProps) {
  const isIncome = transaction.kind === "income";
  return (
    <div
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-200",
        "hover:bg-secondary/50",
        transaction.checked && "opacity-70"
      )}
    >
      {onToggle ? (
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
          {/* Conto: sempre visibile come pallino + nome (badge piccolo). */}
          {account ? (
            <Badge
              variant="outline"
              className="text-[10px] gap-1.5"
              style={{
                borderColor: `${account.color}55`,
                color: account.color,
                background: `${account.color}10`,
              }}
              title={`Conto: ${account.name}`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: account.color }}
              />
              {account.name}
            </Badge>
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
          <div className="mt-1 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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
