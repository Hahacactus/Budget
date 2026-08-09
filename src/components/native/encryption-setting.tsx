"use client";

import * as React from "react";
import { ShieldCheck, ShieldAlert, Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toaster";
import { isNative } from "@/lib/native";
import { isUnlocked } from "@/lib/crypto-session";
import { runMigrationNow, encryptionState } from "@/lib/storage/unlock";
import { errorMessage } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";

// =============================================================================
// encryption-setting.tsx — lo stato della cifratura, in chiaro davanti a chi usa
// =============================================================================
// Esiste per un motivo preciso: la migrazione è **best-effort** e fallisce in
// silenzio per non chiudere fuori l'utente dai propri dati. Ottima decisione,
// pessima conseguenza — è fallita tre volte di fila senza che nessuno potesse
// accorgersene, perché l'errore moriva in una console che su un telefono non si
// apre. Qui si vede lo stato, si legge l'errore e si può riprovare a mano.
//
// Solo NATIVO: sul web le chiavi non si aprono affatto (la password non esiste
// mai sul client), quindi la card non avrebbe niente da dire.
// =============================================================================

export function EncryptionSetting() {
  const t = useT();
  const toast = useToast();
  const [running, setRunning] = React.useState(false);
  const [state, setState] = React.useState<{
    unlocked: boolean;
    lastError: string | null;
  } | null>(null);

  const refresh = React.useCallback(() => {
    setState({ unlocked: isUnlocked(), lastError: encryptionState().lastError });
  }, []);

  React.useEffect(() => {
    if (isNative()) refresh();
  }, [refresh]);

  if (!isNative() || !state) return null;

  const handleRun = async () => {
    setRunning(true);
    try {
      const migrated = await runMigrationNow();
      toast.success(
        migrated > 0
          ? t("settings.encryptedRows", { n: migrated })
          : t("settings.nothingToEncrypt")
      );
    } catch (e) {
      toast.error(t("settings.encryptFailed"), errorMessage(e));
    } finally {
      setRunning(false);
      refresh();
    }
  };

  const ok = state.unlocked && !state.lastError;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {ok ? (
            <ShieldCheck className="h-4 w-4 text-income" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-expense" />
          )}
          {t("settings.encryption")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {ok
            ? t("settings.encryptionOk")
            : state.unlocked
              ? t("settings.encryptionPending")
              : t("settings.encryptionLocked")}
        </p>

        {state.lastError ? (
          <div className="rounded-lg border border-expense/40 bg-expense/5 p-3 text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">
              {t("settings.encryptionLastError")}{" "}
            </span>
            {state.lastError}
          </div>
        ) : null}

        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRun} disabled={running || !state.unlocked}>
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> {t("settings.encrypting")}
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" /> {t("settings.encryptNow")}
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={refresh}
            aria-label={t("settings.refresh")}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
