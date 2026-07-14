"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  ScanFace,
  Fingerprint,
  KeyRound,
  Wand2,
  ArrowLeft,
  MailCheck,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { safeNext } from "@/lib/safe-redirect";
import {
  isNative,
  setLoginMarker,
  IS_NATIVE_BUILD,
  REMOTE_BASE,
} from "@/lib/native";
import {
  biometricKindAvailable,
  verifyBiometric,
  type BiometricKind,
} from "@/lib/app-lock";
import {
  saveLoginCredentials,
  getLoginCredentials,
  clearLoginCredentials,
  generatePassword,
} from "@/lib/native-credentials";
import { WelcomeGate } from "@/components/onboarding/welcome-gate";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  // useSearchParams richiede di essere wrapped in Suspense in Next 14.
  return (
    <WelcomeGate>
      <Suspense fallback={null}>
        <LoginPageInner />
      </Suspense>
    </WelcomeGate>
  );
}

type Mode = "signin" | "signup";

/** Mappa il codice errore (query param ?error=) a un messaggio leggibile.
 *  Gli errori arrivano via redirect dalle route handler /api/auth/* (vedi
 *  src/app/api/auth/signin/route.ts). Messaggi volutamente generici per non
 *  rivelare se un'email esiste (anti-enumeration). */
function messageForError(code: string | null): string | null {
  switch (code) {
    case "missing":
      return "Inserisci email e password.";
    case "invalid":
      return "Email o password non corretti.";
    case "unconfirmed":
      return "Email non ancora confermata. Controlla la tua casella di posta per il link di conferma.";
    case "exists":
      return "Email già registrata. Usa «Accedi», oppure reimposta la password.";
    case "weak":
      return "La password deve essere lunga almeno 8 caratteri.";
    case "ratelimit":
      return "Troppi tentativi. Riprova tra qualche minuto.";
    default:
      return code ? "Si è verificato un errore. Riprova." : null;
  }
}

/** Mappa gli errori supabase-js (auth client-side, build NATIVA) sugli stessi
 *  codici usati dalle route server, così i messaggi restano identici. */
function codeForSupabaseError(message: string): string {
  const msg = message.toLowerCase();
  if (msg.includes("invalid login credentials")) return "invalid";
  if (msg.includes("email not confirmed")) return "unconfirmed";
  if (msg.includes("already registered")) return "exists";
  if (msg.includes("at least 8") || msg.includes("password should be"))
    return "weak";
  if (msg.includes("rate limit") || msg.includes("too many")) return "ratelimit";
  return "generic";
}

