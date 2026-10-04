import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { AuthGate } from "@/components/native/auth-gate";
import { AppLockGate } from "@/components/native/app-lock-gate";
import { SyncBanner } from "@/components/native/sync-banner";
import { KeysLockedGate } from "@/components/native/keys-locked-gate";
import { NotificationScheduler } from "@/components/native/notification-scheduler";
import { WidgetSync } from "@/components/native/widget-sync";
import { SiriInboxHandler } from "@/components/native/siri-inbox-handler";
import { TermsGate } from "@/components/legal/terms-consent";
import { StoreProvider } from "@/lib/store";
import { SharedScopeProvider } from "@/lib/groups/scope-context";
import { AccountProvider } from "@/lib/account-context";
import { UIStateProvider } from "@/lib/ui-state-context";
import { LocaleProvider } from "@/lib/i18n/locale-context";
import { TourProvider } from "@/components/onboarding/tour-provider";
import { NavVisitedProvider } from "@/components/onboarding/nav-visited-provider";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // I Provider che fanno fetch da Supabase vivono QUI (post-auth), non nel
  // root layout. Così la pagina /login non li monta e non fa chiamate al DB
  // prima che l'utente sia loggato. Il middleware garantisce che dentro
  // /(main) ci sia sempre una sessione attiva.
  //
  // AuthGate: nella BUILD NATIVA (Capacitor, export statico) il middleware
  // non esiste → la guardia è client-side. Sta SOPRA lo StoreProvider così,
  // se non autenticati, lo store non viene montato e non parte nessun fetch.
  // Sul web è un passthrough (autorità = middleware).
  //
  // UIStateProvider: tiene in-memory selezioni di filtri/mese/anno/tab tra
  // navigazioni di pagina (dashboard → transactions → torna in dashboard
  // mantiene il mese selezionato). Si resetta solo a chiusura tab/hard refresh.
  return (
    <AuthGate>
      <StoreProvider>
      <SharedScopeProvider>
      <AccountProvider>
        <UIStateProvider>
          <LocaleProvider>
            <TourProvider>
            <NavVisitedProvider>
            <AppLockGate>
            <NotificationScheduler />
            {/* Dentro LocaleProvider: la fotografia del widget si porta dietro
                lingua e valuta, che il runtime i18n conosce solo da qui in giù. */}
            <WidgetSync />
            <SiriInboxHandler />
            {/* Termini da riaccettare (account nati prima, o cambio
                sostanziale): dopo lo sblocco, mai prima della prima schermata. */}
            <TermsGate />
            <div className="min-h-dvh flex nav-r:flex-row-reverse bg-background text-foreground">
              <Sidebar />
              <div className="flex-1 flex flex-col min-w-0">
                {/* Tutti e quattro i margini sommano la safe area: sul nativo
                    il WebView va sotto status bar, tacca e barra del gesto
                    (contentInset "never"), e in ORIZZONTALE la tacca sta di
                    lato. Da `md:` in su la safe area dal lato della barra
                    laterale la assorbe lei — a destra sul Duo (`nav-r:`). Su
                    web gli inset valgono 0. */}
                <main className="flex-1 pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] md:pl-8 md:pr-[calc(2rem+env(safe-area-inset-right))] nav-r:md:pl-[calc(2rem+env(safe-area-inset-left))] nav-r:md:pr-8 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(2.5rem+env(safe-area-inset-bottom))] max-w-7xl w-full mx-auto">
                  <Topbar />
                  {/* Stato sync local-first: visibile solo nella build nativa,
                      quando offline o con modifiche in coda. */}
                  <SyncBanner />
                  {/* Dentro il layout e non sopra lo StoreProvider: legge
                      `keysLocked` dallo store, e l'utente resta comunque
                      dentro l'app invece di trovarsi davanti a un muro. */}
                  <KeysLockedGate>{children}</KeysLockedGate>
                </main>
              </div>
            </div>
            </AppLockGate>
            </NavVisitedProvider>
            </TourProvider>
          </LocaleProvider>
        </UIStateProvider>
      </AccountProvider>
      </SharedScopeProvider>
      </StoreProvider>
    </AuthGate>
  );
}
