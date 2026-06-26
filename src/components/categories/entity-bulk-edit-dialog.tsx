"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORY_PALETTE } from "@/components/charts/colors";
import { IconPicker } from "@/components/ui/icon-picker";
import { cn } from "@/lib/utils";
import type { Category, TransactionKind } from "@/lib/types";

// =============================================================================
// EntityBulkEditDialog — modifica in blocco di N categorie/fornitori selezionati.
// Si spuntano solo i campi da cambiare. Per i FORNITORI: colore + icona. Per le
// CATEGORIE anche tipo (entrata/uscita) e spostamento sotto un padre.
// =============================================================================

const NO_PARENT = "__none__";

export interface BulkEntityChanges {
  color?: string;
  icon?: string | null;
  kind?: TransactionKind;
  parentId?: string | null;
}

export function EntityBulkEditDialog({
  open,
  onOpenChange,
  count,
  mode,
  categories,
  onApply,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  count: number;
  mode: "category" | "vendor";
  /** Categorie esistenti (per il select padre, solo mode="category"). */
  categories?: Category[];
  onApply: (changes: BulkEntityChanges) => Promise<void>;
}) {
  const isCategory = mode === "category";
  const [changeColor, setChangeColor] = React.useState(false);
  const [color, setColor] = React.useState<string>(CATEGORY_PALETTE[0]);
  const [changeIcon, setChangeIcon] = React.useState(false);
  const [icon, setIcon] = React.useState<string | null>(null);
  const [changeKind, setChangeKind] = React.useState(false);
  const [kind, setKind] = React.useState<TransactionKind>("expense");
  const [changeParent, setChangeParent] = React.useState(false);
  const [parentId, setParentId] = React.useState<string>(NO_PARENT);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setChangeColor(false);
    setChangeIcon(false);
    setChangeKind(false);
    setChangeParent(false);
    setColor(CATEGORY_PALETTE[0]);
    setIcon(null);
    setKind("expense");
    setParentId(NO_PARENT);
  }, [open]);

  // Padri candidati: top-level; se sto anche cambiando il tipo, filtro su quello.
  const parents = React.useMemo(
    () =>
      (categories ?? []).filter(
        (c) => !c.parentId && (!changeKind || c.kind === kind)
      ),
    [categories, changeKind, kind]
  );

  const hasChanges =
    changeColor ||
    changeIcon ||
    (isCategory && (changeKind || changeParent));

  const apply = async () => {
    const changes: BulkEntityChanges = {};
    if (changeColor) changes.color = color;
    if (changeIcon) changes.icon = icon;
    if (isCategory && changeKind) changes.kind = kind;
    if (isCategory && changeParent)
      changes.parentId = parentId === NO_PARENT ? null : parentId;
    setSubmitting(true);
    try {
      await onApply(changes);
    } finally {
      setSubmitting(false);
    }
  };

  const checkbox = (
    checked: boolean,
    onChange: (v: boolean) => void,
    label: string
  ) => (
    <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[hsl(var(--primary))]"
      />
      {label}
    </label>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Modifica {count} {isCategory ? "categorie" : "fornitori"} in blocco
          </DialogTitle>
          <DialogDescription>
            Spunta solo i campi da cambiare: verranno applicati a TUTTI i
            selezionati.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {/* Colore */}
          <div className="space-y-2">
            {checkbox(changeColor, setChangeColor, "Colore")}
            {changeColor ? (
              <div className="flex flex-wrap gap-2 pl-6">
                {CATEGORY_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 transition-transform hover:scale-110",
                      color === c
                        ? "border-foreground/60 scale-110"
                        : "border-transparent"
                    )}
                    style={{ background: c }}
                    aria-label={`Colore ${c}`}
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* Icona */}
          <div className="space-y-2">
            {checkbox(changeIcon, setChangeIcon, "Icona")}
            {changeIcon ? (
              <div className="pl-6">
                <IconPicker value={icon} onChange={setIcon} />
              </div>
            ) : null}
          </div>

          {isCategory ? (
            <>
              {/* Tipo */}
              <div className="space-y-2">
                {checkbox(changeKind, setChangeKind, "Tipo (entrata/uscita)")}
                {changeKind ? (
                  <div className="pl-6">
                    <Select
                      value={kind}
                      onValueChange={(v) => setKind(v as TransactionKind)}
                    >
                      <SelectTrigger className="w-44">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="expense">Uscita</SelectItem>
                        <SelectItem value="income">Entrata</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
              </div>

              {/* Sposta sotto un padre */}
              <div className="space-y-2">
                {checkbox(changeParent, setChangeParent, "Sposta sotto…")}
                {changeParent ? (
                  <div className="pl-6 space-y-1.5">
                    <Select value={parentId} onValueChange={setParentId}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_PARENT}>
                          Nessuna (rendi principale)
                        </SelectItem>
                        {parents.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">
                      Le categorie che hanno già sotto-categorie non vengono
                      spostate (max 1 livello).
                    </p>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={apply} disabled={!hasChanges || submitting}>
            {submitting ? "Applico…" : `Applica a ${count}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
