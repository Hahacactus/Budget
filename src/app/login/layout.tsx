// Layout della pagina /login: schermata pulita centrata, nessuna sidebar
// né bottom-nav (siamo fuori dal route group (main) quindi è automatico).
// Il root layout fornisce già <ToastProvider> per i toast d'errore.
export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-background text-foreground p-4">
      {children}
    </div>
  );
}