function LoginPageInner() {
  const params = useSearchParams();
  const router = useRouter();
  // SEC: validiamo `next` per prevenire open-redirect. Accettiamo SOLO path
  // interni che iniziano con "/" e non "//..." (protocol-relative URL).
  const nextUrl = safeNext(params.get("next"));

  const initialMode: Mode =
    params.get("mode") === "signup" ? "signup" : "signin";
  const [mode, setMode] = React.useState<Mode>(initialMode);
  const [email, setEmail] = React.useState(params.get("email") ?? "");

  // NATIVO (export statico): al primo render useSearchParams può essere ancora
  // vuoto e useState congela "signin" → il bottone "Crea account" del benvenuto
  // atterrava sulla tab Accedi. Quando i param arrivano, allineiamo la tab
  // (l'utente può comunque cambiarla dopo).
  React.useEffect(() => {
    // 1) Scelta dal benvenuto nativo: arriva in localStorage (one-shot) —
    //    canale affidabile nel WebView, dove la query di una navigazione piena
    //    può perdersi con l'export statico.
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem("familyvault.login.mode");
      if (stored) window.localStorage.removeItem("familyvault.login.mode");
    } catch {
      /* storage negato: restano i fallback sotto */
    }
    // 2) Fallback: query letta sia da useSearchParams (web) sia direttamente
    //    da window.location (belt-and-braces per l'export statico).
    const sp = new URLSearchParams(window.location.search);
    if (
      stored === "signup" ||
      sp.get("mode") === "signup" ||
      params.get("mode") === "signup"
    ) {
      setMode("signup");
    }
    const em = sp.get("email") ?? params.get("email");
    if (em) setEmail((cur) => cur || em);
  }, [params]);
  const [password, setPassword] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(() =>
    messageForError(params.get("error"))
  );

  // Vista "password dimenticata": form separato (sempre client-side, non
  // passa dalle route /api/auth/*).
  const [forgot, setForgot] = React.useState(false);
  const [forgotSent, setForgotSent] = React.useState(false);

  // NATIVO: accesso rapido quando c'è una credenziale nel Keychain (salvata
  // all'ultimo login riuscito) e una verifica di identità è disponibile.
  // Il TIPO decide l'etichetta: Face ID (iPhone), Touch ID (Mac/iPad con
  // sensore), password del dispositivo (es. app iPad su Mac mini).
  const [bioKind, setBioKind] = React.useState<BiometricKind | null>(null);
  React.useEffect(() => {
    if (!isNative()) return;
    void (async () => {
      const [kind, creds] = await Promise.all([
        biometricKindAvailable(),
        getLoginCredentials(),
      ]);
      if (kind && creds) setBioKind(kind);
    })();
  }, []);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setForgot(false);
    setForgotSent(false);
  };

  const action = mode === "signin" ? "/api/auth/signin" : "/api/auth/signup";

  // ---------------------------------------------------------------------------
  // Submit — DUE percorsi:
  //  - WEB: form POST NATIVA verso /api/auth/* (vedi commento sul <form>):
  //    qui NON si fa preventDefault, si segna solo lo stato "submitting".
  //  - NATIVO (Capacitor, export statico): le API routes non esistono nel
  //    bundle → auth client-side con supabase-js (sessione persistita in
  //    Capacitor Preferences, vedi src/lib/supabase/client.ts). Il problema
  //    Keychain non si pone: nel WebView nativo non c'è il password manager
  //    del browser.
  // ---------------------------------------------------------------------------
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (!isNative()) {
      setSubmitting(true);
      return; // submit nativa del browser → POST /api/auth/*
    }
    e.preventDefault();
    void (async () => {
      setSubmitting(true);
      setError(null);
      const supabase = createClient();
      try {
        if (mode === "signin") {
          const { error: err } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (err) {
            setError(messageForError(codeForSupabaseError(err.message)));
            setSubmitting(false);
            return;
          }
          // Keychain: nel WebView non c'è il password manager di iOS →
          // salviamo noi la credenziale per il login con Face ID.
          await saveLoginCredentials(email.trim(), password);
          await setLoginMarker();
          router.replace(nextUrl || "/");
        } else {
          const { data, error: err } = await supabase.auth.signUp({
            email: email.trim(),
            password,
          });
          if (err) {
            setError(messageForError(codeForSupabaseError(err.message)));
            setSubmitting(false);
            return;
          }
          // Anti-enumeration di Supabase: email già registrata → user "finto"
          // senza identities. Stesso messaggio della route server.
          if (data.user && (data.user.identities?.length ?? 0) === 0) {
            setError(messageForError("exists"));
            setSubmitting(false);
            return;
          }
          // Salviamo la credenziale anche se serve la conferma email: dopo la
          // conferma il primo accesso potrà già usare Face ID.
          await saveLoginCredentials(email.trim(), password);
          if (!data.session) {
            // Email confirmation ON → invito a controllare la posta.
            router.replace("/login/check-email");
            return;
          }
          await setLoginMarker();
          router.replace("/");
        }
      } catch {
        setError(messageForError("generic"));
        setSubmitting(false);
      }
    })();
  };

  // NATIVO: verifica biometrica → credenziali dal Keychain → login.
  const handleBiometricLogin = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const ok = await verifyBiometric();
      if (!ok) {
        setSubmitting(false);
        return; // annullata/fallita: resta il form manuale
      }
      const creds = await getLoginCredentials();
      if (!creds) {
        setBioKind(null);
        setSubmitting(false);
        return;
      }
      const { error: err } = await createClient().auth.signInWithPassword({
        email: creds.email,
        password: creds.password,
      });
      if (err) {
        // Password cambiata altrove (es. reset dal web): la voce salvata non
        // vale più — la togliamo per non riproporre un Face ID che fallisce.
        await clearLoginCredentials();
        setBioKind(null);
        setEmail(creds.email);
        setError(
          "La password salvata su questo dispositivo non è più valida. Accedi con la password attuale."
        );
        setSubmitting(false);
        return;
      }
      await setLoginMarker();
      router.replace(nextUrl || "/");
    } catch {
      setError(messageForError("generic"));
      setSubmitting(false);
    }
  };

  // Password dimenticata: sempre client-side (web e nativo). Il link della
  // mail atterra su /login/reset (pagina web), che imposta la nuova password.
  const handleForgot = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void (async () => {
      setSubmitting(true);
      setError(null);
      try {
        const redirectTo = isNative()
          ? `${REMOTE_BASE}/login/reset`
          : `${window.location.origin}/login/reset`;
        const { error: err } = await createClient().auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo }
        );
        if (err) {
          const code = codeForSupabaseError(err.message);
          // Anti-enumeration: solo il rate-limit merita un errore visibile,
          // per il resto mostriamo comunque la conferma generica.
          if (code === "ratelimit") {
            setError(messageForError("ratelimit"));
            setSubmitting(false);
            return;
          }
        }
        setForgotSent(true);
      } catch {
        setError(messageForError("generic"));
      } finally {
        setSubmitting(false);
      }
    })();
  };

  return (
    <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
      <CardContent className="p-6 md:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-mark.png"
            alt="BudgetBase"
            className="h-12 w-12 rounded-2xl border border-border/60 shadow-soft object-cover"
          />
          <p className="mt-3 text-[11px] uppercase tracking-wider text-muted-foreground">
            BudgetBase
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {forgot
              ? "Password dimenticata"
              : mode === "signin"
                ? "Accedi al budget personale"
                : "Crea il tuo account"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {forgot
              ? "Ti inviamo via email un link per impostarne una nuova."
              : mode === "signin"
                ? "Inserisci email e password per accedere."
                : "Crea un account per iniziare a tracciare il tuo budget. I tuoi dati restano privati e isolati."}
          </p>
        </div>

        {/* Tab toggle signin/signup */}
        <div
          className={cn(
            "grid grid-cols-2 gap-1 rounded-xl bg-secondary/70 p-1 mb-5",
            forgot && "hidden"
          )}
        >
          <button
            type="button"
            onClick={() => switchMode("signin")}
            className={cn(
              "rounded-lg py-1.5 text-sm font-medium transition-colors",
              mode === "signin"
                ? "bg-card shadow-soft text-foreground"
                : "text-muted-foreground"
            )}
          >
            Accedi
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={cn(
              "rounded-lg py-1.5 text-sm font-medium transition-colors",
              mode === "signup"
                ? "bg-card shadow-soft text-foreground"
                : "text-muted-foreground"
            )}
          >
            Crea account
          </button>
        </div>

        {/*
          AUTH via NATIVE FORM POST verso /api/auth/{signin,signup} (route
          handler server-side). FONDAMENTALE per i password manager, in
          particolare Safari/Apple Keychain: il prompt "Vuoi salvare la
          password?" scatta in modo affidabile SOLO quando il browser vede una
          vera submit di form + navigazione HTTP (303). Il vecchio approccio
          (preventDefault + signIn XHR + window.location) NON veniva
          riconosciuto da Safari. NON reintrodurre onSubmit con preventDefault.

          key={mode} forza il remount del form al cambio tab così l'attributo
          autoComplete (current-password ↔ new-password) viene rivalutato.
          Niente noValidate: la validazione nativa (required, type=email,
          minLength) fa da primo filtro PRIMA della submit.

          ATTENZIONE: gli input email/password NON devono avere `disabled`.
          Un input disabled viene ESCLUSO dal body della POST nativa → le
          credenziali andrebbero perse. Disabilitiamo solo il bottone.
        */}
        {forgot ? (
          forgotSent ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl bg-income-soft px-3 py-3 text-sm text-income-foreground">
                <MailCheck className="h-5 w-5 mt-0.5 shrink-0" />
                <p>
                  Se l&apos;indirizzo è registrato riceverai a breve un&apos;email
                  con il link per reimpostare la password. Controlla anche lo
                  spam.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setForgot(false);
                  setForgotSent(false);
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                Torna al login
              </Button>
            </div>
          ) : (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="forgot-email">Email</Label>
                <Input
                  id="forgot-email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@dominio.com"
                  required
                />
              </div>
              {error ? (
                <div
                  role="alert"
                  className={cn(
                    "flex items-start gap-2 rounded-xl bg-expense-soft px-3 py-2.5",
                    "text-sm text-expense-foreground border border-expense/20"
                  )}
                >
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}
              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={submitting || !email.trim()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Invio in corso…
                  </>
                ) : (
                  "Invia il link di reimpostazione"
                )}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setForgot(false);
                  setError(null);
                }}
                className="mx-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Torna al login
              </button>
            </form>
          )
        ) : null}

        <form
          key={mode}
          method="post"
          action={action}
          onSubmit={handleSubmit}
          className={cn("space-y-4", forgot && "hidden")}
        >
          <input type="hidden" name="next" value={nextUrl} />

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              // SEC/UX: "username" è il token autocomplete canonico per il
              // login (anche se il valore è un'email). I password manager
              // (Apple Keychain, Chrome, 1Password) cercano questo per
              // associare la password al "name" dell'account.
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@dominio.com"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {mode === "signin" ? (
                <button
                  type="button"
                  onClick={() => {
                    setForgot(true);
                    setError(null);
                  }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Password dimenticata?
                </button>
              ) : null}
            </div>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPwd ? "text" : "password"}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "signup" ? "Almeno 8 caratteri" : "••••••••"
                }
                required
                className="pr-10"
                minLength={mode === "signup" ? 8 : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-secondary"
                aria-label={showPwd ? "Nascondi password" : "Mostra password"}
                tabIndex={-1}
              >
                {showPwd ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {mode === "signup" ? (
              <p className="text-[11px] text-muted-foreground">
                Almeno 8 caratteri. Usa una password diversa da quelle che usi
                altrove.
              </p>
            ) : null}
            {/* NATIVO: nel WebView iOS non compare il suggerimento di password
                robusta di Safari → lo forniamo noi. La password generata viene
                salvata nel Keychain al termine della registrazione. */}
            {mode === "signup" && IS_NATIVE_BUILD ? (
              <button
                type="button"
                onClick={() => {
                  setPassword(generatePassword());
                  setShowPwd(true);
                }}
                className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Genera una password sicura
              </button>
            ) : null}
          </div>

          {error ? (
            <div
              role="alert"
              className={cn(
                "flex items-start gap-2 rounded-xl bg-expense-soft px-3 py-2.5",
                "text-sm text-expense-foreground border border-expense/20"
              )}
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
              !email.trim() ||
              !password ||
              (mode === "signup" && password.length < 8)
            }
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {mode === "signin" ? "Accesso in corso…" : "Creazione…"}
              </>
            ) : mode === "signin" ? (
              "Accedi"
            ) : (
              "Crea account"
            )}
          </Button>
        </form>

        {/* NATIVO: login rapido con la credenziale salvata nel Keychain. */}
        {!forgot && mode === "signin" && bioKind ? (
          <div className="mt-4">
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border/60" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-card px-3 text-[11px] uppercase tracking-wider text-muted-foreground">
                  oppure
                </span>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              disabled={submitting}
              onClick={() => void handleBiometricLogin()}
            >
              {bioKind === "face" ? (
                <ScanFace className="h-5 w-5" />
              ) : bioKind === "touch" ? (
                <Fingerprint className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
              {bioKind === "face"
                ? "Accedi con Face ID"
                : bioKind === "touch"
                  ? "Accedi con Touch ID"
                  : "Accedi con la password del dispositivo"}
            </Button>
          </div>
        ) : null}

        <p
          className={cn(
            "mt-6 text-center text-xs text-muted-foreground leading-relaxed",
            forgot && "hidden"
          )}
        >
          {mode === "signin" ? (
            <>
              Non hai ancora un account?{" "}
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="text-primary font-medium hover:underline"
              >
                Crea account
              </button>
            </>
          ) : (
            <>
              Hai già un account?{" "}
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="text-primary font-medium hover:underline"
              >
                Accedi
              </button>
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}
