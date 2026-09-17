"use client";

// =============================================================================
// welcome-slides.tsx — benvenuto nativo v2: carosello swipeabile + CTA fissa.
// =============================================================================
// Reso solo dal WelcomeGate nel nativo al primo avvio. Fuori dal LocaleProvider
// → usa il `t` di MODULO. Design "alba finanziaria": base chiara con aloni
// indigo/teal (mai nero piatto, dark-aware), MOCKUP DEL PRODOTTO al posto delle
// icone, titoli in Fraunces (font-display). Carosello CSS scroll-snap: swipe
// avanti/indietro col dito + puntini cliccabili. CTA sempre visibile con
// consenso IMPLICITO ("Continuando accetti…", registrato al tap) — pattern
// standard delle app fintech top. I link legali aprono i documenti IN-APP.
// =============================================================================

import * as React from "react";
import { recordConsent, setWelcomeSeen } from "@/lib/onboarding/flags";
import { t } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/runtime";
import { LegalModal } from "@/components/legal/legal-modal";
import type { LegalDoc } from "@/components/legal/legal-meta";

// --- Mockup di prodotto (dati finti, decorativi) -----------------------------

const card =
  "rounded-3xl border border-black/[0.06] bg-white/90 shadow-[0_24px_60px_-16px_rgba(49,46,129,0.28)] backdrop-blur " +
  "dark:border-white/10 dark:bg-slate-900/85 dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.6)]";

const chip =
  "rounded-2xl border border-black/[0.06] bg-white/95 px-3 py-2 shadow-lg " +
  "dark:border-white/10 dark:bg-slate-800/95";

/** Slide 1 — dashboard: saldo + barre che crescono + chip flottanti. */
function HeroArt() {
  const bars = [38, 62, 46, 74, 58, 88];
  return (
    <div className="relative" aria-hidden>
      <div className={`${card} w-[272px] p-5`}>
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {t("onboarding.welcome.art.balance")}
        </p>
        <p className="mt-1 font-numeric text-3xl font-bold tracking-tight">
          € 2.847,52
        </p>
        <div className="mt-4 flex h-16 items-end gap-1.5">
          {bars.map((h, k) => (
            <div
              key={k}
              className="w-7 origin-bottom rounded-t-lg bg-gradient-to-t from-indigo-500 to-teal-400 animate-[fv-rise_.7s_ease-out_both]"
              style={{ height: `${h}%`, animationDelay: `${0.15 + k * 0.08}s` }}
            />
          ))}
        </div>
      </div>
      <div
        className={`${chip} absolute -right-5 -top-5 animate-[fv-float_5s_ease-in-out_infinite]`}
        style={{ "--fv-rot": "3deg" } as React.CSSProperties}
      >
        <p className="text-[10px] text-muted-foreground">
          {t("onboarding.welcome.art.income")}
        </p>
        <p className="font-numeric text-sm font-semibold text-income">
          +1.250,00 €
        </p>
      </div>
      <div
        className={`${chip} absolute -bottom-4 -left-6 animate-[fv-float_6s_ease-in-out_infinite]`}
        style={{ "--fv-rot": "-2deg", animationDelay: "0.8s" } as React.CSSProperties}
      >
        <p className="text-[10px] text-muted-foreground">
          {t("onboarding.welcome.art.budget")}
        </p>
        <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-secondary">
          <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" />
        </div>
      </div>
    </div>
  );
}

/** Slide 2 — scansione: scontrino con linea di scansione → movimento pronto. */
function ScanArt() {
  return (
    <div className="relative flex items-center gap-3" aria-hidden>
      <div
        className={`${card} relative w-[126px] overflow-hidden p-3.5`}
        style={{ "--fv-rot": "-3deg", transform: "rotate(-3deg)" } as React.CSSProperties}
      >
        <p className="text-center text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
          Supermercato
        </p>
        <div className="mt-2 space-y-1.5">
          {[64, 52, 68, 40, 58].map((w, k) => (
            <div
              key={k}
              className="h-1.5 rounded-full bg-secondary"
              style={{ width: `${w}%` }}
            />
          ))}
        </div>
        <div className="mt-2.5 border-t border-dashed border-border pt-1.5 text-[10px] font-semibold">
          <span className="text-muted-foreground">TOT </span>
          <span className="font-numeric">€ 42,80</span>
        </div>
        {/* linea di scansione */}
        <div className="absolute inset-x-2 h-[3px] rounded-full bg-gradient-to-r from-transparent via-teal-400 to-transparent shadow-[0_0_12px_rgba(45,212,191,0.8)] animate-[fv-scan_2.6s_ease-in-out_infinite]" />
      </div>
      <svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0 text-muted-foreground">
        <path d="M5 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div
        className={`${chip} w-[188px] animate-[fv-float_5.5s_ease-in-out_infinite] px-3 py-3`}
        style={{ "--fv-rot": "2deg" } as React.CSSProperties}
      >
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-500/15 text-[13px]">
            🛒
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">Esselunga</p>
            <p className="truncate text-[10px] text-muted-foreground">
              {t("onboarding.welcome.art.groceries")}
            </p>
          </div>
          <p className="shrink-0 font-numeric text-[11px] font-semibold text-expense">
            −42,80 €
          </p>
        </div>
      </div>
    </div>
  );
}

