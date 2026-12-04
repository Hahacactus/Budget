"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, LogOut, Smartphone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n/locale-context";
import { isNative } from "@/lib/native";
import { useSignOut } from "@/components/layout/nav-common";
import { RecoveryCodeSetting } from "@/components/native/recovery-code-setting";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { usePathname } from "next/navigation";
import { routePath } from "@/lib/utils";
import { useSharedScope } from "@/lib/groups/scope-context";
import { PersonSwitcher } from "@/components/sharing/person-switcher";

/** Le pagine con le linguette delle persone (PersonSwitcher). */
const SCOPED_PAGES = new Set(["/", "/transactions", "/reports", "/investments"]);

// =============================================================================
// keys-locked-gate.tsx — "i tuoi dati ci sono, manca la chiave"
// =============================================================================
// Copre uno stato che prima non aveva voce: le righe sono cifrate ma su questo
// dispositivo la chiave non c'è (di norma dopo aver reimpostato la password).
//
// Prima di questa schermata `load()` restituiva gli involucri così com'erano e
// l'app li trattava da dati: importi a NaN, grafici vuoti, saldi senza senso —
// e nessun modo di capire perché. Poi, quando il caricamento ha cominciato a
// fermarsi, l'app appariva semplicemente VUOTA: meno pericoloso, ugualmente
// muto. Un'app vuota dice "non hai niente", che qui è falso e allarmante.
//
// Le due vie d'uscita sono entrambe qui perché è l'unica pagina che l'utente
// riesce a raggiungere in questo stato:
//   1. uscire e rientrare digitando la password — quasi sempre basta;
//   2. il codice di recupero, se ne ha uno (la card si mostra da sé solo
//      quando esiste davvero un codice da usare).
// =============================================================================

export function KeysLockedGate({ children }: { children: React.ReactNode }) {
  const { keysLocked, ready } = useStore();
  const scope = useSharedScope();
  const pathname = usePathname();
  const t = useT();
  // Dopo il mount: `isNative()` guarda oggetti che sul server non esistono, e
  // leggerlo in fase di render darebbe markup diverso fra server e client.
  const [native, setNative] = React.useState(false);
  const { signingOut, signOut } = useSignOut();
  React.useEffect(() => setNative(isNative()), []);

  // Prima che lo store abbia i dati, la sagoma che pulsa: le pagine non
  // guardano `ready`, e da sole mostrerebbero saldi a zero e liste vuote.
  if (!ready) return <PageSkeleton path={pathname} />;
  // I dati di un'altra persona non ancora arrivati: la sagoma, sotto le
  // linguette (che restano, per poter tornare ai propri). Prima la pagina si
  // mostrava vuota, come se quella persona non avesse niente.
  if (
    !keysLocked &&
    scope.enabled &&
    scope.scope !== "mine" &&
    !scope.shared &&
    scope.loadingShared &&
    SCOPED_PAGES.has(routePath(pathname))
  ) {
    return (
      <>
        <PersonSwitcher />
        <PageSkeleton path={pathname} />
      </>
    );
  }
  if (!keysLocked) return <>{children}</>;

  return (
    <div className="mx-auto w-full max-w-md space-y-4 py-10">
      <Card className="border-expense/40">
        <CardContent className="space-y-4 p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-expense-soft text-expense-foreground">
            <Lock className="h-7 w-7" strokeWidth={2} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold tracking-tight">
              {t(native ? "locked.title" : "locked.titleWeb")}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t(native ? "locked.body" : "locked.bodyWeb")}
            </p>
          </div>
          {native ? (
            // Il logout dell'app (supabase-js), come in Impostazioni: nell'app
            // non esiste nessuna route server da chiamare.
            <Button className="w-full" size="lg" onClick={signOut} disabled={signingOut}>
              <LogOut className="h-4 w-4" /> {t("locked.signOut")}
            </Button>
          ) : (
            // Sul web non c'è nessun «riprova»: la chiave non esiste qui e non
            // può esistere. Mandare a fare logout sarebbe un giro a vuoto.
            <Button asChild className="w-full" size="lg">
              <Link href="/scarica">
                <Smartphone className="h-4 w-4" /> {t("locked.getApp")}
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Si mostra da sé solo se un codice di recupero esiste davvero. */}
      <RecoveryCodeSetting />
    </div>
  );
}
