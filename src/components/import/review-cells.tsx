"use client";

import * as React from "react";
import { Wand2, ArrowRight } from "lucide-react";
import { pickColor } from "@/components/charts/colors";
import { useT } from "@/lib/i18n/locale-context";

// =============================================================================
// FieldCell — mostra una cella con stato OK / errore + suggestion clickabile
// =============================================================================

export function FieldCell({
  ok,
  raw,
  rawParent,
  resolved,
  resolvedParent,
  color,
  suggestion,
  onApply,
}: {
  ok: boolean;
  raw: string;
  /** Solo per Categoria: nome del padre nel file (raw.CategoriaPadre) se
   *  presente, per mostrare path "Padre > Figlia" anche prima della risoluzione. */
  rawParent?: string;
  resolved?: string;
  /** Solo per Categoria: nome del padre della categoria risolta, per
   *  mostrare path "Padre > Figlia" anche dopo il match riuscito. */
  resolvedParent?: string;
  color?: string | null;
  suggestion?: {
    from: string;
    to: string;
    resolvedId: string;
    toParent?: string;
  };
  onApply: () => void;
}) {
  const t = useT();
  const rawLabel = rawParent ? `${rawParent} > ${raw}` : raw;
  const resolvedLabel = resolvedParent
    ? `${resolvedParent} > ${resolved}`
    : resolved;
  if (ok && resolved) {
    return (
      <span className="flex items-center gap-1.5">
        <span
          className="h-2 w-2 rounded-full shrink-0"
          // Niente id in scope: il nome risolto fa da chiave hash (deterministico).
          style={{ background: pickColor(resolved ?? raw, color ?? undefined) }}
        />
        <span className="truncate max-w-[180px]" title={resolvedLabel}>
          {resolvedLabel}
        </span>
      </span>
    );
  }
  if (suggestion) {
    const suggestionLabel = suggestion.toParent
      ? `${suggestion.toParent} > ${suggestion.to}`
      : suggestion.to;
    return (
      <div className="space-y-1">
        <span className="text-expense block truncate max-w-[180px]" title={rawLabel}>
          {rawLabel || "—"}
        </span>
        <button
          type="button"
          onClick={onApply}
          className="inline-flex items-center gap-1 rounded-lg border border-warn/40 bg-warn-soft px-1.5 py-0.5 text-[10px] font-medium text-foreground/80 hover:bg-warn-soft/80 transition-colors"
          title={t("import.applySuggestionTitle", {
            from: suggestion.from,
            to: suggestionLabel,
          })}
        >
          <Wand2 className="h-2.5 w-2.5" />
          {suggestion.from}
          <ArrowRight className="h-2.5 w-2.5" />
          <span className="font-semibold">{suggestionLabel}</span>
        </button>
      </div>
    );
  }
  return (
    <span className="text-expense block truncate max-w-[180px]" title={rawLabel}>
      {rawLabel || "—"}
    </span>
  );
}

// =============================================================================
// NameSelect — select semplice per Conto/Fornitore (lookup per nome univoco).
// =============================================================================

export function NameSelect({
  targets,
  value,
  onChange,
  label,
}: {
  targets: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  // Garantisco che il valore corrente sia sempre presente (anche se non valido)
  // così l'UI non sembra "vuota" mostrando implicitamente la prima opzione.
  const opts = targets.includes(value) ? targets : [value, ...targets];
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="col-span-3 h-8 rounded-md border border-border/60 bg-background px-2 text-xs font-semibold text-income focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {opts.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}

// =============================================================================
// CategorySelect — select per Categoria con disambiguazione "Padre > Figlia".
// Usa category.id come value (univoco) per evitare collisioni di nome (es.
// top-level "Vario" + sotto "Animali > Vario") e ritorna (name, parentName)
// al chiamante. Filtra per kind quando la riga lo specifica.
// =============================================================================

export function CategorySelect({
  categories,
  kindFilter,
  currentName,
  currentParent,
  onChange,
  currentLabel,
  label,
}: {
  categories: Array<{
    id: string;
    name: string;
    parentId?: string | null;
    kind?: "income" | "expense";
  }>;
  kindFilter: "income" | "expense" | null;
  currentName: string;
  currentParent: string;
  onChange: (name: string, parentName: string) => void;
  /** Etichetta human-readable corrente (es. "Animali > Vario") per fallback
   *  quando il valore corrente non corrisponde a nessuna categoria esistente. */
  currentLabel: string;
  label: string;
}) {
  const filtered = React.useMemo(
    () =>
      categories.filter((c) => !kindFilter || c.kind === kindFilter),
    [categories, kindFilter]
  );
  const catById = React.useMemo(
    () => new Map(filtered.map((c) => [c.id, c])),
    [filtered]
  );
  // Trovo l'id della categoria che corrisponde al (currentName, currentParent)
  // — se nessuno corrisponde, uso un sentinel "__custom__" per renderizzare
  // un'option fittizia col label originale.
  const currentId = React.useMemo(() => {
    const match = filtered.find((c) => {
      if (c.name !== currentName) return false;
      if (!c.parentId) return !currentParent;
      const p = catById.get(c.parentId);
      return p?.name === currentParent;
    });
    return match?.id ?? "__custom__";
  }, [filtered, catById, currentName, currentParent]);

  return (
    <select
      value={currentId}
      onChange={(e) => {
        const id = e.target.value;
        if (id === "__custom__") return;
        const cat = catById.get(id);
        if (!cat) return;
        const parent = cat.parentId ? catById.get(cat.parentId) : null;
        onChange(cat.name, parent?.name ?? "");
      }}
      aria-label={label}
      className="col-span-3 h-8 rounded-md border border-border/60 bg-background px-2 text-xs font-semibold text-income focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {currentId === "__custom__" ? (
        <option value="__custom__">{currentLabel} (custom)</option>
      ) : null}
      {filtered.map((c) => {
        const parent = c.parentId ? catById.get(c.parentId) : null;
        const optLabel = parent ? `${parent.name} > ${c.name}` : c.name;
        return (
          <option key={c.id} value={c.id}>
            {optLabel}
          </option>
        );
      })}
    </select>
  );
}
