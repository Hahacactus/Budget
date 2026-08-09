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
  const [phase, setPhase] = React.useState<Phase>("verifying");
  const [password, setPassword] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    void (async () => {
      const supabase = createClient();
      try {
        const url = new URL(window.location.href);
        const tokenHash = url.searchParams.get("token_hash");
        const code = url.searchParams.get("code");
        const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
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
        // Anche reimpostando si può scegliere una password già violata: il
        // controllo va fatto qui come nella registrazione, sennò il reset
        // diventa la scorciatoia per aggirarlo.
        if (await isPasswordPwned(password)) {
          setError(
            "Questa password è già comparsa in violazioni di dati note: chi attacca la prova per prima. Scegline un'altra."
          );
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
          setError(
            "Non è stato possibile trasferire la chiave dei tuoi dati sulla nuova password. " +
              "La password NON è stata cambiata, così i dati restano leggibili. Riprova."
          );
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
              ? "La nuova password deve essere diversa da quella attuale."
              : msg.includes("at least") || msg.includes("password should be")
                ? `La password deve essere lunga almeno ${MIN_PASSWORD_LENGTH} caratteri.`
                : "Non è stato possibile aggiornare la password. Riprova."
          );
          setSubmitting(false);
          return;
        }
        // Se (caso raro) la pagina è aperta dentro l'app nativa, aggiorna
        // anche la password nel gestore di sistema (app Password).
        if (isNative()) {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user?.email) void saveSharedCredential(user.email, password);
        }
        setPhase("done");
      } catch {
        setError("Non è stato possibile aggiornare la password. Riprova.");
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
              Verifica del link in corso…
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
                Link non valido o scaduto
              </h1>
              <p className="text-sm text-muted-foreground">
                I link di reimpostazione valgono una sola volta e per un tempo
                limitato. Richiedine uno nuovo da «Password dimenticata?» nella
                pagina di accesso.
              </p>
            </div>
            <Button asChild className="w-full" size="lg">
              <Link href="/login">Vai al login</Link>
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
                Imposta la nuova password
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Scegli una password di almeno {MIN_PASSWORD_LENGTH} caratteri, diversa da quelle
                che usi altrove.
              </p>
            </div>
            {/* AVVISO E2EE — non è pignoleria legale, è l'unica occasione in
                cui l'utente può ancora fermarsi. I dati sono cifrati con una
                chiave che si apre solo con la vecchia password: reimpostarla
                da un dispositivo dove l'app non è installata li rende
                illeggibili per sempre, e nessuno può rimediare. */}
            <div className="mb-5 flex gap-2.5 rounded-xl border border-expense/40 bg-expense/5 p-3.5 text-left text-sm">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-expense" />
              <div className="space-y-1.5 text-muted-foreground">
                <p className="font-medium text-foreground">
                  Se hai già dei movimenti, leggi prima questo
                </p>
                <p>
                  I tuoi dati sono cifrati con una chiave che si apre solo con
                  la <strong>vecchia</strong> password. Reimpostandola qui, quei
                  dati restano leggibili solo se completi l’operazione{" "}
                  <strong>dal dispositivo dove l’app è già installata e in
                  uso</strong>.
                </p>
                <p>
                  Da un dispositivo nuovo servirebbe il codice di recupero. Se
                  non ne hai uno e ricordi la vecchia password, chiudi questa
                  pagina e cambiala dalle impostazioni dell’app: è la strada
                  sicura.
                </p>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">Nuova password</Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showPwd ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Almeno 8 caratteri"
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-secondary"
                    aria-label={
                      showPwd ? "Nascondi password" : "Mostra password"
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
                    Salvataggio…
                  </>
                ) : (
                  "Salva la nuova password"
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
                Password aggiornata
              </h1>
              <p className="text-sm text-muted-foreground">
                Da adesso usa la nuova password. Se usi l&apos;app su iPhone,
                apri l&apos;app e accedi con la nuova password.
              </p>
            </div>
            <Button asChild className="w-full" size="lg">
              <Link href="/">Vai all&apos;app</Link>
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
