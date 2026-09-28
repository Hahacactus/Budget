import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono, Fraunces } from "next/font/google";
import "./globals.css";
// Nota: StoreProvider e AccountProvider vengono montati nel layout (main),
// non qui, perché caricano dati da Supabase e richiedono una sessione attiva.
// La pagina /login NON deve montarli, sennò farebbe chiamate al DB prima che
// l'utente sia loggato.
import { ToastProvider } from "@/components/ui/toaster";
import { ConfirmHost } from "@/components/ui/confirm";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/lib/theme-context";
import { RecoveryRedirect } from "@/components/auth/recovery-redirect";
import { DeepLinkHandler } from "@/components/native/deep-link-handler";
import { AgeGate } from "@/components/native/age-gate";
import { LocaleProvider } from "@/lib/i18n/locale-context";
import { NotificationTapHandler } from "@/components/native/notification-tap-handler";
import { NavSideSync } from "@/components/native/nav-side-sync";
import { FoldSync } from "@/components/native/fold-sync";
import { KeyboardSync } from "@/components/native/keyboard-sync";
import { NAV_SIDE_INIT_SCRIPT } from "@/lib/nav-side";
import { TEXT_SCALE_SCRIPT } from "@/lib/text-scale";
import { DESKTOP_INIT_SCRIPT } from "@/lib/desktop";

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
  title: "BudgetBase — Budget personale",
  description:
    "Gestione del budget personale con scansione scontrini, categorie personalizzate e analisi mensili.",
  applicationName: "BudgetBase",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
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
        {/* App per computer (Tauri): la piattaforma a Capacitor, PRIMA del
            bundle. Fuori da lì non fa niente. Vedi desktop.ts. */}
        <script dangerouslySetInnerHTML={{ __html: DESKTOP_INIT_SCRIPT }} />
        {/* Tema applicato PRIMA della prima paint per evitare il flash light→dark.
            Lo script inline legge la pref da localStorage, sennò usa system. */}
        <script
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        {/* iPhone Duo: la navigazione dal lato della barra del sistema, già
            al primo disegno (vedi nav-side.ts). */}
        <script
          dangerouslySetInnerHTML={{ __html: NAV_SIDE_INIT_SCRIPT }}
        />
      </head>
      <body>
        {/* La dimensione del testo del telefono, prima del primo disegno. */}
        <script dangerouslySetInnerHTML={{ __html: TEXT_SCALE_SCRIPT }} />
        {/* Rete di sicurezza per i link email di recovery password che
            atterrano sulla pagina sbagliata (vedi recovery-redirect.tsx). */}
        <RecoveryRedirect />
        {/* Nel root layout e non in (main): il link di reimpostazione arriva
            quando l'utente è FUORI dall'app. */}
        <DeepLinkHandler />
        {/* Sopra tutto, login compreso: dove una legge degli Stati Uniti lo
            chiede, un minorenne non deve poter nemmeno creare un account. */}
        <LocaleProvider>
          <AgeGate />
        </LocaleProvider>
        <NotificationTapHandler />
        <NavSideSync />
        <FoldSync />
        <KeyboardSync />
        <ThemeProvider>
          <ToastProvider>
              {children}
              <ConfirmHost />
            </ToastProvider>
        </ThemeProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator && location.hostname === 'localhost') {
                // App nativa (Android è https://localhost): gli asset sono già
                // nel pacchetto, e la cache del sito serviva pagine vecchie o
                // sbagliate anche dopo un aggiornamento. Via quello registrato
                // dalle versioni precedenti; se comandava questa pagina, un
                // ricaricamento e basta.
                navigator.serviceWorker.getRegistrations().then(function (rs) {
                  var had = !!navigator.serviceWorker.controller;
                  return Promise.all(rs.map(function (r) { return r.unregister(); }))
                    .then(function () { return self.caches ? caches.keys() : []; })
                    .then(function (ks) {
                      return Promise.all(ks.filter(function (k) { return /^fv-(static|runtime)-/.test(k); })
                        .map(function (k) { return caches.delete(k); }));
                    })
                    .then(function () { if (had && rs.length) location.reload(); });
                }).catch(function () {});
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
