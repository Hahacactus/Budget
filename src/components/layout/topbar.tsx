"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, LogOut, Menu } from "lucide-react";
import { useStore } from "@/lib/store";
import * as React from "react";
import { NAV_ITEMS, isNavActive } from "./nav-items";
import { useT } from "@/lib/i18n/locale-context";
import { AccountSwitcher } from "./account-switcher";
import { ThemeToggle } from "./theme-toggle";
import { MobileDrawer } from "./mobile-drawer";
import { useSignOut } from "./nav-common";
import { isNavRight } from "@/lib/nav-side";
import { routePath } from "@/lib/utils";

// Pagine in cui ha senso poter scegliere il conto. Su Categorie e Scan il
// selettore non ha utilità, lo nascondiamo.
const ACCOUNT_AWARE = ["/", "/transactions", "/budget", "/reports"];

/** La pagina sopra una sottopagina (`/settings/legale/privacy` →
 *  `/settings/legale`), o null su una pagina del menu. */
function parentOf(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  return parts.length >= 2 ? "/" + parts.slice(0, -1).join("/") : null;
}

export function Topbar() {
  const pathname = usePathname();
  const t = useT();
  const { signingOut, signOut } = useSignOut();
  const { isRemote } = useStore();
  const [navOpen, setNavOpen] = React.useState(false);
  const router = useRouter();
  // Nelle sottopagine (le policy, le sezioni delle Impostazioni) in alto c'è
  // «indietro» al posto del menu, sempre visibile: la freccia nella pagina
  // spariva scorrendo, e le policy sono lunghe (13 novembre).
  const parent = parentOf(pathname);
  const parentRef = React.useRef(parent);
  parentRef.current = parent;

  // Segnala al tour guidato l'apertura/chiusura del menu (per spostare lo spot).
  React.useEffect(() => {
    window.dispatchEvent(new CustomEvent("ivault:drawer", { detail: navOpen }));
  }, [navOpen]);

  // Apri il menu con uno swipe dal bordo sinistro verso destra; in una
  // sottopagina lo stesso gesto torna indietro, come nelle app iPhone. Non sul Duo
  // col menu a destra: lì il bordo sinistro è quello della cerniera, e il
  // destro è della barra del sistema — il ☰ sta già sotto il pollice.
  React.useEffect(() => {
    let startX = 0;
    let startY = 0;
    let tracking = false;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t && t.clientX <= 24 && !isNavRight()) {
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
        if (parentRef.current) router.push(parentRef.current);
        else setNavOpen(true);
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
  }, [router]);

  const current =
    NAV_ITEMS.find((i) => isNavActive(pathname, i.href)) ?? NAV_ITEMS[0];

  const showAccount = ACCOUNT_AWARE.includes(routePath(pathname));

  return (
    <>
      {/* Il -mt annulla TUTTO il padding-top del <main> (safe-area inclusa) e
          il pt lo reintroduce DENTRO l'header: così quando l'header si incolla
          in alto (sticky top-0) il suo sfondo copre l'area della status bar e
          il contenuto (menu/switcher conto) resta sotto l'orologio, non
          tagliato. Su web l'inset è 0 → identico a prima. */}
      <header className="sticky top-0 z-30 -ml-[calc(1rem+env(safe-area-inset-left))] -mr-[calc(1rem+env(safe-area-inset-right))] -mt-[calc(env(safe-area-inset-top)+1.5rem)] mb-4 pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] pt-[calc(env(safe-area-inset-top)+1rem)] pb-3 bg-background/85 backdrop-blur md:hidden border-b border-border/60">
      <div className="flex items-center gap-2">
        {parent ? (
          <Link
            href={parent}
            aria-label={t("common.back")}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-foreground hover:bg-secondary shrink-0 -ml-1"
          >
            <ChevronLeft className="h-6 w-6" />
          </Link>
        ) : (
        <button
          type="button"
          data-tour="nav-menu"
          onClick={() => setNavOpen(true)}
          aria-label={t("chrome.openMenu")}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-foreground hover:bg-secondary shrink-0 -ml-1 nav-r:order-last nav-r:ml-0 nav-r:-mr-1"
        >
          <Menu className="h-6 w-6" />
        </button>
        )}
        <div className="flex-1 leading-tight min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground truncate">
            BudgetBase
          </p>
          <h1 className="text-base font-semibold truncate">{t(current.key)}</h1>
        </div>
        {/* `min-w-0`: sul telefono stretto (o col testo di sistema grande) il
            selettore si accorcia invece di spingere la pagina di lato. */}
        {showAccount ? <AccountSwitcher variant="compact" className="min-w-0" /> : null}
        {/* Toggle tema sempre visibile in alto a destra (mobile). Sul Duo il
            ☰ va in fondo a destra e il tema gli sta accanto: un tocco
            sbagliato cambia il tema, non chiude la sessione — «esci» parte
            senza conferma. */}
        <ThemeToggle variant="icon" className="shrink-0 nav-r:order-1" />
        {/* Senza account non c'è una sessione da chiudere: il bottone portava
            al login lasciando l'app in modalità locale (7 ottobre). Si passa
            all'account dalle Impostazioni. */}
        {isRemote ? (
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={signingOut}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary disabled:opacity-60"
            aria-label={t("settings.signOut")}
            title={t("settings.signOut")}
          >
            <LogOut className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      </header>
      <MobileDrawer open={navOpen} onClose={() => setNavOpen(false)} />
    </>
  );
}
