"use client";

import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/locale-context";
import { ThemeToggle } from "./theme-toggle";
import { NavLinks, NavFooter } from "./nav-common";
import { IS_NATIVE_BUILD } from "@/lib/native";

// Sidebar desktop: header con logo, lista voci e footer (email/sync/tema/esci).
// Lista e footer sono condivisi col MobileDrawer — vedi nav-common.tsx.
export function Sidebar() {
  const pathname = usePathname();
  const t = useT();

  return (
    <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 md:border-r md:border-border/60 md:bg-card/40 md:backdrop-blur-sm">
      {/* Su iPad la sidebar arriva fino al bordo dello schermo e il nome
          dell'app finiva sotto l'orologio della status bar. Stile INLINE e non
          classe Tailwind: il valore arbitrario con `max(...)` contiene una
          virgola e non viene generato nel CSS. Solo build nativa — sul web
          l'header resta identico. */}
      <div
        className="flex h-16 items-center gap-2.5 px-6 border-b border-border/60"
        style={
          IS_NATIVE_BUILD
            ? { marginTop: "max(env(safe-area-inset-top), 22px)" }
            : undefined
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-mark.png"
          alt="BudgetBase"
          className="h-9 w-9 rounded-xl border border-border/60 shadow-soft object-cover"
        />
        <div className="leading-tight flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">BudgetBase</p>
          <p className="text-[11px] text-muted-foreground">
            {t("app.tagline")}
          </p>
        </div>
        {/* Quick theme toggle nella header della sidebar — sempre raggiungibile */}
        <ThemeToggle variant="icon" />
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        <NavLinks pathname={pathname} variant="sidebar" />
      </nav>

      <NavFooter />
    </aside>
  );
}
