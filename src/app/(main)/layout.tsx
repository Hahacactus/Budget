import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Topbar } from "@/components/layout/topbar";
import { InstallPrompt } from "@/components/pwa/install-prompt";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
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
  );
}
