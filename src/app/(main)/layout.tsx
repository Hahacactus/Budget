import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { AuthGate } from "@/components/native/auth-gate";
import { AppLockGate } from "@/components/native/app-lock-gate";
import { SyncBanner } from "@/components/native/sync-banner";
import { KeysLockedGate } from "@/components/native/keys-locked-gate";
import { NotificationScheduler } from "@/components/native/notification-scheduler";
import { WidgetSync } from "@/components/native/widget-sync";
import { SiriInboxHandler } from "@/components/native/siri-inbox-handler";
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
            <div className="min-h-dvh flex bg-background text-foreground">
              <Sidebar />
              <div className="flex-1 flex flex-col min-w-0">
                {/* pt include env(safe-area-inset-top): sul nativo il WebView
                    va sotto la status bar (contentInset "never"), senza questo
                    la topbar (e lo switcher conto) finiscono tagliati. Su
                    desktop/web l'inset è 0 → resta il pt-6 di prima. */}
                <main className="flex-1 px-4 md:px-8 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-10 max-w-7xl w-full mx-auto">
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
              <InstallPrompt />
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