/** Slide 3 — investimenti: grafico che si disegna + P&L verde. */
function InvestArt() {
  return (
    <div className="relative" aria-hidden>
      <div className={`${card} w-[272px] p-5`}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold">MSCI World</p>
            <p className="text-[10px] text-muted-foreground">ETF · IE00B4L5Y983</p>
          </div>
          <span className="rounded-full bg-income-soft px-2 py-0.5 font-numeric text-xs font-semibold text-income">
            +12,4%
          </span>
        </div>
        <svg viewBox="0 0 240 84" className="mt-3 w-full">
          <defs>
            <linearGradient id="fvw-line" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#2dd4bf" />
            </linearGradient>
            <linearGradient id="fvw-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M4 66 C 40 62, 56 48, 84 50 S 138 34, 168 28 S 216 16, 236 10 L 236 84 L 4 84 Z"
            fill="url(#fvw-fill)"
            stroke="none"
          />
          <path
            d="M4 66 C 40 62, 56 48, 84 50 S 138 34, 168 28 S 216 16, 236 10"
            fill="none"
            stroke="url(#fvw-line)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="320"
            className="animate-[fv-draw_1.6s_ease-out_.3s_both]"
          />
          <circle cx="236" cy="10" r="4" fill="#2dd4bf" />
        </svg>
        <div className="mt-2 flex items-baseline justify-between">
          <p className="font-numeric text-xl font-bold">€ 9.741,30</p>
          <p className="font-numeric text-[11px] font-medium text-income">
            +1.074 €
          </p>
        </div>
      </div>
    </div>
  );
}

