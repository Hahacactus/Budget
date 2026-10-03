"use client";

// =============================================================================
// welcome-screen.tsx — il primo schermo dopo l'installazione (solo nativo).
// =============================================================================
// Una frase grande che dice COS'È l'app, due frasi, il bottone. Deciso con
// l'utente il 27 settembre 2026, dopo due versioni scartate: il carosello con
// aloni e gradienti «sembrava fatto con l'AI», e un grafico con la stessa spesa
// vista sul telefono e cifrata sui server era «troppo pieno, non si capisce
// niente»: a chi non sa ancora cos'è l'app, un'immagine da capire la fa
// sembrare complicata.
//
// - Uno schermo, un bottone principale: i caroselli si scorrono via e ogni
//   schermo in più è un'uscita (NN/g).
// - La seconda frase toglie in parole semplici il freno più grosso di un'app di
//   soldi, «chi vede i miei dati?». Vero alla lettera: gli importi sono cifrati.
// - «Ho già un account» c'è ma pesa meno; il «senza account» sta nel login.
// - Colori e font dell'app, niente di decorativo.
// - Il bottone principale resta in vista senza scorrere a ogni misura, testo di
//   sistema grande compreso; male che vada la pagina scorre.
// =============================================================================

import * as React from "react";
import { recordConsent, setWelcomeSeen } from "@/lib/onboarding/flags";
import { t } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/runtime";
import { LegalModal } from "@/components/legal/legal-modal";
import { LEGAL_UPDATED, type LegalDoc } from "@/components/legal/legal-meta";

const enter = "motion-reduce:animate-none animate-[fv-fade-up_.5s_ease-out_both]";

export function WelcomeScreen({
  onDone,
}: {
  onDone: (mode: "signup" | "signin") => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [legalDoc, setLegalDoc] = React.useState<LegalDoc | null>(null);

  // Consenso IMPLICITO, registrato al tocco (la nota sotto i bottoni).
  const finish = async (mode: "signup" | "signin") => {
    if (busy) return;
    setBusy(true);
    // ⚠️ `onDone` va chiamato SEMPRE, anche se scrivere i flag fallisce: se
    // no il bottone non fa niente e si resta qui senza una via d'uscita.
    try {
      // La versione è la data dei documenti mostrati: con una costante fissa
      // non si saprebbe quale testo è stato accettato.
      await recordConsent({ terms: LEGAL_UPDATED.it, cookie: LEGAL_UPDATED.it });
      await setWelcomeSeen();
    } catch {
      // Flag non scritti: al prossimo avvio si rivede il benvenuto.
    } finally {
      setBusy(false);
    }
    onDone(mode);
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background text-foreground"
      style={{
        paddingTop: "max(env(safe-area-inset-top), 16px)",
        paddingBottom: "max(env(safe-area-inset-bottom), 16px)",
        paddingLeft: "calc(1.5rem + env(safe-area-inset-left))",
        paddingRight: "calc(1.5rem + env(safe-area-inset-right))",
      }}
    >
      {/* Logo in alto, parole al centro, bottoni in basso sotto il pollice.
          Da `md:` (iPad, Mac) tutto il gruppo al centro. */}
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col md:max-w-lg md:justify-center">
        <header className="flex items-center gap-2.5">
          {/* PNG da public/: l'icon.svg di Next è una route, e nell'export
              statico nativo non esiste. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="h-7 w-7 rounded-[8px]" />
          <span className="text-[15px] font-semibold tracking-tight">BudgetBase</span>
        </header>

        <div className="flex flex-1 flex-col justify-center py-10 [@media(max-height:620px)]:py-4 md:flex-none md:py-14">
          <h1
            className={`text-balance font-display text-[40px] font-semibold leading-[1.05] tracking-[-0.025em] [@media(max-width:340px)]:text-[34px] [@media(max-height:620px)]:text-[30px] md:text-[52px] ${enter}`}
          >
            {t("onboarding.welcome.title")}
          </h1>
          <p
            className={`mt-5 text-[17px] leading-relaxed text-muted-foreground [@media(max-height:620px)]:mt-3 [@media(max-height:620px)]:text-[15px] [@media(max-height:620px)]:leading-snug md:text-[19px] ${enter}`}
            style={{ animationDelay: "0.08s" }}
          >
            {t("onboarding.welcome.body")}
          </p>
          <p
            className={`mt-3 text-[17px] leading-relaxed text-muted-foreground [@media(max-height:620px)]:mt-2 [@media(max-height:620px)]:text-[15px] [@media(max-height:620px)]:leading-snug md:text-[19px] ${enter}`}
            style={{ animationDelay: "0.14s" }}
          >
            {t("onboarding.welcome.trust")}
          </p>
        </div>

        <div className={enter} style={{ animationDelay: "0.2s" }}>
          <button
            type="button"
            disabled={busy}
            onClick={() => void finish("signup")}
            className="min-h-[52px] w-full rounded-2xl bg-primary px-4 py-3 text-[16px] font-semibold text-primary-foreground shadow-soft transition-transform active:scale-[0.99] disabled:opacity-60"
          >
            {t("onboarding.welcome.createAccount")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void finish("signin")}
            className="mt-1 min-h-11 w-full rounded-2xl px-4 py-2.5 text-[15px] font-medium text-foreground/80 active:bg-secondary disabled:opacity-60"
          >
            {t("onboarding.welcome.haveAccount")}
          </button>
          <p className="mt-2 text-center text-[11px] leading-relaxed text-muted-foreground">
            {t("onboarding.welcome.consentPre")}{" "}
            <button
              type="button"
              onClick={() => setLegalDoc("termini")}
              className="underline underline-offset-2"
            >
              {t("onboarding.welcome.terms")}
            </button>{" "}
            {t("onboarding.welcome.consentMid")}{" "}
            <button
              type="button"
              onClick={() => setLegalDoc("privacy")}
              className="underline underline-offset-2"
            >
              {t("onboarding.welcome.privacy")}
            </button>
            .
          </p>
        </div>
      </div>

      <LegalModal
        doc={legalDoc}
        locale={getLocale() === "en" ? "en" : "it"}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
}
