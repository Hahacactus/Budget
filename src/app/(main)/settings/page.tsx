"use client";

import { MousePointerClick } from "lucide-react";
import { useT } from "@/lib/i18n/locale-context";

// L'elenco lo disegna il layout. Qui solo la colonna a destra quando è
// affiancata (computer, schermo grande) e nessuna sezione è ancora aperta.
export default function SettingsPage() {
  const t = useT();
  return (
    <div className="flex min-h-[16rem] max-w-2xl flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/60 px-6 py-10 text-center text-sm text-muted-foreground">
      <MousePointerClick className="h-5 w-5" />
      {t("settings.pickSection")}
    </div>
  );
}
