"use client";

import * as React from "react";
import { Fingerprint } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/locale-context";
import {
  biometricAvailable,
  isLockEnabled,
  setLockEnabled,
} from "@/lib/app-lock";

/**
 * Card Impostazioni per il blocco biometrico. Si mostra SOLO nella build
 * nativa quando il dispositivo ha una biometria disponibile; altrimenti null.
 */
export function AppLockSetting() {
  const t = useT();
  const [available, setAvailable] = React.useState(false);
  const [enabled, setEnabled] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const avail = await biometricAvailable();
      const en = await isLockEnabled();
      if (cancelled) return;
      setAvailable(avail);
      setEnabled(en);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready || !available) return null;

  const toggle = async () => {
    setBusy(true);
    try {
      const next = await setLockEnabled(!enabled);
      setEnabled(next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Fingerprint className="h-4 w-4" /> {t("settings.appLockTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {t("settings.appLockDesc")}
        </p>
        <div className="flex items-center gap-2">
          <span
            className={`text-sm font-medium ${enabled ? "text-income" : "text-muted-foreground"}`}
          >
            {enabled ? t("settings.appLockOn") : t("settings.appLockOff")}
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={toggle} disabled={busy}>
          {enabled ? t("settings.appLockDisable") : t("settings.appLockEnable")}
        </Button>
      </CardContent>
    </Card>
  );
}
