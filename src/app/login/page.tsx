"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  // useSearchParams richiede di essere wrapped in Suspense in Next 14.
  return (
    <Suspense fallback={null}>
      <LoginPageInner />
    </Suspense>
  );
}

type Mode = "signin" | "signup";

/** Tenta di salvare le credenziali nel password manager del browser tramite
 *  Credential Management API. Funziona su Chrome/Edge/Safari moderni. Su
 *  browser che non la supportano fallisce silenziosamente — non è bloccante:
 *  il password manager nativo del browser comunque vede la submit del form
 *  HTML e l'eventuale navigazione successiva. Questo è "belt and suspenders". */
async function tryStorePasswordCredential(email: string, password: string) {
  try {
    if (typeof window === "undefined") return;
    if (!("credentials" in navigator)) return;
    const PasswordCredentialCtor = (
      window as unknown as {
        PasswordCredential?: new (init: {
          id: string;
          password: string;
          name?: string;
        }) => Credential;
      }
    ).PasswordCredential;
    if (!PasswordCredentialCtor) return;
    const cred = new PasswordCredentialCtor({
      id: email,
      password,
      name: email,
    });
    await navigator.credentials.store(cred);
  } catch {
    // Browser non supporta o utente ha rifiutato — silent fallback.
  }
}

function LoginPageInner() {
  const params = useSearchParams();
  // SEC: validiamo `next` per prevenire open-redirect (un attaccante potrebbe
  // mandare /login?next=https://evil.com e rubare il referer/session token
  // dopo il login). Accettiamo SOLO path interni che iniziano con "/" e non
  // "//..." (protocol-relative URL).
  const rawNext = params.get("next") || "/";
  const nextUrl =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  const [mode, setMode] = React.useState<Mode>("signin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) return;

    // Pre-check minimo password lato client per signup. Supabase di default
    // richiede min 6, ma noi vogliamo essere più severi per ridurre i brute-force
    // su signup pubblico.
    if (mode === "signup" && password.length < 8) {
      setError("La password deve essere lunga almeno 8 caratteri.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes("invalid login")) {
            setError("Email o password non corretti.");
          } else if (msg.includes("email not confirmed")) {
            setError(
              "Email non ancora confermata. Controlla la tua casella di posta per il link di conferma."
            );
          } else {
            setError(error.message);
          }
          setSubmitting(false);
          return;
        }
        // Suggerisci al password manager di salvare le credenziali PRIMA
        // della navigazione, così il browser ha il tempo di mostrare il prompt.
        await tryStorePasswordCredential(trimmedEmail, password);
        // IMPORTANTE: usiamo window.location.assign INVECE di router.replace.
        // router.replace è una navigazione client-side (history.replaceState)
        // che NON viene riconosciuta da Safari/Apple Keychain come
        // "navigazione post-submit". Senza una full-page navigation HTTP,
        // il prompt "Vuoi salvare la password?" non scatta. assign() forza
        // un reload completo che il password manager nativo riconosce.
        window.location.assign(nextUrl);
      } else {
        // signup mode
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            // Se l'email confirmation è ON in Supabase, l'utente riceve un
            // link. Quando clicca, viene redirezionato qui — il redirect
            // gestito dal middleware lo manda alla home.
            emailRedirectTo: `${window.location.origin}${nextUrl}`,
          },
        });
        if (error) {
          const msg = error.message.toLowerCase();
          if (
            msg.includes("already registered") ||
            msg.includes("already exists")
          ) {
            setError(
              "Email già registrata. Usa 'Accedi' invece, o resetta la password."
            );
          } else if (msg.includes("password")) {
            setError(`Password non valida: ${error.message}`);
          } else if (msg.includes("rate limit") || msg.includes("too many")) {
            setError(
              "Troppi tentativi di registrazione. Riprova tra qualche minuto."
            );
          } else {
            setError(error.message);
          }
          setSubmitting(false);
          return;
        }
        // Credential Management API: suggerisci al browser di salvare la
        // password APPENA possibile. Funziona su Chrome/Edge moderni;
        // Safari non implementa PasswordCredential, ma riconosce il salvataggio
        // tramite la sua euristica nativa del form-submit-then-navigate (vedi
        // commento sotto).
        await tryStorePasswordCredential(trimmedEmail, password);
        // Due esiti possibili:
        //  A) email confirmation ON → data.session è null, l'utente DEVE cliccare
        //     il link inviato per email. Navighiamo a /login/check-email.
        //  B) email confirmation OFF → data.session è già valida, redirect subito.
        //
        // IMPORTANTE: window.location.assign INVECE di router.push/replace.
        // Il router di Next fa una navigazione client-side (history API) che
        // Safari/Apple Keychain NON riconosce come "submit andato a buon
        // fine". Senza una vera navigazione HTTP, il prompt "Vuoi salvare la
        // password?" non scatta. assign() forza un reload completo che il
        // password manager nativo riconosce in modo affidabile.
        const targetUrl = !data.session
          ? `/login/check-email?email=${encodeURIComponent(trimmedEmail)}`
          : nextUrl;
        window.location.assign(targetUrl);
      }
    } catch (err) {
      setError(String(err));
      setSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
      <CardContent className="p-6 md:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-soft">
            <ShieldCheck className="h-6 w-6" strokeWidth={2.25} />
          </div>
          <p className="mt-3 text-[11px] uppercase tracking-wider text-muted-foreground">
            FamilyVault
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {mode === "signin"
              ? "Accedi al budget familiare"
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
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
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
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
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
          IMPORTANTE: usiamo `key={mode}` per forzare React a smontare e
          rimontare il <form> quando l'utente cambia tab. Senza questo, alcuni
          password manager (Safari Keychain, 1Password) restano "agganciati"
          alla configurazione del form al primo render e ignorano il cambio
          di autoComplete da current-password → new-password, fallendo a
          riconoscere la registrazione come una nuova password da salvare.

          Il method="post" + action="#" è cosmetico ma aiuta alcuni manager
          che usano euristiche basate sull'attributo method.
        */}
        <form
          key={mode}
          onSubmit={handleSubmit}
          className="space-y-4"
          method="post"
          action="#"
          noValidate
        >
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
              disabled={submitting}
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
                disabled={submitting}
                className="pr-10"
                minLength={mode === "signup" ? 8 : undefined}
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
            {mode === "signup" ? (
              <p className="text-[11px] text-muted-foreground">
                Almeno 8 caratteri. Usa una password diversa da quelle che
                usi altrove.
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
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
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
                onClick={() => {
                  setMode("signin");
                  setError(null);
                }}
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
