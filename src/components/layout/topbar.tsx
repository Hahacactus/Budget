"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "./nav-items";

export function Topbar() {
  const pathname = usePathname();
  const current =
    NAV_ITEMS.find(
      (i) =>
        pathname === i.href || (i.href !== "/" && pathname.startsWith(i.href))
    ) ?? NAV_ITEMS[0];

  return (
    <header className="sticky top-0 z-30 -mx-4 -mt-6 mb-4 px-4 pt-4 pb-3 bg-background/85 backdrop-blur md:hidden border-b border-border/60">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-soft">
          <ShieldCheck className="h-5 w-5" strokeWidth={2.25} />
        </div>
        <div className="flex-1 leading-tight">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            FamilyVault
          </p>
          <h1 className="text-base font-semibold">{current.label}</h1>
        </div>
        <Link href="/scan">
          <Button size="sm" variant="ghost" className="rounded-full px-3">
            <ScanLine className="h-4 w-4" />
            Scan
          </Button>
        </Link>
      </div>
    </header>
  );
}
