"use client";

import * as React from "react";
import Link from "next/link";
import {
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { isPasswordPwned, MIN_PASSWORD_LENGTH } from "@/lib/pwned-password";
import { isNative } from "@/lib/native";
import { saveSharedCredential } from "@/lib/native-credentials";
import { rewrapKeysForNewPassword } from "@/lib/storage/unlock";
import { useT } from "@/lib/i18n/locale-context";
import { takeDeepLinkParams } from "@/components/native/deep-link-handler";

/**
 * Reimpostazione password: qui atterra il link della mail di recovery.
 *
 * Il link può arrivare in TRE forme, tutte gestite (dipende da come è stato
 * avviato il flusso e dal template email):
 *  - `?token_hash=…&type=recovery`  → verifyOtp (funziona OVUNQUE, anche in un
 *    browser diverso da quello che ha chiesto il reset — è la forma che
 *    impostiamo nel template email);
 *  - `#access_token=…&refresh_token=…` → setSession (flusso implicito, es.
 *    reset richiesto dall'app nativa);
 *  - `?code=…` → exchangeCodeForSession (PKCE, reset richiesto dal web nello
 *    STESSO browser; @supabase/ssr può averlo già consumato da solo, in quel
 *    caso troviamo direttamente la sessione).
 */

type Phase = "verifying" | "ready" | "invalid" | "done";

export default function ResetPasswordPage() {
  const t = useT();
  const [phase, setPhase] = React.useState<Phase>("verifying");
  const [password, setPassword] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    void (async () => {
      const supabase = createClient();
      try {
        // Due sorgenti, nell'ordine: l'URL della pagina, e — solo se lì non
        // c'è niente — quello che il link di sistema ha lasciato in consegna.
        // ⚠️ La seconda non è ridondanza: nel WebView nativo la query si perde
        // durante il cambio di pagina (stessa trappola di
        // `window.location.assign`), e qui il prezzo sarebbe il token di un
        // link che vale una volta sola. Senza fallback il reset dentro l'app
        // atterrerebbe su «link non valido».
        const url = new URL(window.location.href);
        const carried =
          url.search || url.hash ? "" : (takeDeepLinkParams() ?? "");
        const params = carried
          ? new URL(`https://x/${carried}`)
          : url;
        const tokenHash = params.searchParams.get("token_hash");
        const code = params.searchParams.get("code");
        const hash = new URLSearchParams(params.hash.replace(/^#/, ""));
        const accessToken = hash.get("access_token");
        const refreshToken = hash.get("refresh_token");

        if (tokenHash) {
          const { error: err } = await supabase.auth.verifyOtp({
            type: "recovery",
            token_hash: tokenHash,
          });
          if (!err) {
            setPhase("ready");
            return;
          }
        }
        if (accessToken && refreshToken) {
          const { error: err } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (!err) {
            setPhase("ready");
            return;
          }
        }
        if (code) {
          const { error: err } = await supabase.auth.exchangeCodeForSession(
            code
          );
          if (!err) {
            setPhase("ready");
            return;
          }
        }
        // Il client web può aver già consumato ?code= da solo
        // (detectSessionInUrl): se c'è una sessione siamo comunque a posto.
        const {
          data: { session },
        } = await supabase.auth.getSession();
        setPhase(session ? "ready" : "invalid");
      } catch {
        setPhase("invalid");
      }
    })();
  }, []);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void (async () => {
      setSubmitting(true);
      setError(null);
      try {
        // Il minimo lo impongono anche `minLength` e il bottone disabilitato,
        // ma vale scriverlo: il minimo di Supabase è 8 e questo è il punto in
        // cui la regola nostra deve valere comunque.
        if (password.length < MIN_PASSWORD_LENGTH) {
          setError(t("login.err.weak", { n: MIN_PASSWORD_LENGTH }));
          setSubmitting(false);
          return;
        }
        // Anche reimpostando si può scegliere una password già violata: il
        // controllo va fatto qui come nella registrazione, sennò il reset
        // diventa la scorciatoia per aggirarlo.
        if (await isPasswordPwned(password)) {
          setError(t("login.err.pwned"));
          setSubmitting(false);
          return;
        }
        // ⚠️ PRIMA di cambiare la password, le chiavi vanno portate sotto
        // quella nuova. È la seconda delle tre reti, e senza questa chiamata
        // l'avviso qui sopra prometteva un salvataggio che non avveniva: chi
        // completava il reset dal proprio dispositivo si ritrovava comunque i
        // dati illeggibili.
        //
        // In questo ordine, un errore qui lascia le cose ESATTAMENTE come
        // stavano — vecchia password ancora valida, involucri intatti — e si
        // può riprovare. Al contrario, cambiare prima la password e poi
        // fallire il re-incarto è senza ritorno.
        try {
          await rewrapKeysForNewPassword(password);
        } catch {
          setError(t("reset.errRewrap"));
          setSubmitting(false);
          return;
        }
        const supabase = createClient();
        const { error: err } = await supabase.auth.updateUser({ password });
        if (err) {
          const msg = err.message.toLowerCase();
          setError(
            msg.includes("different from the old") ||
              msg.includes("same password")
              ? t("reset.errDifferent")
              : msg.includes("at least") || msg.includes("password should be")
                ? t("login.err.weak", { n: MIN_PASSWORD_LENGTH })
                : t("reset.errGeneric")
          );
          setSubmitting(false);
          return;
        }
        // Dentro l'app nativa (dove il link atterra da quando il dominio è
        // associato) si aggiorna anche la password nel gestore di sistema:
        // altrimenti al prossimo accesso suggerirebbe quella vecchia.
        if (isNative()) {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user?.email) void saveSharedCredential(user.email, password);
        } else {
          // Sul sito la sessione serviva solo a cambiare la password: via il
          // cookie, che altrimenti resterebbe per mesi (Cookie Policy §3).
          await supabase.auth.signOut({ scope: "local" });
        }
        setPhase("done");
      } catch {
        setError(t("reset.errGeneric"));
        setSubmitting(false);
      }
    })();
  };

  return (
    <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
      <CardContent className="p-6 md:p-8">
        {phase === "verifying" ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              {t("reset.verifying")}
            </p>
          </div>
        ) : null}

        {phase === "invalid" ? (
          <div className="text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-expense-soft text-expense-foreground shadow-soft">
              <AlertCircle className="h-7 w-7" strokeWidth={2.25} />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight">
                {t("reset.invalidTitle")}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t("reset.invalidDesc")}
              </p>
            </div>
            <Button asChild className="w-full" size="lg">
              <Link href="/login">{t("reset.goToLogin")}</Link>
            </Button>
          </div>
        ) : null}

        {phase === "ready" ? (
          <>
            <div className="flex flex-col items-center text-center mb-6">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary shadow-soft">
                <KeyRound className="h-7 w-7" strokeWidth={2} />
              </div>
              <h1 className="mt-3 text-xl font-semibold tracking-tight">
                {t("reset.title")}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {t("reset.subtitle", { n: MIN_PASSWORD_LENGTH })}
              </p>
            </div>
            {/* AVVISO E2EE — non è pignoleria legale, è l'ultimo momento in
                cui l'utente può ancora fermarsi prima di rendere illeggibili i
                propri movimenti.
                La prima versione spiegava la crittografia («una chiave che si
                apre solo con la vecchia password») e non diceva cosa fare: chi
                la leggeva restava senza una decisione. Ora dice cosa succede
                in una riga e poi elenca i tre casi possibili, ognuno con la
                sua azione. Le tre domande servono a farsi riconoscere: la
                gente non sa se ha «un involucro», sa se si ricorda la
                password. */}
            <div className="mb-5 flex gap-2.5 rounded-xl border border-expense/40 bg-expense/5 p-3.5 text-left text-sm">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-expense" />
              <div className="space-y-2.5 text-muted-foreground">
                <p className="font-semibold text-expense">
                  {t("reset.warnTitle")}
                </p>
                <p>{t("reset.warnBody")}</p>
                <ul className="space-y-2">
                  <li>
                    <span className="font-medium text-foreground">
                      {t("reset.warnRemember")}
                    </span>{" "}
                    {t("reset.warnRememberDo")}
                  </li>
                  <li>
                    <span className="font-medium text-foreground">
                      {t("reset.warnCode")}
                    </span>{" "}
                    {t("reset.warnCodeDo")}
                  </li>
                  <li>
                    <span className="font-medium text-foreground">
                      {t("reset.warnNeither")}
                    </span>{" "}
                    {t("reset.warnNeitherDo")}
                  </li>
                </ul>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">{t("reset.newPassword")}</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showPwd ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("login.pwdPlaceholder", { n: MIN_PASSWORD_LENGTH })}
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-secondary"
                    aria-label={
                      showPwd ? t("reset.hidePwd") : t("reset.showPwd")
                    }
                    tabIndex={-1}
                  >
                    {showPwd ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-expense-soft px-3 py-2.5 text-sm text-expense-foreground border border-expense/20"
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}
              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={submitting || password.length < MIN_PASSWORD_LENGTH}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("reset.saving")}
                  </>
                ) : (
                  t("reset.save")
                )}
              </Button>
            </form>
          </>
        ) : null}

        {phase === "done" ? (
          <div className="text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-income-soft text-income-foreground shadow-soft">
              <CheckCircle2 className="h-7 w-7" strokeWidth={2.25} />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight">
                {t("reset.doneTitle")}
              </h1>
              <p className="text-sm text-muted-foreground">
                {t("reset.doneDesc")}
              </p>
            </div>
            <Button asChild className="w-full" size="lg">
              <Link href="/">{t("reset.goToApp")}</Link>
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
