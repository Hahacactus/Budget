"use client";

import * as React from "react";
import { KeyRound, Loader2, Eye, EyeOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toaster";
import { isNative } from "@/lib/native";
import { saveSharedCredential } from "@/lib/native-credentials";
import { createClient } from "@/lib/supabase/client";
import { isPasswordPwned, MIN_PASSWORD_LENGTH } from "@/lib/pwned-password";
import { changePassword } from "@/lib/storage/unlock";
import { useT } from "@/lib/i18n/locale-context";

// =============================================================================
// change-password-setting.tsx — la strada sicura per cambiare password
// =============================================================================
// È la prima delle tre reti contro la password dimenticata, e la più solida:
// chi sa la vecchia password recupera i propri dati su QUALUNQUE dispositivo,
// senza dipendere dal Keychain né da un codice di recupero generato per tempo.
//
// ⚠️ CHIEDE LA VECCHIA PASSWORD anche se l'utente è già dentro. Sembra un
// passaggio inutile — la sessione è attiva, l'app è sbloccata — e invece è
// tutto il punto: la password vecchia è l'unica cosa che apre l'involucro
// delle chiavi. Fidandosi della sessione, chi la cambia da un dispositivo
// dove le chiavi NON sono sbloccate si ritroverebbe i dati illeggibili.
//
// Solo NATIVO: sul web la cifratura non si attiva (la password non esiste mai
// sul client), quindi qui un cambio password lascerebbe indietro gli
// involucri. Meglio nessun bottone che un bottone che perde i dati.
// =============================================================================

export function ChangePasswordSetting() {
  const t = useT();
  const toast = useToast();
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [repeat, setRepeat] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (!isNative()) return null;

  const reset = () => {
    setCurrent("");
    setNext("");
    setRepeat("");
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void (async () => {
      setError(null);
      if (next.length < MIN_PASSWORD_LENGTH) {
        setError(t("login.err.weak", { n: MIN_PASSWORD_LENGTH }));
        return;
      }
      if (next !== repeat) {
        setError(t("settings.passwordMismatch"));
        return;
      }
      setBusy(true);
      // Stesso controllo della registrazione e del reset: senza, cambiare
      // password diventerebbe la scorciatoia per aggirarlo.
      if (await isPasswordPwned(next)) {
        setError(t("login.err.pwned"));
        setBusy(false);
        return;
      }
      const outcome = await changePassword(current, next);
      setBusy(false);
      if (outcome === "wrong-old") {
        setError(t("settings.wrongCurrentPassword"));
        return;
      }
      if (outcome === "failed") {
        setError(t("settings.passwordChangeFailed"));
        return;
      }
      // Il gestore di sistema tiene ancora quella vecchia: senza questo, al
      // prossimo accesso suggerirebbe una password che non funziona più.
      const {
        data: { user },
      } = await createClient().auth.getUser();
      if (user?.email) void saveSharedCredential(user.email, next);
      reset();
      toast.success(t("settings.passwordChanged"), t("settings.passwordChangedDesc"));
    })();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" /> {t("settings.changePassword")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
          {t("settings.changePasswordDesc")}
        </p>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="pwd-current">{t("settings.currentPassword")}</Label>
            <Input
              id="pwd-current"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pwd-new">{t("settings.newPassword")}</Label>
            <div className="relative">
              <Input
                id="pwd-new"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                placeholder={t("login.pwdPlaceholder", { n: MIN_PASSWORD_LENGTH })}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                aria-label={t("settings.newPassword")}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pwd-repeat">{t("settings.confirmPassword")}</Label>
            <Input
              id="pwd-repeat"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
              required
            />
          </div>

          {error ? (
            <p className="rounded-lg border border-expense/40 bg-expense/5 p-3 text-sm text-expense">
              {error}
            </p>
          ) : null}

          {/* Il bottone si disabilita, gli input NO: un input disabilitato è
              escluso dal body e le credenziali si perdono (vale per la POST
              del login, e qui evita comunque che il gestore di sistema veda
              campi vuoti). */}
          <Button type="submit" variant="outline" disabled={busy || !current || !next}>
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> {t("settings.changingPassword")}
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" /> {t("settings.changePassword")}
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
