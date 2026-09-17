"use client";

// Pulsante flottante "torna su": compare quando si è scrollato in basso e
// riporta in cima con uno scroll morbido. La lista movimenti scrolla sulla
// finestra (window virtualizer), quindi ascoltiamo lo scroll del document.

import * as React from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";

export function BackToTop({ threshold = 500 }: { threshold?: number }) {
  const t = useT();
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label={t("common.backToTop")}
      title={t("common.backToTop")}
      className={cn(
        "fixed right-[calc(1rem+env(safe-area-inset-right))] z-40 flex h-11 w-11 items-center justify-center rounded-full",
        "bottom-[calc(1.25rem+env(safe-area-inset-bottom))]",
        "border border-border bg-card text-foreground shadow-soft-lg",
        "hover:bg-secondary active:scale-95 transition",
        "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
      )}
    >
      <ArrowUp className="h-5 w-5" />
    </button>
  );
}
