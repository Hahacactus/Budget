"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Pencil,
  ArrowDownRight,
  ArrowUpRight,
  FolderKanban,
  CornerDownRight,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import type { Category } from "@/lib/types";
import { pickColor } from "@/components/charts/colors";

// -----------------------------------------------------------------------------
// Albero categorie: padre top-level + figlie indented sotto.
// -----------------------------------------------------------------------------

export function CategoriesTree({
  allCategories,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
  onEdit,
  onAddChild,
  onDelete,
}: {
  allCategories: Category[];
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onEdit: (c: Category) => void;
  onAddChild: (parent: Category) => void;
  onDelete: (c: Category) => void;
}) {
  // Tutto memoizzato su `allCategories`: senza useMemo questi array hanno una
  // nuova reference ad ogni render → useEffect downstream si rieseguirebbe
  // a vuoto e setState in loop bloccherebbe il rendering della pagina.
  const tops = React.useMemo(
    () => allCategories.filter((c) => !c.parentId),
    [allCategories]
  );
  const visibleIds = React.useMemo(
    () => new Set(allCategories.map((c) => c.id)),
    [allCategories]
  );
  const orphans = React.useMemo(
    () =>
      allCategories.filter((c) => c.parentId && !visibleIds.has(c.parentId)),
    [allCategories, visibleIds]
  );
  // Stringa stabile degli id dei padri con figli: cambia SOLO quando la lista
  // davvero cambia, così l'effect downstream non si attiva inutilmente.
  const parentsWithChildrenKey = React.useMemo(() => {
    const ids: string[] = [];
    for (const p of tops) {
      if (allCategories.some((c) => c.parentId === p.id)) ids.push(p.id);
    }
    return ids.sort().join("|");
  }, [tops, allCategories]);
  const parentsWithChildren = React.useMemo(
    () => (parentsWithChildrenKey ? parentsWithChildrenKey.split("|") : []),
    [parentsWithChildrenKey]
  );

  // Stato espansione padri: di default APERTO (l'utente ha chiesto visibilità).
  // Init lazy così non ricreiamo il Set ad ogni render.
  const [expanded, setExpanded] = React.useState<Set<string>>(
    () => new Set(parentsWithChildren)
  );
  // Quando appare un nuovo padre con figli (es. dopo aver creato la prima
  // sotto-cat), lo aggiungiamo all'expanded. Restituiamo `prev` se non c'è
  // nulla di nuovo, sennò React triggera un re-render anche per Set identici.
  React.useEffect(() => {
    setExpanded((prev) => {
      let added = false;
      const next = new Set(prev);
      for (const id of parentsWithChildren) {
        if (!next.has(id)) {
          next.add(id);
          added = true;
        }
      }
      return added ? next : prev;
    });
  }, [parentsWithChildren]);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (allCategories.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="Nessuna categoria"
        description="Aggiungi una categoria manualmente oppure importa un file Excel/CSV."
      />
    );
  }

  return (
    <div className="space-y-3">
      {tops.map((parent) => {
        const children = allCategories.filter((c) => c.parentId === parent.id);
        const hasChildren = children.length > 0;
        const isOpen = expanded.has(parent.id);
        return (
          <div
            key={parent.id}
            className="rounded-2xl border border-border/60 bg-card shadow-soft overflow-hidden"
          >
            <CategoryRow
              category={parent}
              isParent={hasChildren}
              childCount={children.length}
              expanded={isOpen}
              onToggle={hasChildren ? () => toggle(parent.id) : undefined}
              onEdit={() => onEdit(parent)}
              onAddChild={() => onAddChild(parent)}
              onDelete={() => onDelete(parent)}
              selectable={selectionMode}
              selected={!!selectedIds?.has(parent.id)}
              onToggleSelect={
                onToggleSelect ? () => onToggleSelect(parent.id) : undefined
              }
            />
            {hasChildren && isOpen ? (
              <div className="border-t border-border/60 bg-secondary/30 divide-y divide-border/60">
                {children.map((child) => (
                  <CategoryRow
                    key={child.id}
                    category={child}
                    isChild
                    onEdit={() => onEdit(child)}
                    onDelete={() => onDelete(child)}
                    selectable={selectionMode}
                    selected={!!selectedIds?.has(child.id)}
                    onToggleSelect={
                      onToggleSelect ? () => onToggleSelect(child.id) : undefined
                    }
                  />
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
      {/* Orfani: visualizzati come top-level, l'utente saprà che è anomalo. */}
      {orphans.map((c) => (
        <div
          key={c.id}
          className="rounded-2xl border border-border/60 bg-card shadow-soft overflow-hidden"
        >
          <CategoryRow
            category={c}
            onEdit={() => onEdit(c)}
            onDelete={() => onDelete(c)}
            selectable={selectionMode}
            selected={!!selectedIds?.has(c.id)}
            onToggleSelect={
              onToggleSelect ? () => onToggleSelect(c.id) : undefined
            }
          />
        </div>
      ))}
    </div>
  );
}

function CategoryRow({
  category,
  isParent,
  isChild,
  childCount,
  expanded,
  onToggle,
  onEdit,
  onAddChild,
  onDelete,
  selectable = false,
  selected = false,
  onToggleSelect,
}: {
  category: Category;
  isParent?: boolean;
  isChild?: boolean;
  childCount?: number;
  expanded?: boolean;
  onToggle?: () => void;
  onEdit: () => void;
  onAddChild?: () => void;
  onDelete: () => void;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}) {
  const c = category;
  // Determinazione del comportamento click sulla riga:
  // - In selectionMode: tutta la riga è "select-toggle" (più veloce per
  //   selezione rapida — l'utente non deve mirare al checkbox).
  // - Altrimenti, se la riga è padre con figli: la riga toggla l'accordion.
  // - Altrimenti: niente click sulla riga (le azioni sono i bottoni a dx).
  const rowClickHandler = selectable && onToggleSelect
    ? onToggleSelect
    : (!selectable && onToggle ? onToggle : undefined);
  const rowIsClickable = !!rowClickHandler;
  return (
    <div
      className={`group flex items-center gap-3 px-3 ${isChild ? "py-2 pl-10" : "py-3"} ${rowIsClickable ? "cursor-pointer hover:bg-secondary/40 transition-colors" : ""} ${selected ? "bg-accent/40 ring-1 ring-primary/30 rounded-lg" : ""}`}
      onClick={rowClickHandler}
      role={rowIsClickable ? "button" : undefined}
      aria-pressed={selectable ? selected : undefined}
      aria-expanded={!selectable && onToggle ? expanded : undefined}
    >
      {/* Checkbox di selezione bulk — visibile solo in selectionMode */}
      {selectable && onToggleSelect ? (
        <Checkbox
          checked={selected}
          onCheckedChange={onToggleSelect}
          aria-label={`Seleziona ${c.name}`}
          onClick={(e) => e.stopPropagation()}
        />
      ) : null}
      {/* Chevron solo per padri con figli */}
      {onToggle ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary shrink-0 -ml-1"
          aria-label={expanded ? "Comprimi sotto-categorie" : "Espandi sotto-categorie"}
        >
          {expanded ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </button>
      ) : null}
      {isChild ? (
        <CornerDownRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 -ml-6" />
      ) : null}
      <div
        className={`flex items-center justify-center rounded-xl text-white ${isChild ? "h-8 w-8" : "h-10 w-10"}`}
        style={{ background: c.color ?? pickColor(c.name) }}
      >
        {c.kind === "income" ? (
          <ArrowUpRight
            className={isChild ? "h-3.5 w-3.5" : "h-4 w-4"}
            strokeWidth={2.5}
          />
        ) : (
          <ArrowDownRight
            className={isChild ? "h-3.5 w-3.5" : "h-4 w-4"}
            strokeWidth={2.5}
          />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium">{c.name}</p>
          {childCount && childCount > 0 ? (
            <Badge variant="outline" className="shrink-0">
              {childCount}{" "}
              {childCount === 1 ? "sotto-cat." : "sotto-cat."}
            </Badge>
          ) : null}
        </div>
        <p className="text-[11px] text-muted-foreground">
          {c.kind === "income" ? "Entrata" : "Uscita"}
          {isParent ? " · padre" : isChild ? " · sotto-categoria" : ""}
        </p>
      </div>
      <div
        className="flex md:opacity-0 md:group-hover:opacity-100 transition-opacity"
        // I bottoni d'azione non devono propagare il click sulla riga
        // (sennò aggiungere/modificare/cancellare aprirebbe/chiuderebbe l'accordion)
        onClick={(e) => e.stopPropagation()}
      >
        {onAddChild ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onAddChild}
            aria-label="Aggiungi sotto-categoria"
            title="Aggiungi sotto-categoria"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={onEdit}
          aria-label="Modifica"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-expense"
          onClick={onDelete}
          aria-label="Elimina"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
