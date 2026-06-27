"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// =============================================================================
// MobileCollapsibleCard — su MOBILE (<md) la card è collassabile: header
// tappabile + chevron, il corpo si mostra solo se `open`. Su DESKTOP (md+) il
// corpo è sempre visibile e l'header NON è interattivo (pointer-events-none,
// chevron nascosto) → il layout desktop resta identico a prima.
// =============================================================================
export function MobileCollapsibleCard({
  title,
  open,
  onToggle,
  className,
  children,
}: {
  title: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={className}>
      <CardHeader className="py-3 md:py-4">
        <button
          type="button"
          onClick={onToggle}
          className="flex w-full items-center justify-between gap-2 text-left md:pointer-events-none"
          aria-expanded={open}
        >
          <CardTitle>{title}</CardTitle>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-muted-foreground transition-transform md:hidden",
              open && "rotate-180"
            )}
          />
        </button>
      </CardHeader>
      <CardContent className={cn(open ? "block" : "hidden", "md:block")}>
        {children}
      </CardContent>
    </Card>
  );
}
