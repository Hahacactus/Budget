import Link from "next/link";
import { CheckCircle2, LogIn } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

// Pagina di atterraggio del link di conferma email (Supabase `emailRedirectTo`).
// Prima il link portava al sito marketing (`/`), inutile: ora l'utente vede
// "Email confermata" e un pulsante che va dritto al login (che nell'app nativa
// e nella PWA è la home d'ingresso). È nell'allowlist del middleware
// (raggiungibile senza sessione) — vedi src/lib/supabase/middleware.ts.
export default function ConfirmedPage() {
  return (
    <Card className="w-full max-w-sm shadow-soft-lg border-border/60">
      <CardContent className="p-6 md:p-8 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-income-soft text-income-foreground shadow-soft">
          <CheckCircle2 className="h-7 w-7" strokeWidth={2.25} />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight">
            Email confermata
          </h1>
          <p className="text-sm text-muted-foreground">
            Il tuo indirizzo è stato verificato. Ora puoi accedere a BudgetBase.
          </p>
        </div>

        <Link href="/login" className="block">
          <Button className="w-full" size="lg">
            <LogIn className="h-4 w-4" />
            Accedi
          </Button>
        </Link>
        <p className="text-xs text-muted-foreground">
          Se hai aperto questa pagina dal browser, torna nell’app BudgetBase e
          accedi con le tue credenziali.
        </p>
      </CardContent>
    </Card>
  );
}
