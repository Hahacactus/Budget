"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Vendor } from "@/lib/types";
import { CATEGORY_PALETTE } from "@/components/charts/colors";
import { cn } from "@/lib/utils";
import { nextAvailableColor } from "@/lib/color-picker";
import { IconPicker } from "@/components/ui/icon-picker";
import { EntityIcon } from "@/components/ui/entity-icon";

export function VendorForm({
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
    icon?: string | null;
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
  const [icon, setIcon] = React.useState<string | null>(initial?.icon ?? null);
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
    values: { name: string; color?: string; icon?: string | null; notes?: string };
  } | null>(null);

  const actuallySave = async (values: {
    name: string;
    color?: string;
    icon?: string | null;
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
      icon,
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
        <Label>Icona</Label>
        <div className="flex items-start gap-3">
          <EntityIcon
            id={initial?.id ?? "preview"}
            name={name || "?"}
            icon={icon}
            color={color}
            size="lg"
          />
          <IconPicker value={icon} onChange={setIcon} />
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
