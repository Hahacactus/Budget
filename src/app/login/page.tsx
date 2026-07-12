"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { safeNext } from "@/lib/safe-redirect";
import { isNative, setLoginMarker } from "@/lib/native";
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

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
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
            {mode === "signin"
              ? "Accedi al budget personale"
              : "Crea il tuo account"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "signin"
              ? "Inserisci email e password per accedere."
              : "Crea un account per iniziare a tracciare il tuo budget. I tuoi dati restano privati e isolati."}
          </p>
        </div>

        {/* Tab toggle signin/signup */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary/70 p-1 mb-5">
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
        <form
          key={mode}
          method="post"
          action={action}
          onSubmit={handleSubmit}
          className="space-y-4"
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
            <Label htmlFor="password">Password</Label>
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

        <p className="mt-6 text-center text-xs text-muted-foreground leading-relaxed">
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
