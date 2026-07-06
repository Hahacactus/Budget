"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { useT } from "@/lib/i18n/locale-context";
import { useStore } from "@/lib/store";
import { useNavVisited } from "@/components/onboarding/nav-visited-provider";
import { ThemeToggle } from "./theme-toggle";
import { createClient } from "@/lib/supabase/client";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const { isRemote } = useStore();
  const { visited } = useNavVisited();
  const [signingOut, setSigningOut] = React.useState(false);
  const [email, setEmail] = React.useState<string | null>(null);

  // Mostra l'email dell'utente loggato in fondo, sotto al chip "sincronizzato".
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

  const handleSignOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 md:border-r md:border-border/60 md:bg-card/40 md:backdrop-blur-sm">
      <div className="flex h-16 items-center gap-2.5 px-6 border-b border-border/60">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-mark.png"
          alt="iVault"
          className="h-9 w-9 rounded-xl border border-border/60 shadow-soft object-cover"
        />
        <div className="leading-tight flex-1 min-w-0">
          <p className="text-sm font-semibold truncate">iVault</p>
          <p className="text-[11px] text-muted-foreground">
            {t("app.tagline")}
          </p>
        </div>
        {/* Quick theme toggle nella header della sidebar — sempre raggiungibile */}
        <ThemeToggle variant="icon" />
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-tour={`side-nav-${item.href}`}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-200",
                active
                  ? "bg-accent text-accent-foreground shadow-soft"
                  : "text-foreground/70 hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon
                className={cn(
                  "h-[18px] w-[18px] transition-transform duration-200",
                  active ? "text-primary" : "text-muted-foreground",
                  "group-hover:scale-105"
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
        {/* Tema con menu esplicito (light/dark/system) per scelta consapevole */}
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
  );
}
