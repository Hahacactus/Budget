"use client";

import * as React from "react";
import {
  Plus,
  Trash2,
  Pencil,
  Store as StoreIcon,
  Search,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { UNKNOWN_VENDOR_ID } from "@/lib/seed";
import { cn } from "@/lib/utils";

export default function VendorsPage() {
  const store = useStore();
  const toast = useToast();

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Vendor | null>(null);
  const [search, setSearch] = React.useState("");

  // Conteggio movimenti per fornitore: utile per ordinare e capire quali
  // fornitori sono "vivi" e quali no.
  const txCountByVendor = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const t of store.transactions) {
      const id = t.vendorId ?? UNKNOWN_VENDOR_ID;
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [store.transactions]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = store.vendors.slice();
    // Sistema sempre in cima per facilità
    list.sort((a, b) => {
      if (a.isSystem && !b.isSystem) return -1;
      if (!a.isSystem && b.isSystem) return 1;
      // Poi per numero movimenti (più usati prima)
      const ca = txCountByVendor.get(a.id) ?? 0;
      const cb = txCountByVendor.get(b.id) ?? 0;
      if (ca !== cb) return cb - ca;
      return a.name.localeCompare(b.name);
    });
    if (!q) return list;
    return list.filter((v) => v.name.toLowerCase().includes(q));
  }, [store.vendors, search, txCountByVendor]);

  return (
    <div>
      <PageHeader
        title="Fornitori"
        description="Esercizi e controparti dove fai i tuoi pagamenti o da cui ricevi entrate. Compaiono nei menu di nuovo movimento."
        actions={
          <Button onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus className="h-4 w-4" />
            Nuovo fornitore
          </Button>
        }
      />

      <Card className="mb-4">
        <CardContent className="p-3 md:p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca fornitore..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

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
                  : "Aggiungi il primo fornitore per popolare il menu dei movimenti."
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
            return (
              <Card key={v.id} className="overflow-hidden">
                <div className="group flex items-center gap-3 px-3 py-3">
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
                      <Badge variant="outline" className="text-[10px]">
                        {count} {count === 1 ? "movimento" : "movimenti"}
                      </Badge>
                    </div>
                    {v.notes ? (
                      <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
                        {v.notes}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        setEditing(v);
                        setOpen(true);
                      }}
                      aria-label="Modifica"
                      // anche il sistema può essere editato per cambiare colore/note,
                      // il form vieta solo il rename del nome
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
              }
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VendorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: Vendor;
  onSubmit: (values: {
    name: string;
    color?: string;
    notes?: string;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = React.useState(initial?.name ?? "");
  const [color, setColor] = React.useState<string>(
    initial?.color ?? CATEGORY_PALETTE[0]
  );
  const [notes, setNotes] = React.useState<string>(initial?.notes ?? "");
  const [submitting, setSubmitting] = React.useState(false);
  const isSystem = !!initial?.isSystem;

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        color,
        notes: notes.trim() || undefined,
      });
    } finally {
      setSubmitting(false);
    }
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
