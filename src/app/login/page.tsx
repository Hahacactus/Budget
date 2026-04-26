"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";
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

function LoginPageInner() {
  const router = useRouter();
  const params = useSearchParams();
  const nextUrl = params.get("next") || "/";

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) return;
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        // Messaggi user-friendly per i casi più comuni
        const msg = error.message.toLowerCase();
        if (msg.includes("invalid login")) {
          setError("Email o password non corretti.");
        } else if (msg.includes("email not confirmed")) {
          setError(
            "Account non ancora confermato via email. Contatta l'amministratore."
          );
        } else {
          setError(error.message);
        }
        setSubmitting(false);
        return;
      }
      // Login OK: redirect (e refresh per ricaricare i Server Components con
      // la sessione fresca). Il middleware redirezionerà comunque /login → /
      // se vede l'utente loggato, ma facciamolo esplicito.
      router.replace(nextUrl);
      router.refresh();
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
            Accedi al budget familiare
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Accesso riservato. Le credenziali vengono create
            dall&apos;amministratore.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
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
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                disabled={submitting}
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
            disabled={submitting || !email.trim() || !password}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Accesso in corso…
              </>
            ) : (
              "Accedi"
            )}
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-muted-foreground leading-relaxed">
          Non hai ancora un account?
          <br />
          Le registrazioni sono disabilitate. Chiedi
          all&apos;amministratore di crearti un accesso.
        </p>
      </CardContent>
    </Card>
  );
}
