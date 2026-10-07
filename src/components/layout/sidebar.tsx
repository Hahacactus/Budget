"use client";

import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/locale-context";
import { ThemeToggle } from "./theme-toggle";
import { NavLinks, NavFooter } from "./nav-common";
import { IS_NATIVE_BUILD } from "@/lib/native";

// Sidebar desktop: header con logo, lista voci e footer (email/sync/tema/esci).
// Lista e footer sono condivisi col MobileDrawer — vedi nav-common.tsx.
//
// 🔴 Menu e pagina scorrono SEPARATI (chiesto il 17 settembre): la barra sta
// ferma, alta quanto la finestra, e scorre al proprio interno.
// `overscroll-contain`: arrivati in fondo al menu non si trascina la pagina.
// Lo scorrimento della pagina resta sulla finestra di proposito: tocco sulla
// status bar per tornare in cima, ripristino dello scroll e osservatori della
// lista movimenti funzionano solo così.
// ⚠️ `fixed` con `top`/`bottom` a 0, e l'`aside` resta nel flusso solo come
// spazio. Prima era `sticky` alta `100dvh`: sul Mac (app per iPad) `dvh` può
// valere più della finestra, e in fondo alla pagina la barra veniva spinta
// in su (7 ottobre). `bottom: 0` segue la finestra vera, qualunque sia `dvh`.
export function Sidebar() {
  const pathname = usePathname();
  const t = useT();

  return (
    <aside className="hidden md:block md:w-[calc(16rem+env(safe-area-inset-left))] md:shrink-0 nav-r:md:w-[calc(16rem+env(safe-area-inset-right))]">
      <div className="md:fixed md:inset-y-0 md:left-0 nav-r:md:left-auto nav-r:md:right-0 md:flex md:flex-col md:w-[calc(16rem+env(safe-area-inset-left))] md:pl-[env(safe-area-inset-left)] nav-r:md:w-[calc(16rem+env(safe-area-inset-right))] nav-r:md:pl-0 nav-r:md:pr-[env(safe-area-inset-right)] md:pb-[env(safe-area-inset-bottom)] md:overflow-y-auto md:overscroll-contain md:border-r nav-r:md:border-r-0 nav-r:md:border-l md:border-border/60 md:bg-card/40 md:backdrop-blur-sm">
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
      </div>
    </aside>
  );
}
