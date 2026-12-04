"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useT } from "@/lib/i18n/locale-context";
import { Avatar } from "@/components/profile/avatar";
import { GroupSwitcher } from "@/components/sharing/group-switcher";

/** Selettore persona [I miei | <nome> | Insieme] — stesso pattern dei bottoni
 *  Uscite/Entrate del Budget. Visibile solo con un collegamento attivo
 *  (gruppo con altri membri); sennò non occupa spazio. */
export function PersonSwitcher({ className }: { className?: string }) {
  const t = useT();
  const ctx = useSharedScope();
  // 🔴 La striscia sparisce quando il gruppo attivo non ha ancora altri membri
  // — ma il selettore dei GRUPPI no. Senza questa distinzione, chi passa a un
  // gruppo dove è ancora solo si trova senza la via per tornare indietro:
  // l'unico comando per cambiare gruppo sarebbe sparito insieme alle linguette.
  if (!ctx.enabled) {
    // Gruppi e persone ancora in arrivo (solo la prima volta: dopo partono
    // dalla copia sul telefono): le sagome delle linguette al loro posto.
    if (ctx.loadingGroups) {
      return (
        <div className={`flex items-center ${className ?? "mb-4"}`} aria-busy="true">
          {/* Alta come la striscia vera (TabsList, h-10): niente salti. */}
          <div className="skeleton h-10 w-60 max-w-full rounded-xl" />
        </div>
      );
    }
    return ctx.groups.length > 1 ? (
      <div className={`flex items-center ${className ?? "mb-4"}`}>
        <GroupSwitcher />
      </div>
    ) : null;
  }

  const errore =
    ctx.scope !== "mine" && !ctx.loadingShared ? ctx.sharedError : null;

  return (
    <div className={className ?? "mb-4"}>
      <div className="flex items-center gap-2">
        {/* A SINISTRA delle linguette: si sceglie prima in quale gruppo si è,
            poi di chi si guardano i dati. Non compare con un gruppo solo. */}
        <GroupSwitcher />
        <Tabs value={ctx.scope} onValueChange={(v) => ctx.setScope(v)}>
          <TabsList>
            <TabsTrigger value="mine">{t("sharing.scopeMine")}</TabsTrigger>
            {ctx.others.map((m) => (
              <TabsTrigger key={m.user_id} value={m.user_id} className="gap-1.5">
                {/* La foto SOLO se c'è. Niente cerchio con le iniziali qui: la
                    linguetta è già stretta, e un segnaposto per ogni persona
                    senza foto occuperebbe spazio senza dire niente. */}
                {m.photo ? (
                  <Avatar photo={m.photo} size={18} />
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
      </div>

      {/* 🔴 L'errore va SOTTO, a tutta larghezza. Stava accanto alle linguette,
          in quel che restava della riga: su un telefono erano una decina di
          pixel e la frase usciva incolonnata **una parola per riga**, rossa,
          illeggibile — segnalato il 14 agosto con lo screenshot. Una spiegazione
          che non si può leggere vale meno di nessuna spiegazione, perché occupa
          spazio e allarma senza informare. */}
      {errore ? (
        <p className="mt-2 rounded-xl border border-expense/30 bg-expense-soft/40 px-3 py-2 text-xs leading-relaxed text-foreground">
          {t(
            errore === "sharing.keyPending"
              ? "sharing.keyPending"
              : "sharing.scopeLoadError"
          )}
        </p>
      ) : null}
    </div>
  );
}
