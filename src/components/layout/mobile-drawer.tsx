"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { useT } from "@/lib/i18n/locale-context";
import { useStore } from "@/lib/store";
import { useNavVisited } from "@/components/onboarding/nav-visited-provider";
import { ThemeToggle } from "./theme-toggle";
import { createClient } from "@/lib/supabase/client";

// =============================================================================
// MobileDrawer — menu di navigazione a tendina (mobile) che sostituisce la barra
// in basso. Mostra TUTTE le pagine (la barra in basso ne mostrava solo 5,
// rendendo Categorie/Fornitori/Importa irraggiungibili). Apertura via hamburger
// in Topbar o swipe dal bordo sinistro; chiusura al tocco di una voce, sul
// backdrop, con la X o ESC. Sempre `md:hidden` (su desktop c'è la Sidebar).
// =============================================================================

export function MobileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const { isRemote } = useStore();
  const { visited } = useNavVisited();
  const [signingOut, setSigningOut] = React.useState(false);
  const [email, setEmail] = React.useState<string | null>(null);

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (mounted) setEmail(data.user?.email ?? null);
    })();
    return () => {
      mounted = false;
    };
  }, []);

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

  const handleSignOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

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
          "fixed inset-y-0 left-0 z-50 flex w-[82%] max-w-[320px] flex-col bg-card border-r border-border/60 shadow-soft-lg transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-border/60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-mark.png"
            alt="iVault"
            className="h-9 w-9 rounded-xl border border-border/60 shadow-soft object-cover"
          />
          <div className="leading-tight flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">iVault</p>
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

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                data-tour={`drawer-nav-${item.href}`}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-accent text-accent-foreground shadow-soft"
                    : "text-foreground/70 hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-[18px] w-[18px]",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                  strokeWidth={2}
                />
                <span className="flex-1 truncate">{t(item.key)}</span>
                {visited.has(item.href) ? null : (
                  <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="px-4 py-3 space-y-2 border-t border-border/60">
          {email ? (
            <div className="text-[11px] text-muted-foreground truncate">
              <span className="font-medium text-foreground/80">{email}</span>
            </div>
          ) : null}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px]",
              isRemote
                ? "bg-income-soft text-income-foreground"
                : "bg-secondary text-secondary-foreground"
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                isRemote ? "bg-income" : "bg-muted-foreground"
              )}
            />
            {isRemote ? t("chrome.synced") : t("chrome.local")}
          </span>
          <ThemeToggle variant="menu" className="w-full" />
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className={cn(
              "w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs",
              "text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors",
              "disabled:opacity-60"
            )}
          >
            <LogOut className="h-3.5 w-3.5" />
            {signingOut ? t("settings.signingOut") : t("settings.signOut")}
          </button>
        </div>
      </aside>
    </div>
  );
}
