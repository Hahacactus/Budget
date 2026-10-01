"use client";

import * as React from "react";
import { LifeBuoy, Loader2, Copy, Check, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toaster";
import { isNative } from "@/lib/native";
import { isUnlocked } from "@/lib/crypto-session";
import {
  createRecoveryCodeNow,
  redeemRecoveryCode,
  hasRecoveryCode,
} from "@/lib/storage/unlock";
import { useT } from "@/lib/i18n/locale-context";
import { useStore } from "@/lib/store";
import { errorMessage } from "@/lib/utils";

// =============================================================================
// recovery-code-setting.tsx — l'ultima rete, e l'unico posto da cui si usa
// =============================================================================
// Copre il solo caso che nient'altro copre: password dimenticata E nessun
// dispositivo dove l'app sia ancora sbloccata.
//
// La card ha DUE stati, e sono lo stesso argomento visto dai due lati:
//   chiavi aperte    → si può creare il codice (prevenzione)
//   chiavi bloccate  → si può usarlo (rimedio), ed è l'unica schermata da cui
//                      si esce da una password reimpostata senza perdere tutto
//
// ⚠️ Il codice si mostra UNA volta. Non è pigrizia: conservarlo da qualche
// parte per poterlo rileggere significherebbe che chi legge quel posto apre
// tutti i dati, e la cifratura non varrebbe più niente.
//
// Volutamente in fondo alle impostazioni e senza inviti: chi non lo cerca non
// deve nemmeno sapere che esiste. Proporlo alla registrazione trasformerebbe
// un'app di budget in un corso di crittografia.
// =============================================================================

export function RecoveryCodeSetting() {
  const t = useT();
  const toast = useToast();
  const { refresh } = useStore();
  const [code, setCode] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [unlocked, setUnlocked] = React.useState<boolean | null>(null);
  const [recoverable, setRecoverable] = React.useState(false);

  React.useEffect(() => {
    if (!isNative()) return;
    const open = isUnlocked();
    setUnlocked(open);
    // A chiavi bloccate serve sapere se un codice esiste davvero: senza, la
    // card mostrerebbe un allarme rosso e un modulo che non può funzionare a
    // chi non ha mai generato niente.
    if (!open) void hasRecoveryCode().then(setRecoverable);
  }, []);

  if (!isNative() || unlocked === null) return null;
  if (!unlocked && !recoverable) return null;

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      setCode(await createRecoveryCodeNow());
      setCopied(false);
    } catch (e) {
      toast.error(t("settings.recoveryFailedCreate"), errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      // Niente appunti disponibili: il codice è comunque a schermo, che è il
      // modo in cui va copiato davvero (su carta).
    }
  };

  const handleRecover = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void (async () => {
      setBusy(true);
      setError(null);
      try {
        await redeemRecoveryCode(typed, password);
        // Senza ricaricare, la schermata «chiavi bloccate» restava lì: i dati
        // tornavano solo riaprendo l'app.
        await refresh();
        setTyped("");
        setPassword("");
        setUnlocked(true);
        toast.success(t("settings.recoveryUnlocked"), t("settings.recoveryUnlockedDesc"));
      } catch {
        // Volutamente generico: distinguere "codice sbagliato" da "password
        // sbagliata" direbbe a chi prova a indovinare quale metà ha azzeccato.
        setError(t("settings.recoveryFailed"));
      } finally {
        setBusy(false);
      }
    })();
  };

  // --- Chiavi bloccate: il rimedio ------------------------------------------
  if (!unlocked) {
    return (
      <Card className="border-expense/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-expense">
            <ShieldAlert className="h-4 w-4" /> {t("settings.recoveryUnlockTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
            {t("settings.recoveryUnlockDesc")}
          </p>
          <form onSubmit={handleRecover} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="rec-code">{t("settings.recoveryCode")}</Label>
              <Input
                id="rec-code"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rec-pwd">{t("settings.currentPassword")}</Label>
              <Input
                id="rec-pwd"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error ? (
              <p className="rounded-lg border border-expense/40 bg-expense/5 p-3 text-sm text-expense">
                {error}
              </p>
            ) : null}
            <Button type="submit" variant="outline" disabled={busy || !typed || !password}>
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> {t("settings.recoveryWorking")}
                </>
              ) : (
                <>
                  <LifeBuoy className="h-4 w-4" /> {t("settings.recoveryUnlockCta")}
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  // --- Chiavi aperte: la prevenzione ----------------------------------------
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <LifeBuoy className="h-4 w-4" /> {t("settings.recoveryCode")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t("settings.recoveryCodeDesc")}
        </p>

        {code ? (
          <div className="space-y-2">
            <div className="rounded-xl border border-border bg-muted/40 p-3 text-center font-mono text-base tracking-wide break-all">
              {code}
            </div>
            <p className="text-xs leading-relaxed text-expense">
              {t("settings.recoveryCodeOnce")}
            </p>
            <Button variant="outline" size="sm" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check className="h-4 w-4" /> {t("settings.copied")}
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> {t("settings.copy")}
                </>
              )}
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={handleGenerate} disabled={busy}>
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> {t("settings.recoveryWorking")}
              </>
            ) : (
              <>
                <LifeBuoy className="h-4 w-4" /> {t("settings.generateRecoveryCode")}
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
