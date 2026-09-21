"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Pencil,
  FolderKanban,
  CornerDownRight,
  ChevronDown,
  ListFilter,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { RowMenu } from "@/components/ui/row-menu";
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
  // - Altrimenti: niente click sulla riga (le azioni stanno nel «⋯»).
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
        {/* Il nome va a capo invece di troncarsi: accanto c'è solo il «⋯». */}
        <p className="line-clamp-2 break-words text-sm font-medium">{c.name}</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {c.kind === "income" ? t("common.typeIncome") : t("common.typeExpense")}
          {isChild ? ` · ${t("categories.subcategory")}` : ""}
        </p>
        {/* Un bottone che dice cosa fa: la sola freccetta nel sottotitolo non
            bastava, e chi chiudeva il padre non capiva come riaprirlo. Il tocco
            sulla riga intera resta. */}
        {onToggle && childCount ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
              aria-hidden
            />
            <span className="truncate">
              {expanded
                ? t("categories.hideSubcats")
                : t(
                    childCount === 1
                      ? "categories.showSubcats_one"
                      : "categories.showSubcats_other",
                    { n: childCount }
                  )}
            </span>
          </button>
        ) : null}
      </div>
      <RowMenu
        label={t("common.actionsFor", { name: c.name })}
        items={[
          {
            label: t("common.seeTransactions"),
            icon: ListFilter,
            href: `/transactions?category=${c.id}`,
          },
          { label: t("common.edit"), icon: Pencil, onSelect: onEdit },
          onAddChild
            ? { label: t("categories.addSubcat"), icon: Plus, onSelect: onAddChild }
            : null,
          { label: t("common.delete"), icon: Trash2, onSelect: onDelete, tone: "danger" },
        ]}
      />
    </div>
  );
}
