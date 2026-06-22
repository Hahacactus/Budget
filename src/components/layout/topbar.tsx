"use client";

import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import * as React from "react";
import { NAV_ITEMS } from "./nav-items";
import { AccountSwitcher } from "./account-switcher";
import { ThemeToggle } from "./theme-toggle";
import { createClient } from "@/lib/supabase/client";

// Pagine in cui ha senso poter scegliere il conto. Su Categorie e Scan il
// selettore non ha utilità, lo nascondiamo.
const ACCOUNT_AWARE = ["/", "/transactions", "/budget", "/reports"];

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);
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
    <header className="sticky top-0 z-30 -mx-4 -mt-6 mb-4 px-4 pt-4 pb-3 bg-background/85 backdrop-blur md:hidden border-b border-border/60">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-mark.png"
          alt="iVault"
          className="h-9 w-9 rounded-xl border border-border/60 shadow-soft object-cover"
        />
        <div className="flex-1 leading-tight min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            iVault
          </p>
          <h1 className="text-base font-semibold truncate">{current.label}</h1>
        </div>
        {showAccount ? <AccountSwitcher variant="compact" /> : null}
        {/* Toggle tema sempre visibile in alto a destra (mobile). */}
        <ThemeToggle variant="icon" />
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary disabled:opacity-60"
          aria-label="Esci"
          title="Esci"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
