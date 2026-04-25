"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { useStore } from "@/lib/store";

export function Sidebar() {
  const pathname = usePathname();
  const { isRemote } = useStore();

  return (
    <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 md:border-r md:border-border/60 md:bg-card/40 md:backdrop-blur-sm">
      <div className="flex h-16 items-center gap-2.5 px-6 border-b border-border/60">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-soft">
          <ShieldCheck className="h-5 w-5" strokeWidth={2.25} />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold">FamilyVault</p>
          <p className="text-[11px] text-muted-foreground">
            Budget familiare
          </p>
        </div>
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
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-4 py-3 text-[11px] text-muted-foreground border-t border-border/60">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-1",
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
          {isRemote ? "Sincronizzato (Supabase)" : "Locale (questo dispositivo)"}
        </span>
      </div>
    </aside>
  );
}
