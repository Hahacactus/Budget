"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Search, X, LayoutGrid } from "lucide-react";
import { ICON_GROUPS, COMMON_ICON_KEYS, getIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { Input } from "./input";

// =============================================================================
// IconPicker — selettore icona per categorie/fornitori. Mostra le icone più
// comuni "in chiaro" + un bottone "Tutte" che apre un popover ricercabile con
// tutte le icone raggruppate. Pulsante X per "nessuna icona".
// =============================================================================

function IconButton({
  k,
  selected,
  onClick,
}: {
  k: string;
  selected: boolean;
  onClick: () => void;
}) {
  const Icon = getIcon(k);
  if (!Icon) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={k}
      title={k}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
        selected
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
      )}
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
    </button>
  );
}

export function IconPicker({
  value,
  onChange,
}: {
  value?: string | null;
  onChange: (key: string | null) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");

  // Comuni + l'eventuale selezionata (se non già tra i comuni) così resta visibile.
  const commons = React.useMemo(() => {
    const set = [...COMMON_ICON_KEYS];
    if (value && !set.includes(value)) set.unshift(value);
    return set;
  }, [value]);

  const filteredGroups = React.useMemo(() => {
    const needle = q.toLowerCase().trim();
    if (!needle) return ICON_GROUPS;
    return ICON_GROUPS.map((g) => ({
      ...g,
      keys: g.keys.filter(
        (k) => k.includes(needle) || g.label.toLowerCase().includes(needle)
      ),
    })).filter((g) => g.keys.length > 0);
  }, [q]);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(null)}
        title="Nessuna icona"
        aria-label="Nessuna icona"
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
          !value
            ? "border-primary bg-primary/10 text-primary"
            : "border-border bg-card text-muted-foreground hover:bg-secondary"
        )}
      >
        <X className="h-4 w-4" />
      </button>
      {commons.map((k) => (
        <IconButton
          key={k}
          k={k}
          selected={value === k}
          onClick={() => onChange(k)}
        />
      ))}
      <Popover.Root
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setQ("");
        }}
      >
        <Popover.Trigger asChild>
          <button
            type="button"
            title="Tutte le icone"
            className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          >
            <LayoutGrid className="h-4 w-4" /> Tutte
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={8}
            className="z-50 w-[300px] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-soft-lg"
          >
            <div className="relative mb-2">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cerca icona…"
                className="pl-8 h-9"
                autoFocus
              />
            </div>
            <div className="max-h-[280px] overflow-y-auto space-y-3 pr-1">
              {filteredGroups.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  Nessuna icona trovata
                </p>
              ) : (
                filteredGroups.map((g) => (
                  <div key={g.label}>
                    <p className="text-[11px] font-medium text-muted-foreground mb-1.5">
                      {g.label}
                    </p>
                    <div className="grid grid-cols-7 gap-1.5">
                      {g.keys.map((k) => (
                        <IconButton
                          key={k}
                          k={k}
                          selected={value === k}
                          onClick={() => {
                            onChange(k);
                            setOpen(false);
                          }}
                        />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
