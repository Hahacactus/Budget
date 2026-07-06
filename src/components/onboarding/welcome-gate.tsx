"use client";

// =============================================================================
// welcome-gate.tsx — mostra il benvenuto SOLO nel nativo al primo avvio.
// =============================================================================
// Web o welcome già visto → passthrough (rende children = login). Nativo + non
// visto → WelcomeSlides. Alla fine ricarica /login (nel nativo servito da
// /login/) con la tab giusta: al reload welcome.seen è true → passthrough.
// =============================================================================

import * as React from "react";
import { isNative } from "@/lib/native";
import { getWelcomeSeen } from "@/lib/onboarding/flags";
import { WelcomeSlides } from "./welcome-slides";

export function WelcomeGate({ children }: { children: React.ReactNode }) {
  const [show, setShow] = React.useState<boolean | null>(() =>
    isNative() ? null : false
  );

  React.useEffect(() => {
    if (!isNative()) return;
    let cancelled = false;
    void (async () => {
      const seen = await getWelcomeSeen();
      if (!cancelled) setShow(!seen);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (show === null) {
    return <div className="min-h-dvh bg-background" aria-busy="true" />;
  }
  if (show) {
    return (
      <WelcomeSlides
        onDone={(mode) =>
          window.location.assign(
            mode === "signup" ? "/login/?mode=signup" : "/login/"
          )
        }
      />
    );
  }
  return <>{children}</>;
}
