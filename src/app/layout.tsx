import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono, Fraunces } from "next/font/google";
import "./globals.css";
// Nota: StoreProvider e AccountProvider vengono montati nel layout (main),
// non qui, perché caricano dati da Supabase e richiedono una sessione attiva.
// La pagina /login NON deve montarli, sennò farebbe chiamate al DB prima che
// l'utente sia loggato.
import { ToastProvider } from "@/components/ui/toaster";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/lib/theme-context";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

// Fraunces — serif display "caldo/editoriale" per le headline della landing
// pubblica. Variabile (tutti i pesi) + corsivo per gli accenti. Self-hosted da
// next/font → nessun CDN esterno, compatibile con la CSP `font-src 'self'`.
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "iVault — Budget personale",
  description:
    "Gestione del budget personale con scansione scontrini, categorie personalizzate e analisi mensili.",
  applicationName: "iVault",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "iVault",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1115" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="it"
      className={`${jakarta.variable} ${mono.variable} ${fraunces.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Tema applicato PRIMA della prima paint per evitare il flash light→dark.
            Lo script inline legge la pref da localStorage, sennò usa system. */}
        <script
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body>
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').catch(() => {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
