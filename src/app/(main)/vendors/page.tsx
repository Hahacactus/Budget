"use client";

import * as React from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Pencil,
  ArrowRightLeft,
  Store as StoreIcon,
  Search,
  ShieldCheck,
  Upload,
  Download,
  FileDown,
  FileSpreadsheet,
  CheckSquare,
  Square,
  X,
  Eraser,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTip } from "@/components/onboarding/page-tip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/toaster";
import type { Vendor } from "@/lib/types";
import { EntityIcon } from "@/components/ui/entity-icon";
import { VendorForm } from "@/components/vendors/vendor-form";
import {
  EntityBulkEditDialog,
  type BulkEntityChanges,
} from "@/components/categories/entity-bulk-edit-dialog";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { getSystemVendorId, localizedVendorName } from "@/lib/seed";
import {
  parseVendorsFile,
  downloadVendorsTemplate,
  type VendorImportRow,
} from "@/lib/import";
import { exportVendors } from "@/lib/export";
import { useT } from "@/lib/i18n/locale-context";
import { cn, errorMessage } from "@/lib/utils";

export default function VendorsPage() {
  const store = useStore();
  const toast = useToast();
  const t = useT();
  const plural = (n: number, base: string) =>
    t(n === 1 ? `${base}_one` : `${base}_other`);

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Vendor | null>(null);
  const [search, setSearch] = React.useState("");

  // Import
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [preview, setPreview] = React.useState<VendorImportRow[] | null>(null);

  // Multi-select per bulk delete
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // ESC esce dalla selezione (se non c'è un dialog aperto da chiudere).
  React.useEffect(() => {
    if (selected.size === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector('[data-state="open"][role="dialog"]')) return;
      setSelected(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected.size]);

  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);
  const handleBulkEdit = async (changes: BulkEntityChanges) => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    const byId = new Map(store.vendors.map((v) => [v.id, v]));
    try {
      for (const id of ids) {
        const ven = byId.get(id);
        if (!ven) continue;
        const next = { ...ven };
        if (changes.color !== undefined) next.color = changes.color;
        if (changes.icon !== undefined) next.icon = changes.icon;
        await store.updateVendor(next);
      }
      setSelected(new Set());
      setBulkEditOpen(false);
      toast.success(t("vendors.bulkUpdated", { n: ids.length }));
    } catch (e) {
      toast.error(
        t("common.bulkEditFailed"),
        errorMessage(e)
      );
    }
  };

  const systemVendorId = getSystemVendorId(store.vendors);
  const txCountByVendor = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const t of store.transactions) {
      const id = t.vendorId ?? systemVendorId;
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [store.transactions, systemVendorId]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = store.vendors.slice();
    list.sort((a, b) => {
      if (a.isSystem && !b.isSystem) return -1;
      if (!a.isSystem && b.isSystem) return 1;
      const ca = txCountByVendor.get(a.id) ?? 0;
      const cb = txCountByVendor.get(b.id) ?? 0;
      if (ca !== cb) return cb - ca;
      return a.name.localeCompare(b.name);
    });
    if (!q) return list;
    return list.filter((v) => v.name.toLowerCase().includes(q));
  }, [store.vendors, search, txCountByVendor]);

  // Solo gli id selezionabili (no sistema) per la "select all"
  const selectableIds = React.useMemo(
    () => filtered.filter((v) => !v.isSystem).map((v) => v.id),
    [filtered]
  );
  const allSelected =
    selectableIds.length > 0 &&
    selectableIds.every((id) => selected.has(id));

  const onPickFile = async (file: File) => {
    try {
      const rows = await parseVendorsFile(file);
      if (rows.length === 0) {
        toast.error(t("vendors.emptyFile"), t("vendors.emptyFileDesc"));
        return;
      }
      setPreview(rows);
    } catch (e) {
      toast.error(t("common.importFailed"), errorMessage(e));
    }
  };

  const confirmImport = async () => {
    if (!preview) return;
    try {
      const inserted = await store.importVendors(preview);
      const skipped = preview.length - inserted;
      toast.success(
        t("vendors.imported", { n: inserted }),
        skipped > 0 ? t("categories.duplicatesIgnored", { n: skipped }) : undefined
      );
      setPreview(null);
    } catch (err) {
      const msg = (err as Error)?.message ?? String(err);
      if (isSchemaMissingError(err)) {
        toast.error(t("tx.schemaTitle"), t("tx.schemaVenDesc"), {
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
        toast.error(t("common.importFailed"), msg);
      }
    }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    if (
      !window.confirm(t("vendors.confirmBulkDelete", { n: ids.length }))
    ) {
      return;
    }
    let okCount = 0;
    let failCount = 0;
    for (const id of ids) {
      try {
        await store.deleteVendor(id);
        okCount++;
      } catch {
        failCount++;
      }
    }
    setSelected(new Set());
    if (failCount > 0) {
      toast.error(
        t("vendors.deletedSome", { ok: okCount, fail: failCount }),
        t("vendors.deletedSomeDesc")
      );
    } else {
      toast.success(t("vendors.deletedN", { n: okCount }));
    }
  };

  return (
    <div>
      <PageHeader
        title={t("vendors.title")}
        description={t("vendors.description")}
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
              onClick={() =>
                void downloadVendorsTemplate().catch((e) =>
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
                if (store.vendors.length === 0) {
                  toast.info(t("vendors.nothingToExport"));
                  return;
                }
                void exportVendors(store.vendors, store.transactions).catch(
                  (e) => toast.error(t("common.exportFailed"), errorMessage(e))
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
            <Button
              data-tour="page-vendors-add"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              {t("vendors.new")}
            </Button>
          </>
        }
      />
      <PageTip pageKey="vendors" titleKey="onboarding.tip.vendors.title" bodyKey="onboarding.tip.vendors.body" />

      <Card className="mb-4">
        <CardContent className="p-3 md:p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("vendors.searchPlaceholder")}
                className="pl-9"
              />
            </div>
            {selectableIds.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  if (allSelected) {
                    setSelected(new Set());
                  } else {
                    setSelected(new Set(selectableIds));
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-xs font-medium hover:bg-secondary transition-colors"
              >
                {allSelected ? (
                  <CheckSquare className="h-4 w-4 text-primary" />
                ) : (
                  <Square className="h-4 w-4" />
                )}
                {allSelected ? t("vendors.deselectAll") : t("vendors.selectAll")}
              </button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Bulk action bar — visibile solo con selezione attiva */}
      {selected.size > 0 ? (
        <Card className="mb-3 border-primary/40 bg-accent/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex items-center gap-2 text-sm">
              <CheckSquare className="h-4 w-4 text-primary" />
              <span className="font-medium">
                {selected.size} {plural(selected.size, "vendors.selected")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelected(new Set())}
              >
                <X className="h-3.5 w-3.5" />
                {t("vendors.deselect")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBulkEditOpen(true)}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t("common.edit")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-expense border-expense/40 hover:bg-expense-soft"
                onClick={handleBulkDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("vendors.deleteSelected")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <EntityBulkEditDialog
        open={bulkEditOpen}
        onOpenChange={setBulkEditOpen}
        count={selected.size}
        mode="vendor"
        onApply={handleBulkEdit}
      />

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8">
            <EmptyState
              icon={StoreIcon}
              title={
                search
                  ? t("vendors.emptyMatchTitle")
                  : t("vendors.emptyTitle")
              }
              description={
                search
                  ? t("vendors.emptyMatchDesc")
                  : t("vendors.emptyDesc")
              }
              action={
                search
                  ? undefined
                  : {
                      label: t("vendors.new"),
                      onClick: () => {
                        setEditing(null);
                        setOpen(true);
                      },
                    }
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((v) => {
            const count = txCountByVendor.get(v.id) ?? 0;
            const isSelected = selected.has(v.id);
            // Caso "movimenti orfani sul sistema": il fornitore "Sconosciuto"
            // dovrebbe normalmente avere 0 movimenti (è il catch-all per i
            // movimenti senza fornitore esplicito). Quando count > 0 vuol dire
            // che ci sono movimenti orfani da ripulire — bordo warn + hint.
            const hasOrphans = v.isSystem && count > 0;
            // In selezione attiva (≥1 selezionato) la riga intera diventa
            // cliccabile per togglare la selezione — più veloce per
            // selezione bulk. La riga del system-vendor non è selezionabile.
            const inSelectionMode = selected.size > 0 && !v.isSystem;
            return (
              <Card
                key={v.id}
                className={cn(
                  "overflow-hidden",
                  isSelected ? "ring-2 ring-primary/40" : "",
                  hasOrphans ? "border-warn/50 bg-warn-soft/20" : ""
                )}
              >
                <div
                  className={cn(
                    "group flex items-center gap-3 px-3 py-3",
                    inSelectionMode ? "cursor-pointer transition-colors" : "",
                    inSelectionMode && !isSelected ? "hover:bg-secondary/40" : "",
                    inSelectionMode && isSelected
                      ? "bg-accent/40 hover:bg-accent/55"
                      : ""
                  )}
                  onClick={
                    inSelectionMode ? () => toggleSelect(v.id) : undefined
                  }
                  role={inSelectionMode ? "button" : undefined}
                  aria-pressed={inSelectionMode ? isSelected : undefined}
                >
                  {/* Checkbox di selezione (no per sistema) */}
                  {!v.isSystem ? (
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelect(v.id)}
                      aria-label={t("common.selectName", { name: v.name })}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <div className="w-4 shrink-0" />
                  )}
                  <EntityIcon
                    id={v.id}
                    name={localizedVendorName(v.name)}
                    icon={v.icon}
                    color={v.color}
                    size="lg"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="truncate text-sm font-medium">
                        {localizedVendorName(v.name)}
                      </p>
                      {v.isSystem ? (
                        <Badge variant="outline" className="gap-1 text-[10px]">
                          <ShieldCheck className="h-3 w-3" />
                          {t("vendors.system")}
                        </Badge>
                      ) : null}
                      <Badge
                        variant={hasOrphans ? "warn" : "outline"}
                        className="text-[10px]"
                      >
                        {count} {plural(count, "common.transaction")}
                      </Badge>
                    </div>
                    {hasOrphans ? (
                      <p className="mt-0.5 text-[11px] text-warn flex items-center gap-1">
                        <Eraser className="h-3 w-3" />
                        {t("vendors.orphanHint")}
                      </p>
                    ) : v.isSystem ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
                        {t("vendors.unknownNotes")}
                      </p>
                    ) : v.notes ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
                        {v.notes}
                      </p>
                    ) : null}
                  </div>
                  <div
                    className={cn(
                      "flex transition-opacity",
                      // Quando "Sconosciuto" ha orfani, l'azione di pulizia è
                      // sempre visibile (no hover): è la prima cosa da fare.
                      hasOrphans
                        ? "opacity-100"
                        : "md:opacity-0 md:group-hover:opacity-100"
                    )}
                    // I bottoni d'azione non devono propagare il click sulla
                    // riga (sennò modifica/elimina togglerebbe la selezione).
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Bulk-delete dei movimenti collegati: visibile per
                        QUALSIASI fornitore con count>0. Indispensabile per
                        ripulire "Sconosciuto" dai movimenti orfani senza
                        eliminare il fornitore stesso (che è di sistema). */}
                    {count > 0 ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-warn"
                        title={t("vendors.deleteLinkedTitle", {
                          count,
                          name: v.name,
                        })}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              t("vendors.confirmDeleteTx", {
                                count,
                                name: v.name,
                              })
                            )
                          )
                            return;
                          try {
                            const deleted =
                              await store.deleteTransactionsByVendor(v.id);
                            toast.success(
                              t("vendors.txDeleted", { n: deleted }),
                              t("vendors.txDeletedDesc", { name: v.name })
                            );
                          } catch (err) {
                            toast.error(
                              t("vendors.txDeleteFailed"),
                              String((err as Error).message ?? err)
                            );
                          }
                        }}
                        aria-label={t("vendors.deleteLinkedAria")}
                      >
                        <Eraser className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                    {/* Vai ai movimenti di QUESTO fornitore. Non un elenco a
                        parte: si apre la pagina Movimenti col filtro già
                        impostato, dove ricerca, modifica, eliminazione e
                        selezione multipla esistono già e funzionano. */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      asChild
                      aria-label={t("vendors.seeTransactions")}
                      title={t("vendors.seeTransactions")}
                    >
                      <Link href={`/transactions?vendor=${v.id}`}>
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        // Multiselezione attiva → la matita apre la modifica in blocco.
                        if (selected.size >= 2) {
                          setBulkEditOpen(true);
                          return;
                        }
                        setEditing(v);
                        setOpen(true);
                      }}
                      aria-label={t("common.edit")}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {!v.isSystem ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-expense"
                        onClick={async () => {
                          if (
                            window.confirm(
                              t("vendors.confirmDelete", {
                                name: v.name,
                                count,
                              })
                            )
                          ) {
                            try {
                              await store.deleteVendor(v.id);
                              toast.success(t("vendors.deletedOne"));
                            } catch (err) {
                              toast.error(
                                t("common.deleteFailed"),
                                String((err as Error).message ?? err)
                              );
                            }
                          }
                        }}
                        aria-label={t("common.delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Card formato accettato — visibile sempre come per Categorie */}
      <Card className="mt-4">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            {t("vendors.formatTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>{t("vendors.formatIntro")}</p>
          <ul className="list-disc list-inside space-y-0.5 text-xs">
            <li>{t("vendors.bulletName")}</li>
            <li>{t("vendors.bulletColor")}</li>
            <li>{t("vendors.bulletNotes")}</li>
          </ul>
          <p className="text-[11px] mt-2">{t("vendors.formatNote")}</p>
        </CardContent>
      </Card>

      {/* Dialog Crea/Modifica */}
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setEditing(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? t("vendors.editTitle") : t("vendors.new")}
            </DialogTitle>
            <DialogDescription>{t("vendors.dialogDesc")}</DialogDescription>
          </DialogHeader>
          <VendorForm
            initial={editing ?? undefined}
            allVendors={store.vendors}
            onCancel={() => {
              setOpen(false);
              setEditing(null);
            }}
            onSubmit={async (vals) => {
              try {
                if (editing) {
                  await store.updateVendor({
                    ...editing,
                    name: editing.isSystem ? editing.name : vals.name,
                    color: vals.color,
                    icon: vals.icon ?? null,
                    notes: vals.notes,
                  });
                  toast.success(t("vendors.updated"));
                } else {
                  await store.addVendor(vals);
                  toast.success(t("vendors.created", { name: vals.name }));
                }
                setOpen(false);
                setEditing(null);
              } catch (err) {
                console.error("Salvataggio fornitore fallito:", err);
                const msg = (err as Error)?.message ?? String(err);
                if (isSchemaMissingError(err)) {
                  toast.error(t("tx.schemaTitle"), t("tx.schemaVenDesc"), {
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
              }
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Dialog Anteprima Import */}
      <Dialog
        open={preview !== null}
        onOpenChange={(o) => {
          if (!o) setPreview(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("vendors.previewTitle")}</DialogTitle>
            <DialogDescription>
              {t("vendors.previewDesc", { n: preview?.length ?? 0 })}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[40vh] overflow-y-auto rounded-xl border border-border/60 divide-y divide-border/60">
            {preview?.map((r, i) => (
              <div
                key={i}
                className="flex items-center gap-2 px-3 py-2 text-sm"
              >
                <StoreIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="flex-1 truncate font-medium">{r.name}</span>
                {r.color ? (
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: r.color }}
                  />
                ) : null}
                {r.notes ? (
                  <span className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                    {r.notes}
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
