"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Pencil,
  Store as StoreIcon,
  Search,
  ShieldCheck,
  Upload,
  FileSpreadsheet,
  CheckSquare,
  Square,
  X,
  Eraser,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { CATEGORY_PALETTE, pickColor } from "@/components/charts/colors";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { getSystemVendorId } from "@/lib/seed";
import { parseVendorsFile, type VendorImportRow } from "@/lib/import";
import { cn } from "@/lib/utils";
import { nextAvailableColor } from "@/lib/color-picker";
import { AlertTriangle } from "lucide-react";

export default function VendorsPage() {
  const store = useStore();
  const toast = useToast();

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
        toast.error(
          "File vuoto",
          "Non sono stati trovati fornitori validi. Controlla l'intestazione del file."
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
    try {
      const inserted = await store.importVendors(preview);
      const skipped = preview.length - inserted;
      toast.success(
        `${inserted} fornitori importati`,
        skipped > 0 ? `${skipped} duplicati ignorati` : undefined
      );
      setPreview(null);
    } catch (err) {
      const msg = (err as Error)?.message ?? String(err);
      if (isSchemaMissingError(err)) {
        toast.error(
          "Schema Supabase da aggiornare",
          "Manca la tabella vendors. Click sul bottone per applicare il fix.",
          {
            label: "Copia SQL e apri Supabase",
            onClick: async () => {
              const { copied } = await applySchemaFix();
              toast.info(
                copied ? "SQL copiato" : "SQL Editor aperta",
                copied ? "Su Supabase: Cmd+V e Run." : "Copia manualmente lo SQL."
              );
            },
          }
        );
      } else {
        toast.error("Import fornitori fallito", msg);
      }
    }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `Eliminare ${ids.length} fornitori? I movimenti collegati passeranno al fornitore "Sconosciuto". Operazione irreversibile.`
      )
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
        `${okCount} eliminati, ${failCount} falliti`,
        "Alcuni fornitori (sistema) non sono eliminabili."
      );
    } else {
      toast.success(`${okCount} fornitori eliminati`);
    }
  };

  return (
    <div>
      <PageHeader
        title="Fornitori"
        description="Esercizi e controparti dove fai i tuoi pagamenti o da cui ricevi entrate. Compaiono nei menu di nuovo movimento."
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
              Nuovo fornitore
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
                placeholder="Cerca fornitore..."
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
                {allSelected ? "Deseleziona tutti" : "Seleziona tutti"}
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
                {selected.size} {selected.size === 1 ? "selezionato" : "selezionati"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelected(new Set())}
              >
                <X className="h-3.5 w-3.5" />
                Deseleziona
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-expense border-expense/40 hover:bg-expense-soft"
                onClick={handleBulkDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Elimina selezionati
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8">
            <EmptyState
              icon={StoreIcon}
              title={
                search
                  ? "Nessun fornitore corrispondente"
                  : "Nessun fornitore registrato"
              }
              description={
                search
                  ? "Prova a cambiare i criteri di ricerca."
                  : "Aggiungi il primo fornitore o importa un Excel."
              }
              action={
                search
                  ? undefined
                  : {
                      label: "Nuovo fornitore",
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
                    inSelectionMode
                      ? "cursor-pointer hover:bg-secondary/40 transition-colors"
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
                      aria-label={`Seleziona ${v.name}`}
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <div className="w-4 shrink-0" />
                  )}
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-white shrink-0"
                    style={{ background: v.color ?? pickColor(v.name) }}
                  >
                    <StoreIcon className="h-4 w-4" strokeWidth={2.5} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="truncate text-sm font-medium">{v.name}</p>
                      {v.isSystem ? (
                        <Badge variant="outline" className="gap-1 text-[10px]">
                          <ShieldCheck className="h-3 w-3" />
                          sistema
                        </Badge>
                      ) : null}
                      <Badge
                        variant={hasOrphans ? "warn" : "outline"}
                        className="text-[10px]"
                      >
                        {count} {count === 1 ? "movimento" : "movimenti"}
                      </Badge>
                    </div>
                    {hasOrphans ? (
                      <p className="mt-0.5 text-[11px] text-warn flex items-center gap-1">
                        <Eraser className="h-3 w-3" />
                        Movimenti orfani da pulire — usa il pulsante a destra.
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
                        title={`Elimina i ${count} movimenti collegati a "${v.name}" (mantiene il fornitore)`}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `Eliminare TUTTI i ${count} movimenti collegati a "${v.name}"? Il fornitore resta. Operazione irreversibile.`
                            )
                          )
                            return;
                          try {
                            const deleted =
                              await store.deleteTransactionsByVendor(v.id);
                            toast.success(
                              `${deleted} movimenti eliminati`,
                              `Tutti i movimenti di "${v.name}" sono stati rimossi.`
                            );
                          } catch (err) {
                            toast.error(
                              "Eliminazione movimenti non riuscita",
                              String((err as Error).message ?? err)
                            );
                          }
                        }}
                        aria-label="Elimina movimenti collegati"
                      >
                        <Eraser className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        setEditing(v);
                        setOpen(true);
                      }}
                      aria-label="Modifica"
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
                              `Eliminare il fornitore "${v.name}"? I ${count} movimenti collegati passeranno al fornitore "Sconosciuto".`
                            )
                          ) {
                            try {
                              await store.deleteVendor(v.id);
                              toast.success("Fornitore eliminato");
                            } catch (err) {
                              toast.error(
                                "Eliminazione non riuscita",
                                String((err as Error).message ?? err)
                              );
                            }
                          }
                        }}
                        aria-label="Elimina"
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
            Formato file accettato per import
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            Carica un file Excel (.xlsx) o CSV con queste colonne (in qualsiasi
            ordine, nomi case-insensitive):
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-xs">
            <li>
              <code className="font-mono">Fornitore</code> (o{" "}
              <code className="font-mono">Nome</code>) — il nome del fornitore
            </li>
            <li>
              <code className="font-mono">Colore</code> — opzionale, codice
              esadecimale (#RRGGBB)
            </li>
            <li>
              <code className="font-mono">Note</code> (o{" "}
              <code className="font-mono">Descrizione</code>) — opzionale, testo
              libero
            </li>
          </ul>
          <p className="text-[11px] mt-2">
            I fornitori già esistenti (stesso nome case-insensitive) vengono
            ignorati: nessun rischio di duplicati.
          </p>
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
              {editing ? "Modifica fornitore" : "Nuovo fornitore"}
            </DialogTitle>
            <DialogDescription>
              I fornitori sono le entità da cui spendi (es. Esselunga, Enel) o
              da cui ricevi entrate (es. Datore di lavoro). Ogni movimento ne
              richiede uno.
            </DialogDescription>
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
                    notes: vals.notes,
                  });
                  toast.success("Fornitore aggiornato");
                } else {
                  await store.addVendor(vals);
                  toast.success(`"${vals.name}" creato`);
                }
                setOpen(false);
                setEditing(null);
              } catch (err) {
                console.error("Salvataggio fornitore fallito:", err);
                const msg = (err as Error)?.message ?? String(err);
                if (isSchemaMissingError(err)) {
                  toast.error(
                    "Schema Supabase da aggiornare",
                    "Click sul bottone: copio lo SQL fix e apro la SQL Editor.",
                    {
                      label: "Copia SQL e apri Supabase",
                      onClick: async () => {
                        const { copied } = await applySchemaFix();
                        toast.info(
                          copied
                            ? "SQL copiato negli appunti"
                            : "SQL Editor aperta",
                          copied
                            ? "Vai sulla tab di Supabase, fai Cmd+V e Run."
                            : "Copia manualmente lo SQL se serve."
                        );
                      },
                    }
                  );
                } else {
                  toast.error("Salvataggio non riuscito", msg);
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
            <DialogTitle>Anteprima importazione fornitori</DialogTitle>
            <DialogDescription>
              {preview?.length ?? 0} fornitori pronti all&apos;importazione. I
              duplicati (stesso nome case-insensitive) saranno ignorati.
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
              Annulla
            </Button>
            <Button onClick={confirmImport}>Importa</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VendorForm({
  initial,
  allVendors,
  onSubmit,
  onCancel,
}: {
  initial?: Vendor;
  allVendors: Vendor[];
  onSubmit: (values: {
    name: string;
    color?: string;
    notes?: string;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = React.useState(initial?.name ?? "");
  // Auto-color: primo colore palette non usato tra i fornitori esistenti.
  // Evita il "tutto blu" quando se ne creano molti senza scegliere il colore.
  const usedColors = React.useMemo(
    () => allVendors.map((v) => v.color),
    [allVendors]
  );
  const [color, setColor] = React.useState<string>(
    initial?.color ?? nextAvailableColor(usedColors, allVendors.length)
  );
  const [notes, setNotes] = React.useState<string>(initial?.notes ?? "");
  const [submitting, setSubmitting] = React.useState(false);
  const isSystem = !!initial?.isSystem;

  // Duplicate check: cerca fornitori con stesso nome (case-insensitive), ESCLUSO
  // sé stesso quando in modifica.
  const findDuplicates = (n: string): Vendor[] => {
    const needle = n.toLowerCase().trim();
    if (!needle) return [];
    return allVendors.filter(
      (v) =>
        v.id !== initial?.id &&
        v.name.toLowerCase().trim() === needle
    );
  };
  const [pendingDup, setPendingDup] = React.useState<{
    matches: Vendor[];
    values: { name: string; color?: string; notes?: string };
  } | null>(null);

  const actuallySave = async (values: {
    name: string;
    color?: string;
    notes?: string;
  }) => {
    setSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setSubmitting(false);
    }
  };

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const values = {
      name: name.trim(),
      color,
      notes: notes.trim() || undefined,
    };
    // Su modifica del proprio fornitore (rinomina): se il nuovo nome combacia
    // con uno esistente diverso, è duplicato.
    const dups = findDuplicates(values.name);
    if (dups.length > 0) {
      setPendingDup({ matches: dups, values });
      return;
    }
    await actuallySave(values);
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="vendor-name">Nome</Label>
        <Input
          id="vendor-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="es. Esselunga, Enel, Datore di lavoro..."
          required
          autoFocus={!isSystem}
          disabled={isSystem}
        />
        {isSystem ? (
          <p className="text-xs text-muted-foreground">
            Il fornitore di sistema non può essere rinominato. Puoi però cambiare
            colore e note.
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label>Colore</Label>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={cn(
                "h-8 w-8 rounded-full border-2 transition-transform duration-200 hover:scale-110",
                color === c
                  ? "border-foreground/60 scale-110"
                  : "border-transparent"
              )}
              style={{ background: c }}
              aria-label={`Colore ${c}`}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="vendor-notes">Note (opzionale)</Label>
        <Textarea
          id="vendor-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Es. supermercato di fiducia, partita IVA, IBAN..."
          rows={2}
        />
      </div>

      {pendingDup ? (
        <div className="rounded-xl border border-warn/40 bg-warn-soft px-3 py-3 space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-warn shrink-0 mt-0.5" />
            <div className="flex-1 text-xs space-y-1">
              <p className="font-medium text-foreground">
                Esiste già un fornitore con questo nome
              </p>
              <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
                {pendingDup.matches.map((m) => (
                  <li key={m.id}>
                    {m.name}
                    {m.isSystem ? " (sistema)" : ""}
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground">
                Vuoi crearlo comunque (avrai due fornitori con lo stesso nome)
                o annullare?
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setPendingDup(null)}
            >
              Annulla
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={async () => {
                const vals = pendingDup.values;
                setPendingDup(null);
                await actuallySave(vals);
              }}
            >
              Crea comunque
            </Button>
          </div>
        </div>
      ) : null}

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
