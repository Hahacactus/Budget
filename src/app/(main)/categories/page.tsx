"use client";

import * as React from "react";
import {
  Plus,
  Upload,
  Trash2,
  Pencil,
  ArrowDownRight,
  ArrowUpRight,
  FolderKanban,
  FileSpreadsheet,
  CornerDownRight,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  X,
  Download,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/toaster";
import {
  parseCategoriesFile,
  downloadCategoriesTemplate,
  type ImportRow,
} from "@/lib/import";
import type { Category, TransactionKind } from "@/lib/types";
import { CATEGORY_PALETTE, pickColor } from "@/components/charts/colors";
import {
  applySchemaFix,
  isSchemaMissingError,
} from "@/lib/schema-fix";

// Costante speciale per "nessun padre" nel Select (Radix non accetta value="")
const NO_PARENT = "__none__";

export default function CategoriesPage() {
  const store = useStore();
  const toast = useToast();

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Category | null>(null);
  const [presetParent, setPresetParent] = React.useState<Category | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [preview, setPreview] = React.useState<ImportRow[] | null>(null);

  // Multi-select per bulk delete
  const [selectionMode, setSelectionMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  };
  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `Eliminare ${ids.length} categorie? I movimenti collegati resteranno senza categoria, le sotto-categorie diventeranno top-level. Operazione irreversibile.`
      )
    )
      return;
    let okCount = 0;
    for (const id of ids) {
      try {
        await store.deleteCategory(id);
        okCount++;
      } catch {
        // continue
      }
    }
    clearSelection();
    toast.success(`${okCount} categorie eliminate`);
  };

  const onPickFile = async (file: File) => {
    try {
      const rows = await parseCategoriesFile(file);
      if (rows.length === 0) {
        toast.error(
          "File vuoto",
          "Non sono state trovate righe valide. Controlla le intestazioni del file."
        );
        return;
      }
      setPreview(rows);
    } catch (e) {
      toast.error("Importazione non riuscita", String(e));
    }
  };

  const confirmImport = async () => {
    if (!preview) return;
    const inserted = await store.importCategories(preview);
    toast.success(
      `${inserted} categorie importate`,
      preview.length - inserted > 0
        ? `${preview.length - inserted} duplicati ignorati`
        : undefined
    );
    setPreview(null);
  };

  const incomeCats = store.categories.filter((c) => c.kind === "income");
  const expenseCats = store.categories.filter((c) => c.kind === "expense");

  const openNew = (preset?: Category) => {
    setEditing(null);
    setPresetParent(preset ?? null);
    setOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Tipologie e categorie"
        description="Le categorie alimentano i menu di movimenti e budget. Organizzale in padri e sotto-categorie per analisi più dettagliate."
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onPickFile(f);
                e.target.value = "";
              }}
            />
            <Button
              variant="outline"
              onClick={() => {
                setSelectionMode((s) => !s);
                if (selectionMode) setSelectedIds(new Set());
              }}
              title={selectionMode ? "Esci dalla selezione" : "Seleziona più categorie per eliminarle in blocco"}
            >
              <CheckSquare className="h-4 w-4" />
              {selectionMode ? "Esci" : "Seleziona"}
            </Button>
            <Button
              variant="outline"
              onClick={() => downloadCategoriesTemplate()}
              title="Scarica un file Excel di esempio già con le colonne giuste"
            >
              <Download className="h-4 w-4" />
              Scarica template
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" />
              Importa Excel/CSV
            </Button>
            <Button onClick={() => openNew()}>
              <Plus className="h-4 w-4" />
              Nuova categoria
            </Button>
          </>
        }
      />

      {/* BULK ACTION BAR — visibile in selectionMode anche con 0 selezionate
          (così il bottone "Seleziona tutto" è sempre raggiungibile). */}
      {selectionMode ? (
        <Card className="mb-3 border-primary/40 bg-accent/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex items-center gap-2 text-sm">
              <CheckSquare className="h-4 w-4 text-primary" />
              <span className="font-medium">
                {selectedIds.size}{" "}
                {selectedIds.size === 1 ? "selezionata" : "selezionate"}
              </span>
              <span className="text-xs text-muted-foreground">
                · clicca su qualunque punto della riga per (de)selezionare
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (selectedIds.size === store.categories.length) {
                    setSelectedIds(new Set());
                  } else {
                    setSelectedIds(new Set(store.categories.map((c) => c.id)));
                  }
                }}
                title={
                  selectedIds.size === store.categories.length
                    ? "Deseleziona tutto"
                    : "Seleziona tutte le categorie visibili"
                }
              >
                <CheckSquare className="h-3.5 w-3.5" />
                {selectedIds.size === store.categories.length
                  ? "Deseleziona tutto"
                  : "Seleziona tutto"}
              </Button>
              <Button variant="ghost" size="sm" onClick={clearSelection}>
                <X className="h-3.5 w-3.5" />
                Esci
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-expense border-expense/40 hover:bg-expense-soft"
                onClick={handleBulkDelete}
                disabled={selectedIds.size === 0}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Elimina selezionate
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">Tutte ({store.categories.length})</TabsTrigger>
          <TabsTrigger value="expense">Uscite ({expenseCats.length})</TabsTrigger>
          <TabsTrigger value="income">Entrate ({incomeCats.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <CategoriesTree
            allCategories={store.categories}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onEdit={(c) => {
              setEditing(c);
              setPresetParent(null);
              setOpen(true);
            }}
            onAddChild={(parent) => openNew(parent)}
            onDelete={async (c) => {
              if (
                window.confirm(
                  `Eliminare la categoria "${c.name}"? Eventuali sotto-categorie verranno promosse a top-level e i movimenti collegati restano senza categoria.`
                )
              ) {
                await store.deleteCategory(c.id);
                toast.success("Categoria eliminata");
              }
            }}
          />
        </TabsContent>
        <TabsContent value="expense">
          <CategoriesTree
            allCategories={expenseCats}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onEdit={(c) => {
              setEditing(c);
              setPresetParent(null);
              setOpen(true);
            }}
            onAddChild={(parent) => openNew(parent)}
            onDelete={async (c) => {
              if (window.confirm(`Eliminare "${c.name}"?`)) {
                await store.deleteCategory(c.id);
                toast.success("Categoria eliminata");
              }
            }}
          />
        </TabsContent>
        <TabsContent value="income">
          <CategoriesTree
            allCategories={incomeCats}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onEdit={(c) => {
              setEditing(c);
              setPresetParent(null);
              setOpen(true);
            }}
            onAddChild={(parent) => openNew(parent)}
            onDelete={async (c) => {
              if (window.confirm(`Eliminare "${c.name}"?`)) {
                await store.deleteCategory(c.id);
                toast.success("Categoria eliminata");
              }
            }}
          />
        </TabsContent>
      </Tabs>

      <Card className="mt-4">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            Formato file accettato
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-3">
          <p>
            Carica un file Excel (.xlsx) o CSV con queste colonne (qualsiasi
            ordine, nomi case-insensitive). Scarica il template col bottone in
            alto per partire da uno schema corretto.
          </p>
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full text-xs min-w-[520px]">
              <thead className="bg-secondary/60 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2 text-left">Categoria *</th>
                  <th className="px-3 py-2 text-left">Tipo *</th>
                  <th className="px-3 py-2 text-left">Colore</th>
                  <th className="px-3 py-2 text-left">Padre</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                <tr className="border-t border-border/60">
                  <td className="px-3 py-2">Spesa alimentare</td>
                  <td className="px-3 py-2">Uscita</td>
                  <td className="px-3 py-2">#ef4444</td>
                  <td className="px-3 py-2 text-muted-foreground">—</td>
                </tr>
                <tr className="border-t border-border/60">
                  <td className="px-3 py-2 pl-5">↳ Supermercato</td>
                  <td className="px-3 py-2">Uscita</td>
                  <td className="px-3 py-2 text-muted-foreground">(eredita)</td>
                  <td className="px-3 py-2">Spesa alimentare</td>
                </tr>
                <tr className="border-t border-border/60">
                  <td className="px-3 py-2 pl-5">↳ Frutta e verdura</td>
                  <td className="px-3 py-2">Uscita</td>
                  <td className="px-3 py-2">#10b981</td>
                  <td className="px-3 py-2">Spesa alimentare</td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul className="list-disc list-inside space-y-0.5 text-xs">
            <li>
              <code className="font-mono">Categoria</code> (o{" "}
              <code className="font-mono">Nome</code>) — obbligatorio: il nome
            </li>
            <li>
              <code className="font-mono">Tipo</code> (o{" "}
              <code className="font-mono">Tipologia</code>) — obbligatorio:{" "}
              {`"Entrata"`} o {`"Uscita"`}
            </li>
            <li>
              <code className="font-mono">Colore</code> — opzionale, hex (es.
              <code className="font-mono"> #ef4444</code>). Se vuoto su una
              sotto-categoria, eredita il colore del padre.
            </li>
            <li>
              <code className="font-mono">Padre</code> (o{" "}
              <code className="font-mono">Parent</code>,{" "}
              <code className="font-mono">Categoria padre</code>) — opzionale:
              nome della categoria padre per creare una sotto-categoria. Deve
              esistere già OPPURE essere stato creato da un&apos;altra riga
              dello stesso file (top-level → sotto-cat in due passate).
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Edit/Create dialog */}
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setEditing(null);
            setPresetParent(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing
                ? "Modifica categoria"
                : presetParent
                  ? `Nuova sotto-categoria di ${presetParent.name}`
                  : "Nuova categoria"}
            </DialogTitle>
            <DialogDescription>
              Le categorie compaiono nei menu di movimenti e budget. Una
              sotto-categoria eredita il tipo (entrata/uscita) dal padre.
            </DialogDescription>
          </DialogHeader>
          <CategoryForm
            initial={editing ?? undefined}
            presetParent={presetParent ?? undefined}
            allCategories={store.categories}
            onCancel={() => {
              setOpen(false);
              setEditing(null);
              setPresetParent(null);
            }}
            onSubmit={async (vals) => {
              try {
                if (editing) {
                  await store.updateCategory({ ...editing, ...vals });
                  toast.success("Categoria aggiornata");
                } else {
                  await store.addCategory(vals);
                  toast.success(
                    vals.parentId
                      ? "Sotto-categoria creata"
                      : "Categoria creata"
                  );
                }
                setOpen(false);
                setEditing(null);
                setPresetParent(null);
              } catch (err) {
                console.error("Salvataggio categoria fallito:", err);
                const msg = (err as Error)?.message ?? String(err);
                if (isSchemaMissingError(err)) {
                  toast.error(
                    "Schema Supabase da aggiornare",
                    "Click sul bottone: copio lo SQL fix e apro la SQL Editor di Supabase. Tu fai Cmd+V → Run.",
                    {
                      label: "Copia SQL e apri Supabase",
                      onClick: async () => {
                        const { copied } = await applySchemaFix();
                        toast.info(
                          copied
                            ? "SQL copiato negli appunti"
                            : "SQL Editor aperta",
                          copied
                            ? "Vai sulla tab di Supabase appena aperta, fai Cmd+V e Run."
                            : "Copia manualmente lo SQL dalla console se serve."
                        );
                      },
                    }
                  );
                } else {
                  toast.error("Salvataggio non riuscito", msg);
                }
                // Lasciamo il dialog aperto così l'utente può ritentare dopo
                // aver risolto.
              }
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Import preview dialog */}
      <Dialog
        open={preview !== null}
        onOpenChange={(o) => {
          if (!o) setPreview(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anteprima importazione</DialogTitle>
            <DialogDescription>
              {preview?.length ?? 0} categorie pronte all&apos;importazione. I
              duplicati (stesso nome e tipologia) saranno ignorati.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[40vh] overflow-y-auto rounded-xl border border-border/60 divide-y divide-border/60">
            {preview?.map((r, i) => (
              <div
                key={i}
                className="flex items-center gap-2 px-3 py-2 text-sm"
              >
                <Badge
                  variant={r.kind === "income" ? "income" : "expense"}
                  className="shrink-0"
                >
                  {r.kind === "income" ? (
                    <ArrowUpRight className="h-3 w-3" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3" />
                  )}
                  {r.kind === "income" ? "Entrata" : "Uscita"}
                </Badge>
                <div className="flex-1 min-w-0">
                  <span className="truncate block">
                    {r.parent ? (
                      <span className="text-muted-foreground text-xs">
                        ↳ sotto {r.parent} ·{" "}
                      </span>
                    ) : null}
                    {r.name}
                  </span>
                </div>
                {r.color ? (
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: r.color }}
                    title={r.color}
                  />
                ) : r.parent ? (
                  <span
                    className="text-[10px] text-muted-foreground"
                    title="Eredita colore dal padre"
                  >
                    eredita
                  </span>
                ) : null}
              </div>
            ))}
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={() => setPreview(null)}>
              Annulla
            </Button>
            <Button onClick={confirmImport}>Importa</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Albero categorie: padre top-level + figlie indented sotto.
// -----------------------------------------------------------------------------

function CategoriesTree({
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

// -----------------------------------------------------------------------------
// Form di creazione/modifica con selettore padre.
// -----------------------------------------------------------------------------

function CategoryForm({
  initial,
  presetParent,
  allCategories,
  onSubmit,
  onCancel,
}: {
  initial?: Category;
  presetParent?: Category;
  allCategories: Category[];
  onSubmit: (values: {
    name: string;
    kind: TransactionKind;
    color?: string;
    parentId: string | null;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = React.useState(initial?.name ?? "");
  // Se c'è un presetParent, eredita kind. Sennò, default = expense o existing.
  const initialKind = initial?.kind ?? presetParent?.kind ?? "expense";
  const [kind, setKind] = React.useState<TransactionKind>(initialKind);
  const initialParentId = initial?.parentId ?? presetParent?.id ?? null;
  const [parentId, setParentId] = React.useState<string | null>(initialParentId);
  // Helper: trova il colore effettivo del padre (può essere null/undefined).
  const parentColorOf = React.useCallback(
    (pid: string | null): string | undefined => {
      if (!pid) return undefined;
      const p = allCategories.find((c) => c.id === pid);
      return p?.color ?? undefined;
    },
    [allCategories]
  );
  // Default color:
  // - Se sto modificando una categoria esistente che ha già un colore → quello.
  // - Sennò se sto creando una sotto-cat (presetParent) → colore del padre.
  // - Sennò → primo della palette.
  const defaultColor =
    initial?.color ??
    parentColorOf(initialParentId) ??
    CATEGORY_PALETTE[0];
  const [color, setColor] = React.useState<string>(defaultColor);
  // Tracciamo se l'utente ha esplicitamente toccato il colore: in tal caso
  // NON lo sovrascriviamo quando cambia il padre. Senza questa flag,
  // cambiando padre dopo aver scelto un colore custom, il colore tornerebbe
  // a quello del nuovo padre — controintuitivo.
  const [colorTouched, setColorTouched] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Reset parentId se cambia kind in modo incompatibile col padre selezionato
  React.useEffect(() => {
    if (parentId) {
      const parent = allCategories.find((c) => c.id === parentId);
      if (parent && parent.kind !== kind) {
        setParentId(null);
      }
    }
  }, [kind, parentId, allCategories]);

  // Quando l'utente seleziona/cambia padre E non ha ancora toccato il colore
  // a mano, eredita automaticamente il colore del nuovo padre. La pulsantiera
  // resta editabile, ma il default cambia in modo coerente.
  React.useEffect(() => {
    if (colorTouched) return;
    const inherited = parentColorOf(parentId);
    if (inherited && inherited !== color) setColor(inherited);
  }, [parentId, parentColorOf, colorTouched, color]);

  // Lista padri candidati: stesso kind, NO se stessi (no auto-padre), NO
  // categorie che sono già figli di qualcuno (max 1 livello).
  const parentCandidates = allCategories.filter(
    (c) =>
      c.kind === kind &&
      c.id !== initial?.id &&
      !c.parentId
  );

  // Se questa categoria è già padre di altre, non può diventare a sua volta
  // figlia (sennò creerei profondità >1). Lo segnaliamo.
  const isAlreadyParent = !!initial && allCategories.some(
    (c) => c.parentId === initial.id
  );

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        kind,
        color,
        parentId: isAlreadyParent ? null : parentId,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="cat-name">Nome</Label>
        <Input
          id="cat-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="es. Spesa alimentare"
          required
          autoFocus
        />
      </div>
      <div className="space-y-1.5">
        <Label>Tipologia</Label>
        <Select
          value={kind}
          onValueChange={(v) => setKind(v as TransactionKind)}
          disabled={!!presetParent || isAlreadyParent}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="expense">Uscita</SelectItem>
            <SelectItem value="income">Entrata</SelectItem>
          </SelectContent>
        </Select>
        {presetParent ? (
          <p className="text-xs text-muted-foreground">
            Eredita tipo dal padre: {presetParent.name}
          </p>
        ) : null}
      </div>

      {!isAlreadyParent ? (
        <div className="space-y-1.5">
          <Label>Categoria padre (opzionale)</Label>
          <Select
            value={parentId ?? NO_PARENT}
            onValueChange={(v) => setParentId(v === NO_PARENT ? null : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Nessuna (top-level)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_PARENT}>Nessuna (top-level)</SelectItem>
              {parentCandidates.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: p.color ?? pickColor(p.name) }}
                    />
                    {p.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Lasciando vuoto crei una categoria principale.
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
          Questa categoria ha già delle sotto-categorie, quindi non può a sua
          volta diventare figlia di un&apos;altra (massimo 1 livello di
          nidificazione).
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label>Colore</Label>
          {parentId && !colorTouched ? (
            <span className="text-[10px] text-muted-foreground">
              Ereditato dal padre — clicca un altro colore per personalizzare.
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                setColorTouched(true);
              }}
              className={`h-8 w-8 rounded-full border-2 transition-transform duration-200 hover:scale-110 ${color === c ? "border-foreground/60 scale-110" : "border-transparent"}`}
              style={{ background: c }}
              aria-label={`Colore ${c}`}
            />
          ))}
          {/* Mostra anche il colore corrente se non è nella palette (es.
              ereditato dal padre con un hex custom). */}
          {!CATEGORY_PALETTE.includes(color) ? (
            <button
              type="button"
              onClick={() => setColorTouched(true)}
              className="h-8 w-8 rounded-full border-2 border-foreground/60 scale-110"
              style={{ background: color }}
              aria-label={`Colore corrente ${color}`}
              title="Colore custom (ereditato o impostato in precedenza)"
            />
          ) : null}
        </div>
      </div>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Annulla
        </Button>
        <Button type="submit" disabled={submitting || !name.trim()}>
          {submitting ? "Salvataggio..." : "Salva"}
        </Button>
      </div>
    </form>
  );
}
