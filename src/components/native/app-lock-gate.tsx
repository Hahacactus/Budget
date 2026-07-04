"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { App } from "@capacitor/app";
import { isNative } from "@/lib/native";
import { isLockEnabled, verifyBiometric } from "@/lib/app-lock";
import { useT } from "@/lib/i18n/locale-context";

// =============================================================================
// AppLockGate — overlay di blocco biometrico (Face ID / Touch ID).
// =============================================================================
// Se il blocco è attivo (build nativa), copre l'app con un overlay finché non
// si verifica l'identità:
//  - all'AVVIO dell'app;
//  - al RIENTRO dal background (App appStateChange isActive) — così mettere
//    l'app in multitasking o bloccare il telefono ri-arma il lock.
// Sul web / lock disattivato è un passthrough totale.
// =============================================================================

export function AppLockGate({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [locked, setLocked] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const enabledRef = React.useRef(false);
  const wasBackgroundRef = React.useRef(false);

  const attemptUnlock = React.useCallback(async () => {
    setChecking(true);
    const ok = await verifyBiometric();
    setChecking(false);
    if (ok) setLocked(false);
  }, []);

  React.useEffect(() => {
    if (!isNative()) return;
    let cancelled = false;

    (async () => {
      const enabled = await isLockEnabled();
      if (cancelled) return;
      enabledRef.current = enabled;
      if (enabled) {
        setLocked(true);
        void attemptUnlock();
      }
    })();

    // Ri-arma il lock quando l'app torna in primo piano dopo essere andata
    // in background (solo se il lock è attivo).
    const sub = App.addListener("appStateChange", ({ isActive }) => {
      if (!enabledRef.current) return;
      if (!isActive) {
        wasBackgroundRef.current = true;
      } else if (wasBackgroundRef.current) {
        wasBackgroundRef.current = false;
        setLocked(true);
        void attemptUnlock();
      }
    });

    return () => {
      cancelled = true;
      void sub.then((s) => s.remove());
    };
  }, [attemptUnlock]);

  return (
    <>
      {children}
      {locked ? (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-background">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary">
            <Lock className="h-7 w-7 text-muted-foreground" />
          </div>
          <div className="text-center px-8">
            <p className="text-lg font-semibold">iVault</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("lock.locked")}
            </p>
          </div>
          <button
            onClick={() => void attemptUnlock()}
            disabled={checking}
            className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {checking ? t("lock.checking") : t("lock.unlock")}
          </button>
        </div>
      ) : null}
    </>
  );
}
