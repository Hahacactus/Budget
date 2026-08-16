"use client";

// =============================================================================
// group-switcher.tsx — l'icona che cambia gruppo, a sinistra di «I miei».
// =============================================================================
// 🔴 **Compare solo da DUE gruppi in su.** Con un gruppo solo non c'è niente da
// scegliere, e un bottone che apre un elenco di un elemento è rumore in una
// striscia che sul telefono deve già scorrere.
//
// ⚠️ La foto si mostra **solo se c'è**: niente segnaposto, niente punto
// interrogativo. È la stessa regola presa per le persone, e per lo stesso
// motivo — un cerchio vuoto per ogni gruppo senza foto occuperebbe spazio
// senza dire niente.
//
// ⚠️ Le foto arrivano da `useGroupPhotos`: una copia sola per tutta l'app,
// decifrata una volta e condivisa con l'elenco e la scheda del gruppo.

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown, Users } from "lucide-react";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useGroupPhotos } from "@/lib/groups/use-group-photos";
import { useT } from "@/lib/i18n/locale-context";
import { cn } from "@/lib/utils";

export function GroupSwitcher() {
  const t = useT();
  const { groups, group, setActiveGroup } = useSharedScope();
  const [open, setOpen] = React.useState(false);
  // 🔴 NON più solo all'apertura del menu. Le foto si aprivano quando si
  // toccava il bottone, quindi il bottone stesso mostrava l'icona generica
  // finché non lo si era aperto almeno una volta — e una foto appena caricata
  // sembrava «arrivare dopo un bel po'». La cache condivisa le apre una volta
  // per tutta l'app, e chi ne carica una la vede comparire qui nello stesso
  // istante.
  const foto = useGroupPhotos(groups);

  if (groups.length < 2) return null;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        {/* 🔴 **La freccetta c'è SEMPRE, foto o no.** Senza foto l'icona delle
            persone lasciava intuire che si aprisse qualcosa; con la foto il
            bottone diventava un ritratto, e un ritratto non si legge come un
            comando — segnalato il 14 agosto. È la stessa lezione della
            sfumatura ai lati delle linguette dei Report: **un'affordance che si
            può scambiare per decorazione non è un'affordance.** Sta FUORI dal
            riquadro che ritaglia (`overflow-hidden` mangerebbe qualunque cosa
            sovrapposta all'immagine). */}
        <button
          type="button"
          aria-label={t("sharing.switchGroup")}
          title={t("sharing.switchGroup")}
          className={cn(
            "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card shadow-inset",
            "hover:bg-secondary transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          )}
        >
          <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-xl">
            {group && foto.get(group.id) ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL già in memoria, next/image non c'entra
              <img
                src={foto.get(group.id)}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <Users className="h-4 w-4 text-muted-foreground" />
            )}
          </span>
          <span
            className={cn(
              "absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center",
              // Bordo del colore dello SFONDO della pagina, non del bottone:
              // la pastiglia deve staccarsi anche quando ci sta sopra una foto
              // scura, e il bottone lì sotto non si vede più.
              "rounded-full border-2 border-background bg-secondary text-foreground"
            )}
          >
            <ChevronDown className="h-2.5 w-2.5" />
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            "z-50 w-[min(16rem,calc(100vw-1.5rem))] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-soft-lg",
            "max-h-[min(20rem,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain"
          )}
        >
          <ul>
            {groups.map((g) => {
              const attivo = g.id === group?.id;
              const img = foto.get(g.id);
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!attivo) setActiveGroup(g.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors",
                      attivo ? "bg-secondary font-medium" : "hover:bg-secondary/60"
                    )}
                  >
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element -- vedi sopra
                      <img
                        src={img}
                        alt=""
                        className="h-6 w-6 shrink-0 rounded-full object-cover"
                      />
                    ) : null}
                    <span className="min-w-0 flex-1 truncate">{g.name}</span>
                    {attivo ? (
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
