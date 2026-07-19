"use client";

// =============================================================================
// filter-combobox.tsx — filtro con RICERCA DIGITABILE (categoria/fornitore).
// =============================================================================
// Chiuso è un bottone identico al trigger dei Select; al clic DIVENTA una barra
// di ricerca nello stesso posto (input auto-focus, cursore lampeggiante) con la
// tendina dei risultati ordinati per SOMIGLIANZA alla query (esatto > inizia
// con > inizio parola > contiene > sottosequenza). Esc/blur richiudono senza
// cambiare nulla; frecce + Invio selezionano da tastiera. Zero dipendenze.
// =============================================================================

import * as React from "react";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ComboOption {
  value: string;
  /** Etichetta mostrata e usata per la ricerca (es. "Spesa ↳ Supermercato"). */
  label: string;
  /** Suffisso muto, non cercabile (es. "(di sistema)"). */
  sublabel?: string;
  /** Pallino colorato (già risolto con pickColor dal chiamante). */
  color?: string;
}

/** Normalizza per il match: minuscole, senza accenti. */
function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** true se `q` è sottosequenza di `s` (lettere in ordine, anche sparse). */
function isSubsequence(q: string, s: string): boolean {
  let i = 0;
  for (const ch of s) {
    if (ch === q[i]) i++;
    if (i === q.length) return true;
  }
  return false;
}

/** Punteggio di somiglianza query→etichetta (0 = nessun match). */
function score(query: string, label: string): number {
  const q = fold(query);
  const l = fold(label);
  if (!q) return 1;
  if (l === q) return 100;
  if (l.startsWith(q)) return 80;
  // inizio di una parola interna ("super" → "spesa supermercato")
  if (l.split(/[\s↳·/-]+/).some((w) => w.startsWith(q))) return 70;
  if (l.includes(q)) return 60;
  if (q.length >= 2 && isSubsequence(q, l)) return 35;
  return 0;
}

export function FilterCombobox({
  value,
  options,
  allLabel,
  displayLabel,
  onChange,
  ariaLabel,
}: {
  /** Valore selezionato ("all" = nessun filtro). */
  value: string;
  options: ComboOption[];
  /** Etichetta dell'opzione "tutti" (es. "Tutte le categorie"). */
  allLabel: string;
  /** Etichetta da mostrare a bottone chiuso (calcolata dal chiamante). */
  displayLabel: string;
  onChange: (value: string) => void;
  ariaLabel: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [highlight, setHighlight] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Risultati ordinati per somiglianza; l'opzione "tutti" resta appuntata in
  // cima (sempre raggiungibile). A parità di punteggio, ordine alfabetico.
  const results = React.useMemo(() => {
    const ranked = options
      .map((o) => ({ o, s: score(query, o.label) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s || a.o.label.localeCompare(b.o.label))
      .map((r) => r.o);
    return ranked;
  }, [options, query]);

  const items: ComboOption[] = React.useMemo(
    () => [{ value: "all", label: allLabel }, ...results],
    [allLabel, results]
  );

  React.useEffect(() => {
    // La query cambia i risultati: riparti dall'alto (ma sotto "tutti" se
    // l'utente sta cercando qualcosa).
    setHighlight(query ? Math.min(1, items.length - 1) : 0);
  }, [query, items.length]);

  const openBox = () => {
    setQuery("");
    setOpen(true);
    // autoFocus dell'input al prossimo frame (dopo il mount).
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const close = React.useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);
  const pick = (v: string) => {
    onChange(v);
    close();
  };

  if (!open) {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={openBox}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-xl border border-input bg-card px-3 py-2 text-sm shadow-inset",
          "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
        )}
      >
        <span className="line-clamp-1 text-left">{displayLabel}</span>
        <ChevronDown className="h-4 w-4 opacity-60 shrink-0" />
      </button>
    );
  }

  return (
    <div className="relative">
      <div className="flex h-10 w-full items-center gap-2 rounded-xl border border-input bg-card px-3 shadow-inset ring-2 ring-ring">
        <Search className="h-4 w-4 opacity-60 shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onBlur={close}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              setHighlight((h) => Math.min(h + 1, items.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHighlight((h) => Math.max(h - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              const it = items[highlight] ?? items[0];
              if (it) pick(it.value);
            }
          }}
          placeholder={displayLabel}
          aria-label={ariaLabel}
          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <div className="absolute left-0 right-0 top-11 z-30 max-h-64 overflow-y-auto overscroll-contain rounded-xl border border-border/70 bg-card shadow-soft-lg py-1">
        {items.map((o, i) => (
          <button
            key={o.value}
            type="button"
            // mousedown: scatta PRIMA del blur dell'input (che chiuderebbe).
            onMouseDown={(e) => {
              e.preventDefault();
              pick(o.value);
            }}
            onMouseEnter={() => setHighlight(i)}
            className={cn(
              "flex w-full items-center gap-2 px-3 py-2 text-left text-sm",
              i === highlight ? "bg-secondary" : "",
              o.value === value ? "font-medium" : ""
            )}
          >
            {o.color ? (
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ background: o.color }}
              />
            ) : null}
            <span className="truncate">{o.label}</span>
            {o.sublabel ? (
              <span className="ml-1 shrink-0 text-[10px] text-muted-foreground">
                {o.sublabel}
              </span>
            ) : null}
          </button>
        ))}
        {items.length === 1 && query ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">—</p>
        ) : null}
      </div>
    </div>
  );
}
