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
// ⚠️ Le foto si decifrano **all'apertura**, non al caricamento della pagina:
// serve la chiave di ogni gruppo, e aprirne N a ogni avvio si pagherebbe
// sempre per una cosa che si guarda di rado.

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, Loader2, Users } from "lucide-react";
import { useSharedScope } from "@/lib/groups/scope-context";
import { decryptGroupPhotos } from "@/lib/groups/group-crypto";
import { useT } from "@/lib/i18n/locale-context";
import { cn } from "@/lib/utils";

export function GroupSwitcher() {
  const t = useT();
  const { groups, group, setActiveGroup } = useSharedScope();
  const [open, setOpen] = React.useState(false);
  const [foto, setFoto] = React.useState<Map<string, string>>(new Map());
  const [caricando, setCaricando] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    let vivo = true;
    setCaricando(true);
    void decryptGroupPhotos(groups)
      .then((m) => vivo && setFoto(m))
      .catch(() => undefined)
      .finally(() => vivo && setCaricando(false));
    return () => {
      vivo = false;
    };
  }, [open, groups]);

  if (groups.length < 2) return null;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={t("sharing.switchGroup")}
          title={t("sharing.switchGroup")}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-input bg-card shadow-inset",
            "hover:bg-secondary transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          )}
        >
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
          {caricando ? (
            <div className="flex justify-center py-2">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : null}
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
