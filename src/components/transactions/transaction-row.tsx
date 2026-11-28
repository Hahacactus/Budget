"use client";

import * as React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  LineChart,
  MessageSquareText,
  Pencil,
  Trash2,
  Wallet,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Button,
  rowActionIconClass,
  rowActionsClass,
} from "@/components/ui/button";
import { cn, formatDate, formatMoney } from "@/lib/utils";
import { isPending } from "@/lib/analytics";
import { localizedVendorName } from "@/lib/seed";
import { useT } from "@/lib/i18n/locale-context";
import type { Account, Category, Transaction } from "@/lib/types";

interface TransactionRowProps {
  transaction: Transaction;
  /** Categoria della transazione (sotto-cat. o top-level). */
  category?: Category;
  /** Categoria padre, se `category` è una sotto-categoria. Quando presente,
   *  la riga mostra il percorso "Padre > Figlia" per evitare ambiguità con
   *  altre categorie omonime (es. "Animali > Vario" vs "Vario" top-level). */
  parentCategory?: Category;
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
  parentCategory,
  account,
  onToggle,
  onEdit,
  onDelete,
  compact = false,
  selectable = false,
  selected = false,
  onToggleSelect,
}: TransactionRowProps) {
  const t = useT();
  const isIncome = transaction.kind === "income";
  // Pianificato "in attesa" = pianificato con data ancora futura. Solo questi
  // mostrano il badge: un pianificato la cui data è arrivata conta come reale.
  const pending = isPending(transaction);
  // Movimento di cassa collegato a un'operazione di investimento: è read-only.
  // Non è selezionabile per il bulk-delete perché cancellarlo lascerebbe
  // orfana la corrispondente investment_transactions (P&L e saldo divergono).
  // Si elimina dalla sezione Investimenti, che rimuove entrambe le righe.
  const locked = !!transaction.investmentTxId;
  // In modalità selezione, click in qualunque punto della riga toggla la
  // selezione — molto più veloce di mirare al checkbox a sinistra. I bottoni
  // edit/delete e il checkbox stesso usano stopPropagation per non triggerare.
  const rowClickHandler =
    selectable && !locked && onToggleSelect ? onToggleSelect : undefined;
  const hasNotes = !!transaction.notes && transaction.notes.trim().length > 0;
  return (
    <div
      className={cn(
        "group relative flex items-start gap-3 rounded-2xl px-3 py-3 transition-colors duration-200",
        !selected && "hover:bg-secondary/50",
        transaction.checked && "opacity-70",
        selected && "bg-accent/40 ring-1 ring-primary/30 hover:bg-accent/55",
        rowClickHandler ? "cursor-pointer" : ""
      )}
      onClick={rowClickHandler}
      role={rowClickHandler ? "button" : undefined}
      aria-pressed={selectable ? selected : undefined}
    >
      {/* COLONNA SINISTRA: checkbox + icona kind (allineate in alto perché
          il contenuto centrale può andare su più righe). */}
      <div className="flex items-center gap-3 pt-0.5 shrink-0">
        {selectable ? (
          <Checkbox
            checked={selected}
            onCheckedChange={onToggleSelect}
            disabled={locked}
            aria-label={t("txrow.selectAria", { vendor: transaction.vendor || "" })}
            // Stop propagation: la riga ha già il click handler per selezionare.
            onClick={(e) => e.stopPropagation()}
          />
        ) : onToggle ? (
          <Checkbox
            checked={transaction.checked}
            onCheckedChange={onToggle}
            aria-label={
              transaction.checked
                ? t("txrow.markUnverified")
                : t("txrow.markVerified")
            }
          />
        ) : null}
        <div
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl shadow-inset",
            isIncome
              ? "bg-income-soft text-income-foreground"
              : "bg-expense-soft text-expense-foreground"
          )}
        >
          {isIncome ? (
            <ArrowUpRight className="h-5 w-5" strokeWidth={2.25} />
          ) : (
            <ArrowDownRight className="h-5 w-5" strokeWidth={2.25} />
          )}
        </div>
      </div>

      {/* CONTENUTO CENTRALE: vendor + amount in alto, meta sotto, note in fondo */}
      <div className="min-w-0 flex-1 space-y-1.5">
        {/* RIGA 1: vendor (sinistra, prominente) + amount (destra) */}
        <div className="flex items-start justify-between gap-3">
          {/* Due righe prima dei puntini: su un telefono stretto, o col testo
              di sistema grande, una riga sola lasciava «Ess…». */}
          <p className="min-w-0 text-sm font-semibold leading-tight line-clamp-2 break-words">
            {transaction.vendor ? (
              localizedVendorName(transaction.vendor)
            ) : (
              <span className="italic text-muted-foreground">
                {t("txrow.noVendor")}
              </span>
            )}
          </p>
          <p
            className={cn(
              "font-numeric text-base font-semibold leading-tight shrink-0",
              isIncome ? "text-income" : "text-expense"
            )}
          >
            {isIncome ? "+" : "−"}
            {formatMoney(transaction.amount)}
          </p>
        </div>

        {/* RIGA 2: categoria (con path padre→figlia) + conto + data */}
        <div className="flex items-center gap-2 flex-wrap">
          {pending ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-warn/60 bg-warn-soft/60 px-1.5 py-0.5 text-[11px] font-medium text-warn">
              <CalendarClock className="h-3 w-3" strokeWidth={2.5} />
              {t("txrow.plannedBadge")}
            </span>
          ) : null}
          {transaction.investmentTxId ? (
            <span
              className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary"
              title={t("investments.linkedNote")}
            >
              <LineChart className="h-3 w-3" strokeWidth={2.5} />
              {t("investments.badge")}
            </span>
          ) : null}
          {category ? (
            <CategoryChip
              category={category}
              parentCategory={parentCategory}
            />
          ) : (
            <span className="text-xs text-muted-foreground italic">
              {t("txrow.noCategory")}
            </span>
          )}
          {account ? (
            /* ⚠️ `max-w-full` + `truncate` sul nome NON sono cosmetici. In
               vista condivisa il nome del conto diventa «Principale · <chi>»,
               e senza un tetto la targhetta si allarga oltre la riga: siccome
               nell'app non esiste nessuna barriera globale contro lo
               scorrimento orizzontale, a scorrere finisce la PAGINA INTERA.
               Segnalato il 19 agosto. Vedi la regola 11 in CLAUDE.md. */
            <span
              className="inline-flex min-w-0 max-w-full items-start gap-1 rounded-md bg-secondary/40 pl-1.5 pr-2 py-0.5 text-[11px] font-medium leading-snug border-l-[3px]"
              style={{
                borderLeftColor: account.color,
                color: account.color,
              }}
              title={t("txrow.accountTitle", { name: account.name })}
            >
              <Wallet className="mt-px h-3 w-3 shrink-0" strokeWidth={2.5} />
              <span className="text-muted-foreground/80 mr-0.5 shrink-0">
                {t("txrow.accountLabel")}
              </span>
              <span className="min-w-0 line-clamp-2 [overflow-wrap:anywhere]">{account.name}</span>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground ml-auto">
            <CalendarDays className="h-3 w-3" strokeWidth={2} />
            {formatDate(transaction.date)}
          </span>
        </div>

        {/* RIGA 3: note prominenti su riga propria full-width — solo se presenti.
            L'icona quote + bg-soft le rende riconoscibili a colpo d'occhio anche
            in liste lunghe. */}
        {hasNotes ? (
          <div
            className={cn(
              "flex items-start gap-1.5 rounded-lg bg-secondary/40 px-2 py-1.5",
              "text-[12px] leading-snug text-foreground/90 italic"
            )}
            title={transaction.notes ?? undefined}
          >
            <MessageSquareText
              className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5"
              strokeWidth={2}
            />
            <span className="break-words">{transaction.notes}</span>
          </div>
        ) : null}

        {/* Modifica ed elimina: sempre visibili, in basso a destra del contenuto */}
        {!compact && (onEdit || onDelete) && !transaction.investmentTxId ? (
          <div
            className={cn("justify-end", rowActionsClass)}
            // Solo i bottoni fermano il click (sennò modifica/elimina
            // toggleremmo la selezione): questa fascia è larga quanto la riga,
            // e fermandolo tutta la metà bassa non selezionava.
            onClick={(e) => {
              if ((e.target as Element).closest("button")) e.stopPropagation();
            }}
          >
            {onEdit ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={onEdit}
                aria-label={t("common.edit")}
              >
                <Pencil className={rowActionIconClass} />
              </Button>
            ) : null}
            {onDelete ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-expense hover:bg-expense-soft"
                onClick={onDelete}
                aria-label={t("common.delete")}
              >
                <Trash2 className={rowActionIconClass} />
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Chip categoria che mostra "Padre > Figlia" quando c'è un padre, altrimenti
 *  solo il nome. Usa il colore della categoria figlia per il pallino, e il
 *  colore del padre (più tenue) per il chevron. */
function CategoryChip({
  category,
  parentCategory,
}: {
  category: Category;
  parentCategory?: Category;
}) {
  const childColor = category.color ?? "#94a3b8";
  const parentColor = parentCategory?.color ?? childColor;
  return (
    <span
      // Nome lungo: se padre e categoria non stanno su una riga, la categoria
      // (quella che conta) va a capo e prende la riga intera, fino a due
      // righe; il padre si accorcia sulla sua. Prima si troncavano tutti e
      // due a metà e non si leggeva nessuno (22 novembre).
      className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-snug"
      style={{
        borderColor: `${childColor}55`,
        color: childColor,
        background: `${childColor}10`,
      }}
      title={
        parentCategory
          ? `${parentCategory.name} > ${category.name}`
          : category.name
      }
    >
      {parentCategory ? (
        <>
          <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ background: childColor }}
            />
            <span
              className="line-clamp-1 [overflow-wrap:anywhere] font-normal opacity-75"
              style={{ color: parentColor }}
            >
              {parentCategory.name} ›
            </span>
          </span>
          <span className="min-w-0 line-clamp-2 [overflow-wrap:anywhere]">{category.name}</span>
        </>
      ) : (
        <span className="inline-flex min-w-0 max-w-full items-start gap-1.5">
          <span
            className="mt-[0.3rem] h-1.5 w-1.5 rounded-full shrink-0"
            style={{ background: childColor }}
          />
          <span className="min-w-0 line-clamp-2 [overflow-wrap:anywhere]">{category.name}</span>
        </span>
      )}
    </span>
  );
}

// React.memo: con una lista di 1000+ righe, ogni keystroke nella search
// rerendererebbe TUTTE le righe se non memo-izziamo. Il custom equality
// confronta solo i campi che davvero cambiano l'output visivo (la transaction
// stessa, l'id di category/account/parent, e gli stati di selezione). Riduce
// drasticamente il lag a parità di dataset.
export const TransactionRow = React.memo(TransactionRowImpl, (prev, next) => {
  return (
    prev.transaction === next.transaction &&
    prev.category?.id === next.category?.id &&
    prev.category?.color === next.category?.color &&
    prev.category?.name === next.category?.name &&
    prev.parentCategory?.id === next.parentCategory?.id &&
    prev.parentCategory?.color === next.parentCategory?.color &&
    prev.parentCategory?.name === next.parentCategory?.name &&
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
