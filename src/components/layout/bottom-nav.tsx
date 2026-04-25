"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";

export function BottomNav() {
  const pathname = usePathname();
  // Mobile bar shows the 5 most important destinations.
  const items = NAV_ITEMS.slice(0, 5);

  return (
    <nav
      className={cn(
        "md:hidden fixed inset-x-0 bottom-0 z-40 bottom-nav",
        "border-t border-border/70 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80"
      )}
    >
      <ul className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));
          const Icon = item.icon;
          const isScan = item.href === "/scan";
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                className={cn(
                  "group relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors duration-200",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                {isScan ? (
                  <span
                    className={cn(
                      "absolute -top-5 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-soft-lg transition-transform duration-200",
                      "group-active:scale-95",
                      active && "ring-4 ring-primary/15"
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.25} />
                  </span>
                ) : (
                  <Icon
                    className={cn(
                      "h-[20px] w-[20px] transition-transform duration-200",
                      active && "scale-110",
                      "group-hover:scale-110"
                    )}
                    strokeWidth={2}
                  />
                )}
                <span className={cn(isScan && "mt-7")}>
                  {item.short ?? item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
