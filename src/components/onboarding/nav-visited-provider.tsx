"use client";

// =============================================================================
// nav-visited-provider.tsx — traccia le pagine (voci di nav) già visitate, per
// mostrare un pallino che pulsa accanto a quelle mai aperte. Marca la pagina
// corrente come visitata a ogni navigazione. Stato per-utente (vedi flags.ts).
// =============================================================================

import * as React from "react";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isNavActive } from "@/components/layout/nav-items";
import { getVisitedNav, markNavVisited } from "@/lib/onboarding/flags";

interface NavVisitedValue {
  visited: Set<string>;
}
const NavVisitedContext = React.createContext<NavVisitedValue>({
  visited: new Set(),
});
export function useNavVisited() {
  return React.useContext(NavVisitedContext);
}

/** La voce di nav che corrisponde al path corrente (stessa regola condivisa). */
function matchHref(pathname: string): string | null {
  return NAV_ITEMS.find((i) => isNavActive(pathname, i.href))?.href ?? null;
}

export function NavVisitedProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [visited, setVisited] = React.useState<Set<string>>(new Set());

  // Carica lo stato iniziale (per-utente).
  // ⚠️ Si UNISCE, non si sostituisce: la lettura è asincrona e nel frattempo
  // l'utente può già aver aperto una pagina. Sostituendo, quella visita
  // sparirebbe dalla vista e il pallino tornerebbe a pulsare su una pagina
  // appena aperta.
  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      const list = await getVisitedNav();
      if (!cancelled && list.length) {
        setVisited((prev) => new Set([...prev, ...list]));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset dai Settings: svuota subito (mantenendo la pagina corrente marcata)
  // così i pallini ricompaiono senza ricaricare l'app.
  React.useEffect(() => {
    const handler = () => {
      const href = matchHref(window.location.pathname);
      setVisited(href ? new Set([href]) : new Set());
    };
    window.addEventListener("ivault:nav-reset", handler);
    return () => window.removeEventListener("ivault:nav-reset", handler);
  }, []);

  // Marca la pagina corrente come visitata.
  React.useEffect(() => {
    const href = matchHref(pathname);
    if (!href) return;
    setVisited((prev) => {
      if (prev.has(href)) return prev;
      const next = new Set(prev);
      next.add(href);
      void markNavVisited(href);
      return next;
    });
  }, [pathname]);

  const value = React.useMemo(() => ({ visited }), [visited]);
  return (
    <NavVisitedContext.Provider value={value}>
      {children}
    </NavVisitedContext.Provider>
  );
}
