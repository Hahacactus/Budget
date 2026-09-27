"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, LogIn, Loader2, AlertCircle, MailOpen } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { isNative } from "@/lib/native";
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
//  b) `code` / `access_token` → ci ha già pensato Supabase e ci ha rimandati
//     qui. Funziona, ma il link della mail punta a supabase.co: iOS vede un
//     dominio che non è il nostro e apre Safari.
//     ⚠️ E non c'è modo di aggirarlo lato app: **i universal link non scattano
//     sui redirect**, quindi arrivare qui di rimbalzo apre sempre il browser.
//
//  c) niente del tutto → non è stato confermato niente, e la pagina lo dice.
// =============================================================================

type Phase = "verifying" | "ok" | "invalid" | "idle";

/** Due sorgenti, nell'ordine — identico a `/login/reset`: l'URL della pagina
 *  e, solo se lì non c'è niente, quello che il link di sistema ha lasciato in
 *  consegna. La seconda non è ridondanza: nel WebView la query si perde nel
 *  cambio pagina, e qui costerebbe il token di un link che vale una volta. */
function readLinkUrl(): URL {
  const url = new URL(window.location.href);
  const carried = url.search || url.hash ? "" : (takeDeepLinkParams() ?? "");
  return carried ? new URL(`https://x/${carried}`) : url;
}

export default function ConfirmedPage() {
  const t = useT();
  // ⚠️ Si parte da "idle", NON da "ok". Prima questa pagina annunciava «Email
  // confermata» a chiunque la aprisse, anche senza aver verificato niente:
  // chi ci arrivava per caso credeva di aver finito, andava al login e
  // trovava «Email non ancora confermata». Sembrava un difetto dell'app,
  // mentre il link della mail non era mai stato aperto davvero.
  const [phase, setPhase] = React.useState<Phase>("idle");

  React.useEffect(() => {
    const link = readLinkUrl();
    const tokenHash = link.searchParams.get("token_hash");
    if (!tokenHash) {
      // forma (b): Supabase ha già confermato e ci ha rimandati qui. La prova
      // sta nel `code` (PKCE) o nel token nel frammento (flusso implicito).
      const hash = new URLSearchParams(link.hash.replace(/^#/, ""));
      if (link.searchParams.get("code") || hash.get("access_token"))
        setPhase("ok");
      return;
    }

    setPhase("verifying");
    void (async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({
        type: "signup",
        token_hash: tokenHash,
      });
      // Sul sito non si entra: la sessione aperta dalla conferma non serve, e
      // il suo cookie resterebbe per mesi (Cookie Policy §3).
      if (!error && !isNative()) await supabase.auth.signOut({ scope: "local" });
      setPhase(error ? "invalid" : "ok");
    })();
  }, []);

  if (phase === "idle") {
    return (
      <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
        <CardContent className="space-y-5 p-6 text-center md:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-foreground shadow-soft">
            <MailOpen className="h-7 w-7" strokeWidth={2.25} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold tracking-tight">
              {t("confirmed.idleTitle")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("confirmed.idleDesc")}
            </p>
          </div>
          <Link href="/login" className="block">
            <Button className="w-full" size="lg" variant="outline">
              <LogIn className="h-4 w-4" /> {t("confirmed.signIn")}
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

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
