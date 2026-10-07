"use client";

// =============================================================================
// nav-common.tsx — pezzi CONDIVISI della navigazione (Sidebar / MobileDrawer /
// Topbar). Prima erano triplicati nei tre file: active-match, lista voci con
// pallino "mai visitato", email utente, chip sync, tema e signout.
// =============================================================================

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isNavActive } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";
import { useT } from "@/lib/i18n/locale-context";
import { useStore } from "@/lib/store";
import { useNavVisited } from "@/components/onboarding/nav-visited-provider";
import { createClient } from "@/lib/supabase/client";

/** Email dell'utente loggato (per il footer della nav). Senza account
 *  (`enabled` = `isRemote` falso) non si crea nessun client Supabase. */
export function useSessionEmail(enabled: boolean): string | null {
  const [email, setEmail] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!enabled) return;
    let mounted = true;
    (async () => {
      // getSession legge dal dispositivo: getUser sarebbe un giro di rete sul
      // limite auth condiviso da tutto il progetto.
      const { data } = await createClient().auth.getSession();
      if (mounted) setEmail(data.session?.user.email ?? null);
    })();
    return () => {
      mounted = false;
    };
  }, [enabled]);
  return email;
}

/** Signout condiviso: stato + handler (replace su /login + refresh). */
export function useSignOut(): { signingOut: boolean; signOut: () => Promise<void> } {
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);
  const signOut = React.useCallback(async () => {
    setSigningOut(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }, [router]);
  return { signingOut, signOut };
}

/** Pallino che pulsa accanto alle voci mai visitate. */
function UnvisitedDot() {
  return (
    <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
    </span>
  );
}

/**
 * La lista delle voci di navigazione. `variant` preserva le (poche) differenze
 * di stile storiche tra sidebar e drawer; `onNavigate` chiude il drawer.
 */
export function NavLinks({
  pathname,
  variant,
  onNavigate,
}: {
  pathname: string;
  variant: "sidebar" | "drawer";
  onNavigate?: () => void;
}) {
  const t = useT();
  const { visited } = useNavVisited();
  const sidebar = variant === "sidebar";
  return (
    <>
      {NAV_ITEMS.map((item) => {
        const active = isNavActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            data-tour={`${sidebar ? "side" : "drawer"}-nav-${item.href}`}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3 text-sm font-medium",
              sidebar
                ? "py-2 transition-colors duration-200"
                : "py-2.5 transition-colors",
              active
                ? "bg-accent text-accent-foreground shadow-soft"
                : "text-foreground/70 hover:bg-secondary hover:text-foreground"
            )}
          >
            <Icon
              className={cn(
                "h-[18px] w-[18px]",
                sidebar && "transition-transform duration-200 group-hover:scale-105",
                active ? "text-primary" : "text-muted-foreground"
              )}
              strokeWidth={2}
            />
            <span className="flex-1 truncate">{t(item.key)}</span>
            {visited.has(item.href) ? null : <UnvisitedDot />}
          </Link>
        );
      })}
    </>
  );
}

/** Footer della nav: email, chip sync, tema e signout (identico nei due menu). */
export function NavFooter() {
  const t = useT();
  const { isRemote } = useStore();
  const email = useSessionEmail(isRemote);
  const { signingOut, signOut } = useSignOut();
  return (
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
      {/* Senza account niente «Esci»: vedi Topbar. */}
      {isRemote ? (
        <button
          type="button"
          onClick={() => void signOut()}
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
      ) : null}
    </div>
  );
}
