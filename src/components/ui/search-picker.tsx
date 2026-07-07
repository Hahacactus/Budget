"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Search, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { pickColor } from "@/components/charts/colors";
import { cn } from "@/lib/utils";

// -----------------------------------------------------------------------------
// SearchPicker: popover con Input testuale per filtrare a digitazione una
// lista di item (categorie, fornitori, conti, ecc.). Bottone trigger con
// icona lente. Click su un risultato → onSelect + chiude. Match su nome E
// parentName E sublabel così cercare "Animali" trova anche "Animali > Vario".
//
// Estratto da transaction-form.tsx per essere riusato in /categories,
// /vendors e ovunque serva la coerenza visiva della "lente di ricerca".
// -----------------------------------------------------------------------------

export interface SearchPickerItemBase {
  id: string;
  name: string;
  color?: string;
  /** Se presente, viene mostrato come prefisso "Padre › Figlia" nel risultato.
   *  Usato per categoria sotto-tipo. Anche cercato nel match. */
  parentName?: string;
  /** Etichetta secondaria es. "(sistema)" per fornitore Sconosciuto. */
  sublabel?: string;
  /** Indentazione visiva (0 top-level, 1 sotto-cat). */
  depth?: number;
}

interface SearchPickerProps {
  items: SearchPickerItemBase[];
  currentId: string;
  placeholder: string;
  title: string;
  ariaLabel: string;
  emptyText: string;
  onSelect: (id: string) => void;
  /** Variante di rendering del trigger. "icon" (default, 10x10) per accanto a
   *  Select, "inline" per usi più compatti. */
  triggerSize?: "icon" | "compact";
}

export function SearchPicker({
  items,
  currentId,
  placeholder,
  title,
  ariaLabel,
  emptyText,
  onSelect,
  triggerSize = "icon",
}: SearchPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Quando chiudo, pulisco la query così la prossima apertura non eredita
  // il filtro precedente.
  React.useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  // Quando apro, focus sull'input SOLO su desktop (pointer fine). Su touch NON
  // auto-focus: aprirebbe la tastiera che coprirebbe il popover (ancorato sotto
  // il trigger), nascondendo campo di ricerca e risultati. Su mobile l'utente
  // tocca il campo quando vuole e il browser lo porta in vista.
  React.useEffect(() => {
    if (!open) return;
    const finePointer =
      typeof window !== "undefined" &&
      !!window.matchMedia?.("(pointer: fine)")?.matches;
    if (!finePointer) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [open]);

  const filtered = React.useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return items;
    return items.filter((it) => {
      const hay = [it.name, it.parentName ?? "", it.sublabel ?? ""]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, query]);

  const handlePick = (id: string) => {
    onSelect(id);
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            triggerSize === "icon"
              ? "flex h-10 w-10 items-center justify-center rounded-xl border border-input bg-card shadow-inset shrink-0"
              : "flex h-8 w-8 items-center justify-center rounded-lg border border-input bg-card shrink-0",
            "hover:bg-secondary transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          )}
          aria-label={ariaLabel}
          title={title}
        >
          <Search
            className={cn(
              triggerSize === "icon" ? "h-4 w-4" : "h-3.5 w-3.5",
              "text-muted-foreground"
            )}
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            "z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-soft-lg",
            "flex flex-col max-h-[min(24rem,var(--radix-popover-content-available-height))] overflow-hidden",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-1 flex-col gap-2 min-h-0">
            <div className="relative shrink-0">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                aria-label={ariaLabel}
                className="pl-8"
                onKeyDown={(e) => {
                  // Enter: se c'è un solo risultato, selezionalo subito.
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    if (filtered.length === 1) {
                      handlePick(filtered[0].id);
                    }
                  }
                  // Esc: chiudi.
                  if (e.key === "Escape") {
                    setOpen(false);
                  }
                }}
              />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto -mx-1 px-1">
              {filtered.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                  {emptyText}
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {filtered.map((it) => {
                    const isCurrent = it.id === currentId;
                    return (
                      <li key={it.id}>
                        <button
                          type="button"
                          onClick={() => handlePick(it.id)}
                          className={cn(
                            "w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                            isCurrent
                              ? "bg-accent text-accent-foreground"
                              : "hover:bg-secondary/70"
                          )}
                          style={
                            it.depth && it.depth > 0
                              ? { paddingLeft: `${10 + it.depth * 14}px` }
                              : undefined
                          }
                        >
                          {it.depth && it.depth > 0 ? (
                            <span className="text-muted-foreground text-xs">
                              ↳
                            </span>
                          ) : null}
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ background: pickColor(it.id, it.color) }}
                          />
                          {it.parentName ? (
                            <span className="text-muted-foreground/80 inline-flex items-center gap-0.5">
                              {it.parentName}
                              <ChevronRight className="h-3 w-3 opacity-70" />
                            </span>
                          ) : null}
                          <span className="truncate">{it.name}</span>
                          {it.sublabel ? (
                            <span className="ml-1 text-[10px] text-muted-foreground">
                              {it.sublabel}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
