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
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/toaster";
import { parseCategoriesFile, type ImportRow } from "@/lib/import";
import type { Category, TransactionKind } from "@/lib/types";
import { CATEGORY_PALETTE, pickColor } from "@/components/charts/colors";

export default function CategoriesPage() {
  const store = useStore();
  const toast = useToast();

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Category | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [preview, setPreview] = React.useState<ImportRow[] | null>(null);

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

  return (
    <div>
      <PageHeader
        title="Tipologie e categorie"
        description="Le categorie alimentano i menu a tendina dei movimenti. Importa un Excel/CSV o aggiungi manualmente."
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
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" />
              Importa Excel/CSV
            </Button>
            <Button
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Nuova categoria
            </Button>
          </>
        }
      />

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">Tutte ({store.categories.length})</TabsTrigger>
          <TabsTrigger value="expense">Uscite ({expenseCats.length})</TabsTrigger>
          <TabsTrigger value="income">Entrate ({incomeCats.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <CategoriesGrid
            categories={store.categories}
            onEdit={(c) => {
              setEditing(c);
              setOpen(true);
            }}
            onDelete={async (c) => {
              if (
                window.confirm(
                  `Eliminare la categoria "${c.name}"? I movimenti collegati restano ma senza categoria.`
                )
              ) {
                await store.deleteCategory(c.id);
                toast.success("Categoria eliminata");
              }
            }}
          />
        </TabsContent>
        <TabsContent value="expense">
          <CategoriesGrid
            categories={expenseCats}
            onEdit={(c) => {
              setEditing(c);
              setOpen(true);
            }}
            onDelete={async (c) => {
              if (window.confirm(`Eliminare "${c.name}"?`)) {
                await store.deleteCategory(c.id);
                toast.success("Categoria eliminata");
              }
            }}
          />
        </TabsContent>
        <TabsContent value="income">
          <CategoriesGrid
            categories={incomeCats}
            onEdit={(c) => {
              setEditing(c);
              setOpen(true);
            }}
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
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            Carica un file Excel (.xlsx) o CSV con queste colonne (in qualsiasi
            ordine, nomi case-insensitive):
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-xs">
            <li>
              <code className="font-mono">Categoria</code> (o{" "}
              <code className="font-mono">Nome</code>) — il nome della categoria
            </li>
            <li>
              <code className="font-mono">Tipo</code> (o{" "}
              <code className="font-mono">Tipologia</code>) — accetta valori
              come {`"Entrata"`}, {`"Uscita"`}, {`"income"`}, {`"expense"`}
            </li>
            <li>
              <code className="font-mono">Colore</code> — opzionale, codice esadecimale
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Edit/Create dialog */}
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
              {editing ? "Modifica categoria" : "Nuova categoria"}
            </DialogTitle>
            <DialogDescription>
              Le categorie compaiono nei menu di selezione di movimenti e
              budget.
            </DialogDescription>
          </DialogHeader>
          <CategoryForm
            initial={editing ?? undefined}
            onCancel={() => {
              setOpen(false);
              setEditing(null);
            }}
            onSubmit={async (vals) => {
              if (editing) {
                await store.updateCategory({ ...editing, ...vals });
                toast.success("Categoria aggiornata");
              } else {
                await store.addCategory(vals);
                toast.success("Categoria creata");
              }
              setOpen(false);
              setEditing(null);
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
                <span className="flex-1 truncate">{r.name}</span>
                {r.color ? (
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: r.color }}
                  />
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

function CategoriesGrid({
  categories,
  onEdit,
  onDelete,
}: {
  categories: Category[];
  onEdit: (c: Category) => void;
  onDelete: (c: Category) => void;
}) {
  if (categories.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="Nessuna categoria"
        description="Aggiungi una categoria manualmente oppure importa un file Excel/CSV."
      />
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((c) => (
        <div
          key={c.id}
          className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-soft-lg"
        >
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
            style={{ background: c.color ?? pickColor(c.name) }}
          >
            {c.kind === "income" ? (
              <ArrowUpRight className="h-4 w-4" strokeWidth={2.5} />
            ) : (
              <ArrowDownRight className="h-4 w-4" strokeWidth={2.5} />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium">{c.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {c.kind === "income" ? "Entrata" : "Uscita"}
            </p>
          </div>
          <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => onEdit(c)}
              aria-label="Modifica"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-expense"
              onClick={() => onDelete(c)}
              aria-label="Elimina"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

function CategoryForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: Category;
  onSubmit: (values: {
    name: string;
    kind: TransactionKind;
    color?: string;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = React.useState(initial?.name ?? "");
  const [kind, setKind] = React.useState<TransactionKind>(
    initial?.kind ?? "expense"
  );
  const [color, setColor] = React.useState<string>(
    initial?.color ?? CATEGORY_PALETTE[0]
  );
  const [submitting, setSubmitting] = React.useState(false);

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({ name: name.trim(), kind, color });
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
        />
      </div>
      <div className="space-y-1.5">
        <Label>Tipologia</Label>
        <Select
          value={kind}
          onValueChange={(v) => setKind(v as TransactionKind)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="expense">Uscita</SelectItem>
            <SelectItem value="income">Entrata</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Colore</Label>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`h-8 w-8 rounded-full border-2 transition-transform duration-200 hover:scale-110 ${color === c ? "border-foreground/60 scale-110" : "border-transparent"}`}
              style={{ background: c }}
              aria-label={`Colore ${c}`}
            />
          ))}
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
