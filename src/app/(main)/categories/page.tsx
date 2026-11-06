"use client";

import * as React from "react";
import {
  Plus,
  Upload,
  Trash2,
  Pencil,
  ArrowDownRight,
  ArrowUpRight,
  FileSpreadsheet,
  CheckSquare,
  X,
  Search,
  Download,
  FileDown,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/toaster";
import { errorMessage } from "@/lib/utils";
import {
  parseCategoriesFile,
  downloadCategoriesTemplate,
  type ImportRow,
} from "@/lib/import";
import { exportCategories } from "@/lib/export";
import { useT } from "@/lib/i18n/locale-context";
import type { Category } from "@/lib/types";
import {
  applySchemaFix,
  isSchemaMissingError,
} from "@/lib/schema-fix";
import { CategoriesTree } from "@/components/categories/categories-tree";
import { CategoryForm } from "@/components/categories/category-form";
import {
  EntityBulkEditDialog,
  type BulkEntityChanges,
} from "@/components/categories/entity-bulk-edit-dialog";
import { askConfirm } from "@/components/ui/confirm";

export default function CategoriesPage() {
  const store = useStore();
  const toast = useToast();
  const t = useT();
  const plural = (n: number, base: string) =>
    t(n === 1 ? `${base}_one` : `${base}_other`);

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Category | null>(null);
  const [presetParent, setPresetParent] = React.useState<Category | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [preview, setPreview] = React.useState<ImportRow[] | null>(null);
  const [search, setSearch] = React.useState("");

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
  // ESC esce dalla selezione (se non c'è un dialog aperto da chiudere).
  React.useEffect(() => {
    if (!selectionMode && selectedIds.size === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector('[data-state="open"][role="dialog"]')) return;
      setSelectedIds(new Set());
      setSelectionMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectionMode, selectedIds.size]);
  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (
      !await askConfirm(t("categories.confirmBulkDelete", { n: ids.length }))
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
    toast.success(t("categories.deletedN", { n: okCount }));
  };

  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);
  const handleBulkEdit = async (changes: BulkEntityChanges) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const byId = new Map(store.categories.map((c) => [c.id, c]));
    const hasChildren = (id: string) =>
      store.categories.some((c) => c.parentId === id);
    try {
      for (const id of ids) {
        const cat = byId.get(id);
        if (!cat) continue;
        const next = { ...cat };
        if (changes.color !== undefined) next.color = changes.color;
        if (changes.icon !== undefined) next.icon = changes.icon;
        if (changes.kind !== undefined) {
          next.kind = changes.kind;
          // se cambia il tipo e il padre è di tipo diverso, lo stacco
          if (next.parentId) {
            const p = byId.get(next.parentId);
            if (p && p.kind !== next.kind) next.parentId = null;
          }
        }
        // non spostare categorie che sono già padri (max 1 livello)
        if (changes.parentId !== undefined && !hasChildren(id)) {
          next.parentId = changes.parentId;
        }
        await store.updateCategory(next);
      }
      clearSelection();
      setBulkEditOpen(false);
      toast.success(t("categories.bulkUpdated", { n: ids.length }));
    } catch (e) {
      toast.error(
        t("common.bulkEditFailed"),
        errorMessage(e)
      );
    }
  };

  // La matita di riga: se c'è una multiselezione apre la modifica IN BLOCCO
  // (così "modifica" vale per tutte le selezionate), sennò la singola.
  const openEditCategory = (c: Category) => {
    if (selectionMode && selectedIds.size >= 2) {
      setBulkEditOpen(true);
      return;
    }
    setEditing(c);
    setPresetParent(null);
    setOpen(true);
  };

  const onPickFile = async (file: File) => {
    try {
      const rows = await parseCategoriesFile(file);
      if (rows.length === 0) {
        toast.error(
          t("categories.emptyFile"),
          t("categories.emptyFileDesc")
        );
        return;
      }
      setPreview(rows);
    } catch (e) {
      toast.error(t("common.importFailed"), errorMessage(e));
    }
  };

  const confirmImport = async () => {
    if (!preview) return;
    const inserted = await store.importCategories(preview);
    toast.success(
      t("categories.imported", { n: inserted }),
      preview.length - inserted > 0
        ? t("categories.duplicatesIgnored", { n: preview.length - inserted })
        : undefined
    );
    setPreview(null);
  };

  const incomeCats = store.categories.filter((c) => c.kind === "income");
  const expenseCats = store.categories.filter((c) => c.kind === "expense");

  // Ricerca: filtro l'albero tenendolo coerente — includo i padri dei figli
  // che matchano e i figli dei padri che matchano, così la struttura resta
  // navigabile invece di mostrare nodi orfani.
  const q = search.trim().toLowerCase();
  const directMatch = React.useMemo(
    () =>
      new Set(
        store.categories
          .filter((c) => c.name.toLowerCase().includes(q))
          .map((c) => c.id)
      ),
    [store.categories, q]
  );
  const bySearch = React.useCallback(
    (cats: Category[]) =>
      !q
        ? cats
        : cats.filter(
            (c) =>
              directMatch.has(c.id) ||
              (c.parentId != null && directMatch.has(c.parentId)) ||
              cats.some((ch) => ch.parentId === c.id && directMatch.has(ch.id))
          ),
    [q, directMatch]
  );
  const searched = bySearch(store.categories);
  const allSearchedSelected =
    searched.length > 0 && searched.every((c) => selectedIds.has(c.id));
  const toggleSelectAllSearched = () => {
    if (allSearchedSelected) {
      clearSelection();
    } else {
      setSelectionMode(true);
      setSelectedIds(new Set(searched.map((c) => c.id)));
    }
  };

  const openNew = (preset?: Category) => {
    setEditing(null);
    setPresetParent(preset ?? null);
    setOpen(true);
  };

  return (
    <div>
      <PageHeader
        title={t("categories.title")}
        description={t("categories.description")}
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
              className={selectionMode ? "bg-accent text-accent-foreground" : undefined}
              onClick={() => {
                setSelectionMode((s) => !s);
                if (selectionMode) setSelectedIds(new Set());
              }}
              title={
                selectionMode
                  ? t("categories.selectExitTitle")
                  : t("categories.selectModeTitle")
              }
            >
              <CheckSquare className="h-4 w-4" />
              {selectionMode ? t("common.exit") : t("common.select")}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                void downloadCategoriesTemplate().catch((e) =>
                  toast.error(t("common.exportFailed"), errorMessage(e))
                )
              }
            >
              <Download className="h-4 w-4" />
              {t("common.downloadTemplate")}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (store.categories.length === 0) {
                  toast.info(t("categories.nothingToExport"));
                  return;
                }
                void exportCategories(store.categories).catch((e) =>
                  toast.error(t("common.exportFailed"), errorMessage(e))
                );
              }}
            >
              <FileDown className="h-4 w-4" />
              {t("common.export")}
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" />
              {t("common.importExcel")}
            </Button>
            <Button data-tour="page-categories-add" onClick={() => openNew()}>
              <Plus className="h-4 w-4" />
              {t("categories.new")}
            </Button>
          </>
        }
      />

      <Card className="mb-4">
        <CardContent className="p-3 md:p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("categories.searchPlaceholder")}
                className="pl-9"
              />
            </div>
            {searched.length > 0 ? (
              <button
                type="button"
                onClick={toggleSelectAllSearched}
                className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-xs font-medium hover:bg-secondary transition-colors"
              >
                <CheckSquare
                  className={
                    allSearchedSelected ? "h-4 w-4 text-primary" : "h-4 w-4"
                  }
                />
                {allSearchedSelected
                  ? t("common.deselectAll")
                  : t("common.selectAll")}
              </button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* BULK ACTION BAR — visibile in selectionMode anche con 0 selezionate
          (così il bottone "Seleziona tutto" è sempre raggiungibile). */}
      {selectionMode ? (
        <Card className="mb-3 border-primary/40 bg-accent/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex items-center gap-2 text-sm">
              <CheckSquare className="h-4 w-4 text-primary" />
              <span className="font-medium">
                {selectedIds.size}{" "}
                {plural(selectedIds.size, "categories.selected")}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("categories.clickRowHint")}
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
                    ? t("categories.deselectAllVisible")
                    : t("categories.selectAllVisibleAria")
                }
              >
                <CheckSquare className="h-3.5 w-3.5" />
                {selectedIds.size === store.categories.length
                  ? t("categories.deselectAllVisible")
                  : t("categories.selectAllVisible")}
              </Button>
              <Button variant="ghost" size="sm" onClick={clearSelection}>
                <X className="h-3.5 w-3.5" />
                {t("common.exit")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBulkEditOpen(true)}
                disabled={selectedIds.size === 0}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t("common.edit")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-expense border-expense/40 hover:bg-expense-soft"
                onClick={handleBulkDelete}
                disabled={selectedIds.size === 0}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("categories.deleteSelected")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <EntityBulkEditDialog
        open={bulkEditOpen}
        onOpenChange={setBulkEditOpen}
        count={selectedIds.size}
        mode="category"
        categories={store.categories}
        onApply={handleBulkEdit}
      />

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">
            {t("common.all")} ({store.categories.length})
          </TabsTrigger>
          <TabsTrigger value="expense">
            {t("common.expenses")} ({expenseCats.length})
          </TabsTrigger>
          <TabsTrigger value="income">
            {t("common.incomes")} ({incomeCats.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <CategoriesTree
            allCategories={bySearch(store.categories)}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onEdit={openEditCategory}
            onAddChild={(parent) => openNew(parent)}
            onDelete={async (c) => {
              if (
                await askConfirm(t("categories.confirmDelete", { name: c.name }))
              ) {
                await store.deleteCategory(c.id);
                toast.success(t("categories.deletedOne"));
              }
            }}
          />
        </TabsContent>
        <TabsContent value="expense">
          <CategoriesTree
            allCategories={bySearch(expenseCats)}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onEdit={openEditCategory}
            onAddChild={(parent) => openNew(parent)}
            onDelete={async (c) => {
              if (await askConfirm(t("categories.confirmDeleteShort", { name: c.name }))) {
                await store.deleteCategory(c.id);
                toast.success(t("categories.deletedOne"));
              }
            }}
          />
        </TabsContent>
        <TabsContent value="income">
          <CategoriesTree
            allCategories={bySearch(incomeCats)}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onEdit={openEditCategory}
            onAddChild={(parent) => openNew(parent)}
            onDelete={async (c) => {
              if (await askConfirm(t("categories.confirmDeleteShort", { name: c.name }))) {
                await store.deleteCategory(c.id);
                toast.success(t("categories.deletedOne"));
              }
            }}
          />
        </TabsContent>
      </Tabs>

      <Card className="mt-4">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            {t("categories.formatTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-3">
          <p>{t("categories.formatIntro")}</p>
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full text-xs min-w-[520px]">
              <thead className="bg-secondary/60 text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2 text-left">
                    {t("categories.colCategory")} *
                  </th>
                  <th className="px-3 py-2 text-left">
                    {t("categories.colType")} *
                  </th>
                  <th className="px-3 py-2 text-left">
                    {t("categories.colColor")}
                  </th>
                  <th className="px-3 py-2 text-left">
                    {t("categories.colParent")}
                  </th>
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
            <li>{t("categories.bulletName")}</li>
            <li>{t("categories.bulletType")}</li>
            <li>{t("categories.bulletColor")}</li>
            <li>{t("categories.bulletParent")}</li>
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
                ? t("categories.editTitle")
                : presetParent
                  ? t("categories.newChildOf", { name: presetParent.name })
                  : t("categories.new")}
            </DialogTitle>
            <DialogDescription>{t("categories.dialogDesc")}</DialogDescription>
          </DialogHeader>
          <CategoryForm
            initial={editing ?? undefined}
            presetParent={presetParent ?? undefined}
            allCategories={store.categories}
            onCreateCategory={async (input) => store.addCategory(input)}
            onCancel={() => {
              setOpen(false);
              setEditing(null);
              setPresetParent(null);
            }}
            onSubmit={async (vals) => {
              try {
                if (editing) {
                  await store.updateCategory({ ...editing, ...vals });
                  toast.success(t("categories.updated"));
                } else {
                  await store.addCategory(vals);
                  toast.success(
                    vals.parentId
                      ? t("categories.childCreated")
                      : t("categories.created")
                  );
                }
                setOpen(false);
                setEditing(null);
                setPresetParent(null);
              } catch (err) {
                console.error("Salvataggio categoria fallito:", err);
                const msg = (err as Error)?.message ?? String(err);
                if (isSchemaMissingError(err)) {
                  toast.error(t("tx.schemaTitle"), t("tx.schemaCatDesc"), {
                    label: t("tx.copySqlOpen"),
                    onClick: async () => {
                      const { copied } = await applySchemaFix();
                      toast.info(
                        copied ? t("tx.sqlCopied") : t("tx.sqlEditorOpen"),
                        copied ? t("tx.sqlPaste") : t("tx.sqlManual")
                      );
                    },
                  });
                } else {
                  toast.error(t("common.saveFailed"), msg);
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
            <DialogTitle>{t("categories.previewTitle")}</DialogTitle>
            <DialogDescription>
              {t("categories.previewDesc", { n: preview?.length ?? 0 })}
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
                  {r.kind === "income" ? t("common.typeIncome") : t("common.typeExpense")}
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
                    title={t("categories.inheritColorTitle")}
                  >
                    {t("categories.inherits")}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={() => setPreview(null)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={confirmImport}>{t("common.import")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
