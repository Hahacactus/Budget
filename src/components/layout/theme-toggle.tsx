"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { Sun, Moon, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme, type ThemeMode } from "@/lib/theme-context";

interface ThemeToggleProps {
  /** "icon" = solo icona (per topbar mobile), "menu" = icona con popover di
   *  scelta light/dark/system (per sidebar). */
  variant?: "icon" | "menu";
  className?: string;
}

/** Toggle tema con due varianti:
 *  - icon: un click cambia subito light↔dark (skip "system")
 *  - menu: popover con tre opzioni esplicite (Apple-style: Auto / Chiaro / Scuro)
 */
export function ThemeToggle({ variant = "icon", className }: ThemeToggleProps) {
  const { mode, resolved, setMode, toggle } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  // Evita mismatch SSR: l'icona mostrata dipende dalla pref (solo client).
  React.useEffect(() => setMounted(true), []);

  if (variant === "icon") {
    const Icon = !mounted ? Sun : resolved === "dark" ? Moon : Sun;
    return (
      <button
        type="button"
        onClick={toggle}
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors",
          className
        )}
        aria-label={
          resolved === "dark"
            ? "Attiva modalità chiara"
            : "Attiva modalità scura"
        }
        title={
          resolved === "dark"
            ? "Attiva modalità chiara"
            : "Attiva modalità scura"
        }
      >
        <Icon className="h-4 w-4" />
      </button>
    );
  }

  // Variante "menu" — popover Apple-style con 3 opzioni
  const ActiveIcon = !mounted
    ? Monitor
    : mode === "system"
      ? Monitor
      : mode === "dark"
        ? Moon
        : Sun;

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs",
            "text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors",
            className
          )}
          aria-label="Cambia tema"
        >
          <ActiveIcon className="h-3.5 w-3.5" />
          <span>
            Tema:{" "}
            {!mounted
              ? "—"
              : mode === "system"
                ? "Auto"
                : mode === "dark"
                  ? "Scuro"
                  : "Chiaro"}
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          className="z-50 w-44 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-soft-lg"
        >
          {(
            [
              { v: "light", label: "Chiaro", Icon: Sun },
              { v: "dark", label: "Scuro", Icon: Moon },
              { v: "system", label: "Auto (sistema)", Icon: Monitor },
            ] as Array<{
              v: ThemeMode;
              label: string;
              Icon: typeof Sun;
            }>
          ).map((opt) => {
            const active = mode === opt.v;
            const O = opt.Icon;
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => setMode(opt.v)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors",
                  active
                    ? "bg-accent text-accent-foreground"
                    : "text-foreground/80 hover:bg-secondary"
                )}
              >
                <O className="h-3.5 w-3.5" />
                {opt.label}
                {active ? (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />
                ) : null}
              </button>
            );
          })}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
