"use client";

import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import * as React from "react";
import { NAV_ITEMS } from "./nav-items";
import { useT } from "@/lib/i18n/locale-context";
import { AccountSwitcher } from "./account-switcher";
import { ThemeToggle } from "./theme-toggle";
import { MobileDrawer } from "./mobile-drawer";
import { createClient } from "@/lib/supabase/client";

// Pagine in cui ha senso poter scegliere il conto. Su Categorie e Scan il
// selettore non ha utilità, lo nascondiamo.
const ACCOUNT_AWARE = ["/", "/transactions", "/budget", "/reports"];

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const [signingOut, setSigningOut] = React.useState(false);
  const [navOpen, setNavOpen] = React.useState(false);

  // Segnala al tour guidato l'apertura/chiusura del menu (per spostare lo spot).
  React.useEffect(() => {
    window.dispatchEvent(new CustomEvent("ivault:drawer", { detail: navOpen }));
  }, [navOpen]);

  // Apri il menu con uno swipe dal bordo sinistro verso destra.
  React.useEffect(() => {
    let startX = 0;
    let startY = 0;
    let tracking = false;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t && t.clientX <= 24) {
        startX = t.clientX;
        startY = t.clientY;
        tracking = true;
      }
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const t = e.touches[0];
      if (!t) return;
      if (t.clientX - startX > 55 && Math.abs(t.clientY - startY) < 40) {
        tracking = false;
        setNavOpen(true);
      }
    };
    const onEnd = () => {
      tracking = false;
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
    };
  }, []);

  const current =
    NAV_ITEMS.find(
      (i) =>
        pathname === i.href || (i.href !== "/" && pathname.startsWith(i.href))
    ) ?? NAV_ITEMS[0];

  const showAccount = ACCOUNT_AWARE.includes(pathname);

  const handleSignOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <>
      <header className="sticky top-0 z-30 -mx-4 -mt-6 mb-4 px-4 pt-4 pb-3 bg-background/85 backdrop-blur md:hidden border-b border-border/60">
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-tour="nav-menu"
          onClick={() => setNavOpen(true)}
          aria-label={t("chrome.openMenu")}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-foreground hover:bg-secondary shrink-0 -ml-1"
        >
          <Menu className="h-6 w-6" />
        </button>
        <div className="flex-1 leading-tight min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            iVault
          </p>
          <h1 className="text-base font-semibold truncate">{t(current.key)}</h1>
        </div>
        {showAccount ? <AccountSwitcher variant="compact" /> : null}
        {/* Toggle tema sempre visibile in alto a destra (mobile). */}
        <ThemeToggle variant="icon" className="shrink-0" />
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary disabled:opacity-60"
          aria-label={t("settings.signOut")}
          title={t("settings.signOut")}
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
      </header>
      <MobileDrawer open={navOpen} onClose={() => setNavOpen(false)} />
    </>
  );
}
