"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, LogIn, Loader2, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { takeDeepLinkParams } from "@/components/native/deep-link-handler";
import { useT } from "@/lib/i18n/locale-context";

// =============================================================================
// Atterraggio del link di conferma email.
// =============================================================================
// DUE forme, e la differenza decide se l'app si apre o no:
//
//  a) `?token_hash=…&type=signup` → la conferma la facciamo QUI, con verifyOtp.
//     È l'unica forma che permette al link di puntare al NOSTRO dominio, e
//     quindi l'unica che i universal link possano intercettare per aprire
//     l'app. Va impostata nel template email su Supabase.
//
//  b) nessun parametro → ci ha già pensato Supabase e ci ha rimandati qui.
//     Funziona, ma il link della mail punta a supabase.co: iOS vede un dominio
//     che non è il nostro e apre Safari.
//     ⚠️ E non c'è modo di aggirarlo lato app: **i universal link non scattano
//     sui redirect**, quindi arrivare qui di rimbalzo apre sempre il browser.
// =============================================================================

type Phase = "verifying" | "ok" | "invalid";

export default function ConfirmedPage() {
  const t = useT();
  const [phase, setPhase] = React.useState<Phase>("ok");

  React.useEffect(() => {
    const url = new URL(window.location.href);
    // Nel WebView la query si perde nel cambio pagina: il link di sistema la
    // lascia in consegna, come per la reimpostazione password.
    const carried = url.search ? "" : (takeDeepLinkParams() ?? "");
    const params = carried ? new URL(`https://x/${carried}`).searchParams : url.searchParams;
    const tokenHash = params.get("token_hash");
    if (!tokenHash) return; // forma (b): Supabase ha già confermato

    setPhase("verifying");
    void (async () => {
      const { error } = await createClient().auth.verifyOtp({
        type: "signup",
        token_hash: tokenHash,
      });
      setPhase(error ? "invalid" : "ok");
    })();
  }, []);

  if (phase === "verifying") {
    return (
      <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">{t("confirmed.verifying")}</p>
        </CardContent>
      </Card>
    );
  }

  if (phase === "invalid") {
    return (
      <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
        <CardContent className="space-y-5 p-6 text-center md:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-expense-soft text-expense-foreground shadow-soft">
            <AlertCircle className="h-7 w-7" strokeWidth={2.25} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold tracking-tight">
              {t("confirmed.invalidTitle")}
            </h1>
            <p className="text-sm text-muted-foreground">{t("confirmed.invalidDesc")}</p>
          </div>
          <Link href="/login" className="block">
            <Button className="w-full" size="lg">
              <LogIn className="h-4 w-4" /> {t("confirmed.signIn")}
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
      <CardContent className="space-y-5 p-6 text-center md:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-income-soft text-income-foreground shadow-soft">
          <CheckCircle2 className="h-7 w-7" strokeWidth={2.25} />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight">{t("confirmed.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("confirmed.desc")}</p>
        </div>

        <Link href="/login" className="block">
          <Button className="w-full" size="lg">
            <LogIn className="h-4 w-4" /> {t("confirmed.signIn")}
          </Button>
        </Link>
        <p className="text-xs text-muted-foreground">{t("confirmed.hint")}</p>
      </CardContent>
    </Card>
  );
}
