"use client";

// =============================================================================
// welcome-slides.tsx — benvenuto nativo: 2-3 slide + consenso + CTA.
// =============================================================================
// Reso solo dal WelcomeGate nel nativo al primo avvio. Fuori dal LocaleProvider
// → usa il `t` di MODULO. I link legali aprono i documenti IN-APP (LegalModal),
// non un URL esterno.
// =============================================================================

import * as React from "react";
import { recordConsent, setWelcomeSeen } from "@/lib/onboarding/flags";
import { t } from "@/lib/i18n/dictionaries";
import { getLocale } from "@/lib/i18n/runtime";
import { LegalModal } from "@/components/legal/legal-modal";
import type { LegalDoc } from "@/components/legal/legal-meta";

const SLIDES = [
  { icon: "📊", titleKey: "onboarding.welcome.s1.title", bodyKey: "onboarding.welcome.s1.body" },
  { icon: "🧾", titleKey: "onboarding.welcome.s2.title", bodyKey: "onboarding.welcome.s2.body" },
  { icon: "👨‍👩‍👧", titleKey: "onboarding.welcome.s3.title", bodyKey: "onboarding.welcome.s3.body" },
];

export function WelcomeSlides({
  onDone,
}: {
  onDone: (mode: "signup" | "signin") => void;
}) {
  const [i, setI] = React.useState(0);
  const [accepted, setAccepted] = React.useState(false);
  const last = i === SLIDES.length - 1;

  const [legalDoc, setLegalDoc] = React.useState<LegalDoc | null>(null);

  const finish = async (mode: "signup" | "signin") => {
    await recordConsent({ terms: "v1", cookie: "v1" });
    await setWelcomeSeen();
    onDone(mode);
  };

  const slide = SLIDES[i];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
        <div className="text-6xl mb-6" aria-hidden>
          {slide.icon}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t(slide.titleKey)}
        </h1>
        <p className="mt-3 text-sm text-muted-foreground max-w-sm">
          {t(slide.bodyKey)}
        </p>
      </div>

      <div className="flex justify-center gap-2 mb-6">
        {SLIDES.map((_, k) => (
          <span
            key={k}
            className={
              "h-2 rounded-full transition-all " +
              (k === i ? "w-6 bg-primary" : "w-2 bg-border")
            }
          />
        ))}
      </div>

      <div className="px-8 pb-10 space-y-4">
        {last ? (
          <>
            <label className="flex items-start gap-2 text-left text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                {t("onboarding.welcome.consentPre")}{" "}
                <button
                  type="button"
                  onClick={() => setLegalDoc("termini")}
                  className="text-primary underline"
                >
                  {t("onboarding.welcome.terms")}
                </button>{" "}
                {t("common.and")}{" "}
                <button
                  type="button"
                  onClick={() => setLegalDoc("privacy")}
                  className="text-primary underline"
                >
                  {t("onboarding.welcome.privacy")}
                </button>
                .
              </span>
            </label>
            <button
              type="button"
              disabled={!accepted}
              onClick={() => void finish("signup")}
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {t("onboarding.welcome.createAccount")}
            </button>
            <button
              type="button"
              disabled={!accepted}
              onClick={() => void finish("signin")}
              className="w-full text-sm text-muted-foreground underline underline-offset-4 disabled:opacity-50"
            >
              {t("onboarding.welcome.haveAccount")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setI((n) => n + 1)}
            className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
          >
            {t("onboarding.welcome.next")}
          </button>
        )}
      </div>
      <LegalModal
        doc={legalDoc}
        locale={getLocale() === "en" ? "en" : "it"}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
}
