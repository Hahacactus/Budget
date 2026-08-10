"use client";

// =============================================================================
// boot-guard.tsx — se l'app è morta, al riavvio lo DICE invece di rimorire.
// =============================================================================
// Un'app che si chiude da sola e poi si richiude a ogni avvio non è solo rotta:
// è muta. Non lascia un errore da leggere, e senza un cavo non c'è modo di
// sapere a che punto è arrivata.
//
// Questa guardia rompe il giro: prima di rilanciare l'avvio guarda se quello
// precedente si è interrotto, e in tal caso **si ferma** e mostra fin dove era
// arrivato. L'app resta ferma e leggibile invece di rimorire in un secondo.
// =============================================================================

import * as React from "react";
import { isNative, IS_NATIVE_BUILD } from "@/lib/native";
import {
  bootSucceeded,
  takeCrashedTrace,
  startBootTrace,
  clearBootTrace,
  markBoot,
  type BootTrace,
} from "@/lib/boot-trace";

export function BootGuard({ children }: { children: React.ReactNode }) {
  const [crashed, setCrashed] = React.useState<BootTrace | null>(null);
  // Sul web non c'è niente da sorvegliare. IS_NATIVE_BUILD (costante di build)
  // e non isNative(): il primo render deve combaciare con l'HTML
  // pre-renderizzato, sennò l'idratazione salta all'avvio nativo.
  const [checked, setChecked] = React.useState(!IS_NATIVE_BUILD);

  React.useEffect(() => {
    if (!isNative()) return;
    try {
      const t = takeCrashedTrace();
      if (t) setCrashed(t);
      else {
        startBootTrace();
        markBoot("avvio");
      }
    } catch {
      /* la diagnosi non deve MAI impedire l'avvio */
    }
    setChecked(true);
  }, []);

  const riprova = () => {
    clearBootTrace();
    startBootTrace();
    markBoot("avvio");
    setCrashed(null);
  };

  if (!checked) {
    return <div className="min-h-dvh bg-background" aria-busy="true" />;
  }

  if (crashed) {
    return (
      <div className="min-h-dvh bg-background text-foreground p-6 flex flex-col justify-center gap-4">
        <h1 className="text-lg font-semibold">L&apos;app si è chiusa</h1>
        <p className="text-sm text-muted-foreground">
          L&apos;avvio precedente si è interrotto. Questi sono i passi che era
          riuscita a fare: <strong>l&apos;ultimo della lista è quello che l&apos;ha
          fermata</strong>.
        </p>
        <ol className="rounded-xl border border-border/60 bg-secondary/40 p-3 text-sm font-mono space-y-1">
          {crashed.steps.map((s, i) => (
            <li
              key={`${s}-${i}`}
              className={
                i === crashed.steps.length - 1
                  ? "font-bold text-expense-foreground"
                  : "text-muted-foreground"
              }
            >
              {i + 1}. {s}
            </li>
          ))}
          {crashed.steps.length === 0 ? (
            <li className="text-muted-foreground">
              (nessun passo: è morta prima di cominciare)
            </li>
          ) : null}
        </ol>
        <p className="text-xs text-muted-foreground">
          Fotografa questa schermata e mandala. Non ci sono tuoi dati qui
          dentro: solo nomi di passaggi.
        </p>
        <button
          type="button"
          onClick={riprova}
          className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
        >
          Riprova comunque
        </button>
      </div>
    );
  }

  return <>{children}</>;
}

/** Montato dentro il layout principale: se si arriva qui, l'avvio è riuscito e
 *  non c'è nessun rapporto da mostrare al prossimo giro. */
export function BootDone() {
  React.useEffect(() => {
    markBoot("pronto");
    bootSucceeded();
  }, []);
  return null;
}
