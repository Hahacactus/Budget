"use client";

// =============================================================================
// RowMenu — il «⋯» delle righe di Categorie e Fornitori.
// =============================================================================
// Quattro bottoni sempre visibili toglievano al nome metà della riga: i nomi
// lunghi dei fornitori non si leggevano più, e le categorie con sottocategorie
// (che hanno un bottone in più) venivano più strette delle altre. Un solo «⋯»
// lascia al nome tutta la riga, uguale per tutte.

import * as React from "react";
import Link from "next/link";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface RowMenuItem {
  label: string;
  icon: LucideIcon;
  /** La voce apre una pagina (es. i movimenti già filtrati). */
  href?: string;
  onSelect?: () => void;
  tone?: "warn" | "danger";
}

const TONE = {
  warn: "text-warn",
  danger: "text-expense",
} as const;

export function RowMenu({
  label,
  items,
}: {
  /** Nome accessibile del bottone, es. «Azioni per Esselunga». */
  label: string;
  /** Le voci `false`/`null` si saltano: comodo per quelle condizionali. */
  items: Array<RowMenuItem | false | null>;
}) {
  const [open, setOpen] = React.useState(false);
  const alTocco = React.useRef(false);

  return (
    // `modal={false}`: un menu modale blocca i tocchi sul resto della pagina,
    // e aprire da qui un dialog (Modifica) lo lasciava bloccato.
    <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors",
            "hover:bg-secondary hover:text-foreground data-[state=open]:bg-secondary data-[state=open]:text-foreground",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )}
          // 🔴 Al tocco si apre al RILASCIO, non all'appoggio come vorrebbe
          // Radix: sennò un dito che parte dal «⋯» per scorrere la lista apre
          // il menu. Se il dito scorre, il click non arriva e non si apre.
          onPointerDown={(e) => {
            alTocco.current = e.pointerType !== "mouse";
            if (alTocco.current) e.preventDefault();
          }}
          onClick={(e) => {
            // La riga sotto ha il suo tocco (apre le sottocategorie, seleziona).
            e.stopPropagation();
            if (alTocco.current) setOpen((o) => !o);
          }}
        >
          <MoreHorizontal className="h-5 w-5" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className={cn(
            "z-50 min-w-[13rem] rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-soft-lg",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          )}
          // Il contenuto sta in un portale, ma per React è ancora dentro la
          // riga: senza, toccare una voce aprirebbe o selezionerebbe la riga.
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((it) => {
            if (!it) return null;
            const Icon = it.icon;
            const cls = cn(
              "flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm outline-none",
              "data-[highlighted]:bg-secondary",
              it.tone ? TONE[it.tone] : ""
            );
            const inner = (
              <>
                <Icon className="h-4 w-4 shrink-0" />
                {it.label}
              </>
            );
            return it.href ? (
              <DropdownMenu.Item key={it.label} asChild className={cls}>
                <Link href={it.href}>{inner}</Link>
              </DropdownMenu.Item>
            ) : (
              <DropdownMenu.Item
                key={it.label}
                className={cls}
                onSelect={it.onSelect}
              >
                {inner}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
