"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useT } from "@/lib/i18n/locale-context";
import { Avatar } from "@/components/profile/avatar";

/** Selettore persona [I miei | <nome> | Insieme] — stesso pattern dei bottoni
 *  Uscite/Entrate del Budget. Visibile solo con un collegamento attivo
 *  (gruppo con altri membri); sennò non occupa spazio. */
export function PersonSwitcher({ className }: { className?: string }) {
  const t = useT();
  const ctx = useSharedScope();
  if (!ctx.enabled) return null;

  return (
    <div className={`flex items-center gap-2 ${className ?? "mb-4"}`}>
      <Tabs value={ctx.scope} onValueChange={(v) => ctx.setScope(v)}>
        <TabsList>
          <TabsTrigger value="mine">{t("sharing.scopeMine")}</TabsTrigger>
          {ctx.others.map((m) => (
            <TabsTrigger key={m.user_id} value={m.user_id} className="gap-1.5">
              {/* La foto SOLO se c'è. Niente cerchio con le iniziali qui: la
                  linguetta è già stretta, e un segnaposto per ogni persona
                  senza foto occuperebbe spazio senza dire niente. */}
              {m.photo ? (
                <Avatar photo={m.photo} label={m.username} size={18} />
              ) : null}
              {ctx.labelOf(m.user_id)}
            </TabsTrigger>
          ))}
          <TabsTrigger value="all">{t("sharing.scopeAll")}</TabsTrigger>
        </TabsList>
      </Tabs>
      {ctx.loadingShared && ctx.scope !== "mine" ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : null}
      {ctx.scope !== "mine" && !ctx.loadingShared && ctx.sharedError ? (
        <span className="text-xs text-expense">
          {t(ctx.sharedError === "sharing.keyPending" ? "sharing.keyPending" : "sharing.scopeLoadError")}
        </span>
      ) : null}
    </div>
  );
}
