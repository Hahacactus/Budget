"use client";

import * as React from "react";
import { Search, X, LayoutGrid } from "lucide-react";
import { ICON_GROUPS, COMMON_ICON_KEYS, getIcon, iconMatches } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import { Input } from "./input";

// =============================================================================
// IconPicker — selettore icona INLINE (niente popover portalato: dentro a un
// Dialog un popover viene "scroll-locked" e si riposiziona quando filtri).
// Mostra le icone comuni + bottone "Tutte" che apre un pannello inline con
// ricerca e griglia scrollabile (lo scroll funziona perché è dentro il
// contenuto del dialog). `compact` = solo comuni (per i mini-form al volo).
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
  compact = false,
}: {
  value?: string | null;
  onChange: (key: string | null) => void;
  /** Solo icone comuni, senza pannello "Tutte" (per i form di creazione rapida). */
  compact?: boolean;
}) {
  const t = useT();
  const [expanded, setExpanded] = React.useState(false);
  const [q, setQ] = React.useState("");

  // Comuni + l'eventuale selezionata (se non già tra le comuni) così resta visibile.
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
      keys: g.keys.filter((k) => iconMatches(k, g.label, needle)),
    })).filter((g) => g.keys.length > 0);
  }, [q]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(null)}
          title={t("iconpicker.none")}
          aria-label={t("iconpicker.none")}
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
        {!compact ? (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
              expanded
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
          >
            <LayoutGrid className="h-4 w-4" />{" "}
            {expanded ? t("common.close") : t("common.all")}
          </button>
        ) : null}
      </div>

      {!compact && expanded ? (
        <div className="rounded-xl border border-border bg-secondary/30 p-2">
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("iconpicker.search")}
              className="pl-8 h-9"
            />
          </div>
          <div className="max-h-[240px] overflow-y-auto space-y-3 pr-1">
            {filteredGroups.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                {t("iconpicker.notFound")}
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
                        onClick={() => onChange(k)}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
