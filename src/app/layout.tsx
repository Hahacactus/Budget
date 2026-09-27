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
import { NotificationTapHandler } from "@/components/native/notification-tap-handler";
import { NavSideSync } from "@/components/native/nav-side-sync";
import { FoldSync } from "@/components/native/fold-sync";
import { KeyboardSync } from "@/components/native/keyboard-sync";
import { NAV_SIDE_INIT_SCRIPT } from "@/lib/nav-side";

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
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "BudgetBase",
    statusBarStyle: "default",
  },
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

// Guard PWA (vedi commento nel <head>): se l'app installata gira in standalone
// ed è finita sulla landing /scarica, la riporta all'ingresso dell'app (/login,
// che a sua volta porta alla dashboard se già loggati). Stringa minimale e
// difensiva: gira inline prima di React, quindi niente import o JSX qui.
const PWA_STANDALONE_GUARD = `
(function () {
  try {
    var standalone =
      (window.matchMedia &&
        window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
    if (standalone && window.location.pathname === '/scarica') {
      window.location.replace('/login');
    }
  } catch (e) {}
})();
`;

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
        {/* iPhone Duo: la navigazione dal lato della barra del sistema, già
            al primo disegno (vedi nav-side.ts). */}
        <script
          dangerouslySetInnerHTML={{ __html: NAV_SIDE_INIT_SCRIPT }}
        />
        {/* PWA installata: se l'app gira in modalità "standalone" (avviata dal
            dock o dalla home) ed è atterrata sulla landing pubblica /scarica,
            la rimandiamo subito all'ingresso dell'app. Succede sulle
            installazioni vecchie che hanno ancora start_url "/" (il middleware
            redirige "/" -> /scarica quando la sessione non è attiva): senza
            questo guard l'app installata mostrerebbe il sito invece dell'app.
            Gira inline in <head> PRIMA della paint -> nessun flash; il gate su
            /scarica evita qualsiasi loop su "/" o sulle pagine dell'app. */}
        <script
          dangerouslySetInnerHTML={{ __html: PWA_STANDALONE_GUARD }}
        />
      </head>
      <body>
        {/* Rete di sicurezza per i link email di recovery password che
            atterrano sulla pagina sbagliata (vedi recovery-redirect.tsx). */}
        <RecoveryRedirect />
        {/* Nel root layout e non in (main): il link di reimpostazione arriva
            quando l'utente è FUORI dall'app. */}
        <DeepLinkHandler />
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
              } else if ('serviceWorker' in navigator && location.protocol === 'https:') {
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
