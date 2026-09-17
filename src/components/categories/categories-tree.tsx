"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Pencil,
  FolderKanban,
  CornerDownRight,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import {
  Button,
  rowActionIconClass,
  rowActionsClass,
} from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import type { Category } from "@/lib/types";
import { EntityIcon } from "@/components/ui/entity-icon";
import { useT } from "@/lib/i18n/locale-context";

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
  const t = useT();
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
        title={t("categories.emptyTreeTitle")}
        description={t("categories.emptyTreeDesc")}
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
  const t = useT();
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
      className={`group flex items-center gap-3 px-3 ${isChild ? "py-2 pl-10" : "py-3"} ${rowIsClickable ? "cursor-pointer transition-colors" : ""} ${rowIsClickable && !selected ? "hover:bg-secondary/40" : ""} ${selected ? "bg-accent/40 ring-1 ring-primary/30 rounded-lg hover:bg-accent/55" : ""}`}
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
          aria-label={t("common.selectName", { name: c.name })}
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
          aria-label={expanded ? t("common.collapse") : t("common.expand")}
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
      <EntityIcon
        id={c.id}
        name={c.name}
        icon={c.icon}
        color={c.color}
        kind={c.kind}
        size={isChild ? "md" : "lg"}
      />
      <div className="flex-1 min-w-0">
        {/* Il nome del padre prende tutta la larghezza: il conteggio delle
            sotto-categorie è nel sottotitolo, non più in un badge accanto (su
            telefono rubava spazio e troncava il nome). */}
        <p className="truncate text-sm font-medium">{c.name}</p>
        <p className="text-[11px] text-muted-foreground">
          {c.kind === "income" ? t("common.typeIncome") : t("common.typeExpense")}
          {isParent
            ? ` · ${t("categories.parent")}`
            : isChild
              ? ` · ${t("categories.subcategory")}`
              : ""}
          {childCount && childCount > 0
            ? ` · ${t("budget.subcatsBadge", { n: childCount })}`
            : ""}
        </p>
      </div>
      <div
        className={rowActionsClass}
        // I bottoni d'azione non devono propagare il click sulla riga
        // (sennò aggiungere/modificare/cancellare aprirebbe/chiuderebbe l'accordion)
        onClick={(e) => e.stopPropagation()}
      >
        {onAddChild ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={onAddChild}
            aria-label={t("categories.addSubcat")}
            title={t("categories.addSubcat")}
          >
            <Plus className={rowActionIconClass} />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          onClick={onEdit}
          aria-label={t("common.edit")}
        >
          <Pencil className={rowActionIconClass} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-expense"
          onClick={onDelete}
          aria-label={t("common.delete")}
        >
          <Trash2 className={rowActionIconClass} />
        </Button>
      </div>
    </div>
  );
}
