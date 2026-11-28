"use client";

import * as React from "react";
import { Search, ChevronRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { pickColor } from "@/components/charts/colors";
import { cn, isCoarsePointer } from "@/lib/utils";

// -----------------------------------------------------------------------------
// SearchPicker: la «lente». Una finestra con un campo che filtra a digitazione
// una lista (categorie, fornitori, padri…): tocco su un risultato → onSelect e
// si chiude. Il filtro guarda nome, padre e sottotitolo, così «Animali» trova
// anche «Animali › Vario».
//
// 🔴 **Una FINESTRA propria, non un popover attaccato alla lente** — come la
// creazione al volo col «+». Il popover viveva fuori dal dialog del movimento,
// e il dialog blocca lo scorrimento di tutto ciò che non è suo: sul telefono
// l'elenco dei risultati non scorreva col dito. Ancorato sotto alla lente,
// poi, finiva dietro la tastiera appena si toccava il campo, oppure Radix lo
// ribaltava sopra e ne tagliava un pezzo. Una finestra figlia ha il suo blocco
// dello scorrimento, e dentro di lei l'elenco scorre.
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
  const coarse = isCoarsePointer();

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

  // Chiudendo si svuota il campo: la prossima apertura non eredita il filtro.
  const setOpenAndReset = (o: boolean) => {
    setOpen(o);
    if (!o) setQuery("");
  };

  const handlePick = (id: string) => {
    onSelect(id);
    setOpenAndReset(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpenAndReset}>
      <DialogTrigger asChild>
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
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        // I tocchi qui dentro non devono risalire (per React i portali hanno
        // ancora come antenato il modulo del movimento).
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "flex w-[calc(100%-2rem-env(safe-area-inset-left)-env(safe-area-inset-right))] max-w-sm md:max-w-lg flex-col gap-3 overflow-hidden rounded-2xl p-4",
          // Al tocco IN ALTO, non al centro: l'elenco si riempie scrivendo.
          // Con la tastiera su KeyboardSync le dà spazio in fondo, così
          // l'elenco finisce sopra la tastiera e l'ultimo risultato si
          // raggiunge scorrendo, senza chiuderla.
          coarse &&
            "top-[calc(env(safe-area-inset-top)+0.75rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-1.5rem)] translate-y-0"
        )}
      >
        <DialogTitle className="pr-8 text-sm font-medium">{title}</DialogTitle>
        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            aria-label={ariaLabel}
            className="pl-8"
            // Al tocco niente autofocus: aprirebbe la tastiera prima di aver
            // visto l'elenco, che spesso basta scorrere. Col mouse sì.
            autoFocus={!coarse}
            enterKeyHint="search"
            onKeyDown={(e) => {
              // Invio: con un solo risultato lo si sceglie subito.
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                if (filtered.length === 1) handlePick(filtered[0].id);
              }
            }}
          />
        </div>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 [-webkit-overflow-scrolling:touch]">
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
                      // Col mouse il campo tiene il cursore: toglierlo al
                      // primo clic spostava la finestra (sul Mac spariva la
                      // barra della tastiera) e il clic andava perso, ne
                      // servivano due (4 novembre).
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handlePick(it.id)}
                      className={cn(
                        // 44 px: il minimo per un dito (linee guida Apple).
                        "flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors",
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
                        <span className="text-xs text-muted-foreground">↳</span>
                      ) : null}
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: pickColor(it.id, it.color) }}
                      />
                      {it.parentName ? (
                        <span className="inline-flex min-w-0 max-w-[45%] shrink items-center gap-0.5 text-muted-foreground/80">
                          <span className="truncate">{it.parentName}</span>
                          <ChevronRight className="h-3 w-3 shrink-0 opacity-70" />
                        </span>
                      ) : null}
                      <span className="min-w-0 line-clamp-2 [overflow-wrap:anywhere]">{it.name}</span>
                      {it.sublabel ? (
                        <span className="ml-1 shrink-0 text-[10px] text-muted-foreground">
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
      </DialogContent>
    </Dialog>
  );
}
