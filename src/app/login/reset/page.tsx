"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { isNative, hasLoginMarker } from "@/lib/native";
import { saveSharedCredential } from "@/lib/native-credentials";
import { rewrapKeysForNewPassword, changePassword } from "@/lib/storage/unlock";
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
  const router = useRouter();
  const [phase, setPhase] = React.useState<Phase>("verifying");
  // La prima domanda: chi ricorda la vecchia password la usa per spostare la
  // chiave dei dati sulla nuova (la rete migliore, vale su ogni dispositivo);
  // chi non la ricorda vede l'avviso rosso. `null` = non ha ancora risposto.
  const [remembers, setRemembers] = React.useState<boolean | null>(null);
  const [oldPassword, setOldPassword] = React.useState("");
  const [password, setPassword] = React.useState("");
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

  // Dopo il cambio, comunque sia avvenuto.
  const finish = async () => {
    const supabase = createClient();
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
  };

  // Chi ricorda la vecchia password: la stessa strada del cambio password
  // dalle Impostazioni (riapre gli involucri con la vecchia, li richiude con la
  // nuova, poi cambia la password; se l'ultimo passo fallisce li rimette).
  const submitWithOld = async () => {
    if (oldPassword === password) {
      setError(t("reset.errDifferent"));
      return;
    }
    const result = await changePassword(oldPassword, password);
    if (result === "wrong-old") {
      setError(t("reset.errWrongOld"));
      return;
    }
    if (result === "failed") {
      setError(t("reset.errGeneric"));
      return;
    }
    await finish();
  };

  // Chi non la ricorda: le chiavi si salvano solo se sono già su questo
  // dispositivo (link aperto nell'app), sennò servirà il codice di recupero.
  const submitWithoutOld = async () => {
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
      return;
    }
    const { error: err } = await createClient().auth.updateUser({ password });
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
      return;
    }
    await finish();
  };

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
          return;
        }
        // Anche reimpostando si può scegliere una password già violata: il
        // controllo va fatto qui come nella registrazione, sennò il reset
        // diventa la scorciatoia per aggirarlo.
        if (await isPasswordPwned(password)) {
          setError(t("login.err.pwned"));
          return;
        }
        await (remembers ? submitWithOld() : submitWithoutOld());
      } catch {
        setError(t("reset.errGeneric"));
      } finally {
        setSubmitting(false);
      }
    })();
  };

  // Chi ha aperto il link ma non vuole cambiare niente. Se su questo
  // dispositivo era già dentro, torna all'app; altrimenti la sessione del link
  // si chiude e si accede con la password, che è ciò che apre le chiavi.
  const cancel = async () => {
    if (isNative() && (await hasLoginMarker())) {
      router.replace("/");
      return;
    }
    await createClient().auth.signOut({ scope: "local" });
    router.replace(isNative() ? "/login" : "/");
  };

  const backToQuestion = () => {
    setRemembers(null);
    setError(null);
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

        {phase === "ready" && remembers === null ? (
          <div className="text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary shadow-soft">
              <KeyRound className="h-7 w-7" strokeWidth={2} />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-semibold tracking-tight">
                {t("reset.askTitle")}
              </h1>
              <p className="text-sm text-muted-foreground">{t("reset.askDesc")}</p>
            </div>
            <div className="space-y-2.5">
              <Button className="w-full" size="lg" onClick={() => setRemembers(true)}>
                {t("reset.askYes")}
              </Button>
              <Button
                className="w-full"
                size="lg"
                variant="outline"
                onClick={() => setRemembers(false)}
              >
                {t("reset.askNo")}
              </Button>
              <Button
                className="w-full"
                size="lg"
                variant="ghost"
                onClick={() => void cancel()}
              >
                {t("reset.askCancel")}
              </Button>
            </div>
          </div>
        ) : null}

        {phase === "ready" && remembers !== null ? (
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
            {/* AVVISO E2EE — solo per chi NON ricorda la vecchia password: è
                l'ultimo momento in cui può ancora fermarsi prima di rendere
                illeggibili i propri movimenti. Dice cosa succede in una riga e
                poi i due casi possibili, ognuno con la sua azione. */}
            {!remembers ? (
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
            ) : null}
            <form onSubmit={handleSubmit} className="space-y-4">
              {remembers ? (
                <PasswordField
                  id="old-password"
                  label={t("reset.oldPassword")}
                  autoComplete="current-password"
                  value={oldPassword}
                  onChange={setOldPassword}
                />
              ) : null}
              <PasswordField
                id="new-password"
                label={t("reset.newPassword")}
                autoComplete="new-password"
                value={password}
                onChange={setPassword}
                placeholder={t("login.pwdPlaceholder", { n: MIN_PASSWORD_LENGTH })}
                minLength={MIN_PASSWORD_LENGTH}
              />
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
                disabled={
                  submitting ||
                  password.length < MIN_PASSWORD_LENGTH ||
                  (remembers === true && !oldPassword)
                }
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
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={backToQuestion}
                disabled={submitting}
              >
                {t("reset.back")}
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

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  minLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
  minLength?: number;
}) {
  const t = useT();
  const [show, setShow] = React.useState(false);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required
          minLength={minLength}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-secondary"
          aria-label={show ? t("reset.hidePwd") : t("reset.showPwd")}
          tabIndex={-1}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
