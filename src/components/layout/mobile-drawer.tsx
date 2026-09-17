"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import { NavLinks, NavFooter } from "./nav-common";

// =============================================================================
// MobileDrawer — menu di navigazione a tendina (mobile) che sostituisce la barra
// in basso. Mostra TUTTE le pagine (la barra in basso ne mostrava solo 5,
// rendendo Categorie/Fornitori/Importa irraggiungibili). Apertura via hamburger
// in Topbar o swipe dal bordo sinistro; chiusura al tocco di una voce, sul
// backdrop, con la X o ESC. Sempre `md:hidden` (su desktop c'è la Sidebar).
// Lista voci e footer sono condivisi con la Sidebar — vedi nav-common.tsx.
// =============================================================================

export function MobileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const t = useT();

  // ESC chiude il drawer.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Blocca lo scroll del body mentre il drawer è aperto.
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Swipe verso sinistra per chiudere (dal pannello).
  const touchStartX = React.useRef<number | null>(null);

  return (
    <div
      className={cn("md:hidden", !open && "pointer-events-none")}
      aria-hidden={!open}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-50 bg-black/40 transition-opacity duration-300",
          open ? "opacity-100" : "opacity-0"
        )}
      />
      {/* Pannello */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu di navigazione"
        data-state={open ? "open" : "closed"}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchMove={(e) => {
          if (touchStartX.current === null) return;
          const dx = (e.touches[0]?.clientX ?? 0) - touchStartX.current;
          if (dx < -55) {
            touchStartX.current = null;
            onClose();
          }
        }}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[82%] max-w-[320px] flex-col bg-card border-r border-border/60 shadow-soft-lg transition-transform duration-300 ease-out pl-[env(safe-area-inset-left)] pb-[env(safe-area-inset-bottom)]",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* pt include env(safe-area-inset-top): sul nativo la status bar/notch
            copriva il logo in cima al drawer. Il bg-card del pannello riempie
            comunque la striscia della status bar; il logo scende sotto. */}
        <div className="flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-2.5 px-5 pt-[env(safe-area-inset-top)] border-b border-border/60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-mark.png"
            alt="BudgetBase"
            className="h-9 w-9 rounded-xl border border-border/60 shadow-soft object-cover"
          />
          <div className="leading-tight flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">BudgetBase</p>
            <p className="text-[11px] text-muted-foreground">{t("app.tagline")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("chrome.closeMenu")}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4 space-y-1">
          <NavLinks pathname={pathname} variant="drawer" onNavigate={onClose} />
        </nav>

        <NavFooter />
      </aside>
    </div>
  );
}