/** Slide 4 — condivisione: switcher persona + conti etichettati. */
function ShareArt() {
  const seg =
    "rounded-full px-3 py-1 text-[11px] font-medium transition-colors";
  return (
    <div className="relative" aria-hidden>
      <div className={`${card} w-[272px] p-5`}>
        <div className="flex items-center justify-center gap-1 rounded-full bg-secondary/80 p-1">
          <span className={`${seg} text-muted-foreground`}>
            {t("sharing.scopeMine")}
          </span>
          <span className={`${seg} bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow`}>
            anna
          </span>
          <span className={`${seg} text-muted-foreground`}>
            {t("sharing.scopeAll")}
          </span>
        </div>
        <div className="mt-4 space-y-2">
          <div className="flex items-center gap-2 rounded-xl border border-border/60 px-3 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-500" />
            <p className="flex-1 text-xs font-medium">
              {t("onboarding.welcome.art.sharedAccount")}
              <span className="text-muted-foreground"> · anna</span>
            </p>
            <p className="font-numeric text-xs font-semibold">€ 1.320</p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-border/60 px-3 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
            <p className="flex-1 text-xs font-medium">
              {t("onboarding.welcome.art.myAccount")}
              <span className="text-muted-foreground"> · {t("sharing.you")}</span>
            </p>
            <p className="font-numeric text-xs font-semibold">€ 2.847</p>
          </div>
        </div>
      </div>
      <div
        className="absolute -right-4 -top-5 flex animate-[fv-float_5s_ease-in-out_infinite]"
        style={{ "--fv-rot": "2deg" } as React.CSSProperties}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-[12px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
          L
        </span>
        <span className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-teal-400 to-emerald-500 text-[12px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
          A
        </span>
      </div>
    </div>
  );
}

// --- Slide ------------------------------------------------------------------

const SLIDES = [
  { titleKey: "onboarding.welcome.s1.title", bodyKey: "onboarding.welcome.s1.body", Art: HeroArt },
  { titleKey: "onboarding.welcome.s2.title", bodyKey: "onboarding.welcome.s2.body", Art: ScanArt },
  { titleKey: "onboarding.welcome.s3.title", bodyKey: "onboarding.welcome.s3.body", Art: InvestArt },
  { titleKey: "onboarding.welcome.s4.title", bodyKey: "onboarding.welcome.s4.body", Art: ShareArt },
];

export function WelcomeSlides({
  onDone,
}: {
  onDone: (mode: "signup" | "signin") => void;
}) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const rafRef = React.useRef(0);
  const [index, setIndex] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [legalDoc, setLegalDoc] = React.useState<LegalDoc | null>(null);

  // Indice slide dallo scroll (snap): throttling con rAF.
  const onScroll = () => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const el = trackRef.current;
      if (!el || el.clientWidth === 0) return;
      setIndex(
        Math.max(
          0,
          Math.min(SLIDES.length - 1, Math.round(el.scrollLeft / el.clientWidth))
        )
      );
    });
  };
  const goTo = (k: number) => {
    const el = trackRef.current;
    el?.scrollTo({ left: k * el.clientWidth, behavior: "smooth" });
  };

  // Consenso IMPLICITO: registrato al tap sul CTA (nota sotto i bottoni).
  const finish = async (mode: "signup" | "signin") => {
    if (busy) return;
    setBusy(true);
    // ⚠️ `onDone` va chiamato SEMPRE, anche se scrivere i flag fallisce.
    // Prima stava dentro il `try` dopo due `await`: se uno dei due lanciava,
    // il pulsante non faceva assolutamente niente e l'utente restava sul
    // carosello a ritoccarlo, senza un errore né una via d'uscita.
    try {
      await recordConsent({ terms: "v1", cookie: "v1" });
      await setWelcomeSeen();
    } catch {
      // Flag non scritti: al prossimo avvio si rivedrà il benvenuto. Fastidio,
      // non un blocco.
    } finally {
      setBusy(false);
    }
    onDone(mode);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#faf9f6] text-foreground dark:bg-[#0b1020]">
      {/* Aloni colorati di sfondo — mai un fondo piatto */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-20 h-72 w-72 rounded-full bg-indigo-400/25 blur-3xl dark:bg-indigo-500/20" />
        <div className="absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-teal-300/25 blur-3xl dark:bg-teal-400/15" />
        <div className="absolute -bottom-28 left-1/4 h-72 w-72 rounded-full bg-amber-200/30 blur-3xl dark:bg-violet-500/15" />
      </div>

      {/* Logo + wordmark */}
      <header
        className="relative z-10 flex items-center justify-center gap-2 short:hidden"
        style={{ paddingTop: "max(env(safe-area-inset-top), 20px)" }}
      >
        {/* PNG da public/ (l'icon.svg di Next è una route: non esiste
            nell'export statico nativo). eslint-disable: niente next/image
            nell'export. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="h-8 w-8 rounded-[10px]" />
        <span className="font-display text-lg font-semibold tracking-tight">
          BudgetBase
        </span>
      </header>

      {/* Carosello: swipe avanti/indietro + snap */}
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="no-scrollbar relative z-10 flex flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {SLIDES.map(({ titleKey, bodyKey, Art }, k) => (
          <section
            key={titleKey}
            className="flex w-full shrink-0 grow-0 basis-full snap-center flex-col items-center justify-center px-8 text-center short:flex-row short:gap-10 short:text-left"
            aria-hidden={index !== k}
          >
            <div
              className="animate-[fv-fade-up_.55s_ease-out_both]"
              style={{ animationDelay: "0.05s" }}
            >
              <Art />
            </div>
            {/* In orizzontale lo schermo è alto 390 punti: illustrazione e
                testo stanno affiancati invece che uno sopra l'altro. */}
            <div>
            <h1
              className="mt-9 short:mt-0 max-w-xs text-balance font-display text-[28px] font-semibold leading-tight tracking-tight animate-[fv-fade-up_.55s_ease-out_both]"
              style={{ animationDelay: "0.15s" }}
            >
              {t(titleKey)}
            </h1>
            <p
              className="mt-3 max-w-xs text-[15px] leading-relaxed text-muted-foreground animate-[fv-fade-up_.55s_ease-out_both]"
              style={{ animationDelay: "0.25s" }}
            >
              {t(bodyKey)}
            </p>
            </div>
          </section>
        ))}
      </div>

      {/* Puntini cliccabili */}
      <div className="relative z-10 mb-5 flex justify-center gap-2 short:mb-2">
        {SLIDES.map((_, k) => (
          <button
            key={k}
            type="button"
            aria-label={`${k + 1}/${SLIDES.length}`}
            onClick={() => goTo(k)}
            className={
              "h-2 rounded-full transition-all duration-300 " +
              (k === index
                ? "w-7 bg-gradient-to-r from-indigo-600 to-teal-500"
                : "w-2 bg-foreground/15")
            }
          />
        ))}
      </div>

      {/* CTA fissa + consenso implicito */}
      <div
        className="relative z-10 mx-auto w-full max-w-2xl space-y-2.5 pl-[calc(1.5rem+env(safe-area-inset-left))] pr-[calc(1.5rem+env(safe-area-inset-right))]"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 24px)" }}
      >
        <div className="space-y-2.5 short:flex short:gap-3 short:space-y-0">
        <button
          type="button"
          disabled={busy}
          onClick={() => void finish("signup")}
          className="w-full short:flex-1 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-500 px-4 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-indigo-600/25 transition-transform active:scale-[0.98] disabled:opacity-60"
        >
          {t("onboarding.welcome.createAccount")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void finish("signin")}
          className="w-full short:flex-1 rounded-2xl border border-border bg-white/70 py-3 text-sm font-medium text-foreground/80 backdrop-blur transition-transform active:scale-[0.98] disabled:opacity-60 dark:bg-white/5"
        >
          {t("onboarding.welcome.haveAccount")}
        </button>
        </div>
        <p className="pt-0.5 text-center text-[11px] leading-relaxed text-muted-foreground">
          {t("onboarding.welcome.consentPre")}{" "}
          <button
            type="button"
            onClick={() => setLegalDoc("termini")}
            className="underline underline-offset-2"
          >
            {t("onboarding.welcome.terms")}
          </button>{" "}
          {t("common.and")}{" "}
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

      <LegalModal
        doc={legalDoc}
        locale={getLocale() === "en" ? "en" : "it"}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
}
