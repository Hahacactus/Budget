import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Topbar } from "@/components/layout/topbar";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { StoreProvider } from "@/lib/store";
import { AccountProvider } from "@/lib/account-context";
import { UIStateProvider } from "@/lib/ui-state-context";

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
  // UIStateProvider: tiene in-memory selezioni di filtri/mese/anno/tab tra
  // navigazioni di pagina (dashboard → transactions → torna in dashboard
  // mantiene il mese selezionato). Si resetta solo a chiusura tab/hard refresh.
  return (
    <StoreProvider>
      <AccountProvider>
        <UIStateProvider>
          <div className="min-h-dvh flex bg-background text-foreground">
            <Sidebar />
            <div className="flex-1 flex flex-col min-w-0">
              <main className="flex-1 px-4 md:px-8 pt-6 pb-24 md:pb-10 max-w-7xl w-full mx-auto">
                <Topbar />
                {children}
              </main>
              <BottomNav />
            </div>
            <InstallPrompt />
          </div>
        </UIStateProvider>
      </AccountProvider>
    </StoreProvider>
  );
}
