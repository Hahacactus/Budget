"use client";

import * as React from "react";
import { registerPlugin } from "@capacitor/core";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/locale-context";
import { getLocale } from "@/lib/i18n/runtime";
import { isIos } from "@/lib/native";
import { SIGNIFICANT_UPDATE } from "@/components/legal/legal-meta";

// Il controllo dell'età che alcune leggi degli Stati Uniti chiedono a ogni app,
// fatto solo con Apple (ios/App/App/AgeRangePlugin.swift): la pagina chiede e,
// se Apple dice «minorenne» o la fascia non viene condivisa, copre l'app. Dove
// la legge non lo chiede il plugin risponde `required: false` e qui non
// succede niente. Poi, se Termini o Privacy sono cambiati in modo importante
// (SIGNIFICANT_UPDATE), l'avviso di sistema di Apple dove la legge lo chiede.
// Android: prima di Google Play, l'equivalente di Google
// (docs/play-store-setup.md).

interface AgeResult {
  required: boolean;
  adult?: boolean;
  declined?: boolean;
  unavailable?: boolean;
}
type Blocked = "minor" | "declined" | null;

const AgeRange = registerPlugin<{
  check(): Promise<AgeResult>;
  acknowledgeUpdate(o: { description: string }): Promise<{ done: boolean }>;
}>("AgeRange");

/** L'ultimo cambio importante già avvisato su questo telefono. Fuori dai dati
 *  che l'uscita dall'account cancella: l'avviso è per la persona, una volta. */
const SEEN_KEY = "fv.legal.significantSeen";

async function acknowledgeSignificantUpdate() {
  try {
    const current = SIGNIFICANT_UPDATE?.id ?? "none";
    const seen = window.localStorage.getItem(SEEN_KEY);
    // Prima apertura: i Termini si accettano così come sono, non c'è niente
    // da avvisare. Si segna e basta.
    if (seen === null || !SIGNIFICANT_UPDATE) {
      window.localStorage.setItem(SEEN_KEY, current);
      return;
    }
    if (seen === current) return;
    const { done } = await AgeRange.acknowledgeUpdate({
      description: SIGNIFICANT_UPDATE[getLocale()],
    });
    if (done) window.localStorage.setItem(SEEN_KEY, current);
  } catch {
    // Si riprova al prossimo avvio.
  }
}

// Una volta per avvio: il LocaleProvider rimonta i figli appena legge la
// lingua, e senza questo la richiesta ad Apple partiva due volte.
let pending: Promise<Blocked> | null = null;

function runCheck(again = false): Promise<Blocked> {
  if (pending && !again) return pending;
  pending = (async () => {
    let next: Blocked = null;
    try {
      const r = await AgeRange.check();
      // `unavailable` (servizio di Apple irraggiungibile) non blocca: si
      // riprova al prossimo avvio, invece di chiudere fuori un adulto.
      if (r.required && r.adult === false) next = "minor";
      else if (r.required && r.declined) next = "declined";
    } catch {
      next = null;
    }
    if (!next) await acknowledgeSignificantUpdate();
    return next;
  })();
  return pending;
}

export function AgeGate() {
  const t = useT();
  const [blocked, setBlocked] = React.useState<Blocked>(null);

  const check = React.useCallback((again?: boolean) => {
    void runCheck(again).then(setBlocked);
  }, []);

  React.useEffect(() => {
    if (isIos()) check();
  }, [check]);

  if (!blocked) return null;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-4 bg-background px-8 text-center"
      style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <h1 className="text-xl font-semibold tracking-tight">
        {t(blocked === "minor" ? "ageGate.minorTitle" : "ageGate.declinedTitle")}
      </h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        {t(blocked === "minor" ? "ageGate.minorDesc" : "ageGate.declinedDesc")}
      </p>
      {blocked === "declined" ? (
        <Button size="lg" onClick={() => check(true)}>
          {t("ageGate.share")}
        </Button>
      ) : null}
    </div>
  );
}
