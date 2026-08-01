import { LocaleProvider } from "@/lib/i18n/locale-context";

// Layout della pagina /login: schermata pulita centrata, nessuna sidebar
// né bottom-nav (siamo fuori dal route group (main) quindi è automatico).
// Il root layout fornisce già <ToastProvider> per i toast d'errore.
//
// LocaleProvider serve ANCHE qui, non solo in (main): senza, `useT()` lancia e
// la schermata di accesso restava per forza in italiano scritto a mano — la
// prima schermata dell'app, uguale per chiunque, anche con la scheda App Store
// in inglese. Il provider e' autonomo (solo localStorage + stato React), quindi
// montarlo qui non tira dentro nessuna dipendenza dello store. Sistema anche
// `document.documentElement.lang`, che restava "it" per tutti.
export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <LocaleProvider>
      <div className="min-h-dvh flex items-center justify-center bg-background text-foreground p-4">
        {children}
      </div>
    </LocaleProvider>
  );
}
