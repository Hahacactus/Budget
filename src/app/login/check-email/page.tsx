"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Mail, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * Pagina post-signup: l'utente ha appena creato l'account e l'email
 * confirmation è attiva su Supabase. Lo informiamo di aprire la mail e
 * cliccare il link.
 *
 * NOTA password manager (motivo per cui esiste questa rotta separata):
 * dopo il submit del form su /login, il browser ha bisogno di vedere una
 * NAVIGAZIONE per riconoscere il flow "submit con successo → salva la
 * password". Se restassimo su /login con solo un cambio di state React,
 * Safari/Apple Keychain in particolare non triggherebbe il prompt
 * "Vuoi salvare la password?". Navigando qui (URL diverso) il prompt
 * scatta in modo affidabile.
 */
export default function CheckEmailPage() {
  return (
    <Suspense fallback={null}>
      <CheckEmailInner />
    </Suspense>
  );
}

function CheckEmailInner() {
  const params = useSearchParams();
  const email = params.get("email") ?? "";

  return (
    <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
      <CardContent className="p-6 md:p-8 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-income-soft text-income-foreground shadow-soft">
          <CheckCircle2 className="h-7 w-7" strokeWidth={2.25} />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight">
            Controlla la tua email
          </h1>
          <p className="text-sm text-muted-foreground">
            Abbiamo inviato un link di conferma a:
          </p>
          {email ? (
            <p className="font-medium text-foreground break-all">{email}</p>
          ) : null}
        </div>

        <div className="rounded-xl border border-border/60 bg-secondary/40 px-3 py-3 text-left text-xs text-muted-foreground space-y-1.5">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <Mail className="h-3.5 w-3.5 text-primary" />
            Cosa fare ora
          </div>
          <ol className="list-decimal pl-4 space-y-0.5">
            <li>Apri la mail dalla tua casella di posta.</li>
            <li>
              Clicca il link per attivare l&apos;account (controlla anche lo
              spam).
            </li>
            <li>Torna qui ed effettua il login.</li>
          </ol>
        </div>

        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Vai al login</Link>
        </Button>

        <p className="text-[11px] text-muted-foreground">
          Non hai ricevuto l&apos;email entro qualche minuto? Verifica di aver
          scritto l&apos;indirizzo correttamente e riprova la registrazione.
        </p>
      </CardContent>
    </Card>
  );
}
