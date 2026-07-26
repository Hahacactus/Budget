/** @type {import('next').NextConfig} */

// Content-Security-Policy: bilanciato fra sicurezza e funzionalità.
// - 'unsafe-inline' e 'unsafe-eval' sono necessari per:
//    * theme init script inline in layout.tsx (FOUC prevention)
//    * service worker registration script inline
//    * Tesseract.js (OCR) usa WebAssembly + eval per i worker
// - connect-src include Supabase (DB+Auth+Storage), Tesseract CDN per i
//   language packs e api.pwnedpasswords.com (password compromesse)
// - frame-ancestors 'none' blocca clickjacking (più moderno di X-Frame-Options)
// - object-src 'none' blocca embed di plugin pericolosi
// - base-uri 'self' blocca <base> tag injection
// - form-action 'self' blocca form submission verso domini esterni
const cspDirectives = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  // Supabase REST/Realtime/Storage + Tesseract CDN per language packs OCR +
  // HaveIBeenPwned (controllo password compromesse; riceve solo i primi 5
  // caratteri dell'hash SHA-1, mai la password — vedi lib/pwned-password.ts)
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://tessdata.projectnaptha.com https://unpkg.com https://api.pwnedpasswords.com",
  "media-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  // Upgrade insecure requests in prod (Vercel serve HTTPS sempre)
  "upgrade-insecure-requests",
].join("; ");

// Security headers applicati a TUTTE le rotte. Lasciamo HSTS al provider
// (Vercel lo setta già per default sui domini *.vercel.app e custom).
const securityHeaders = [
  // Clickjacking: deny iframe embedding ovunque. CSP frame-ancestors copre
  // i browser moderni, X-Frame-Options i vecchi.
  { key: "X-Frame-Options", value: "DENY" },
  // Disabilita MIME-sniffing — previene attacchi che fanno passare un .jpg
  // come .js
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Non leakare il path completo come Referer su navigation cross-origin.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Permessi browser: disabilita TUTTO quello che non usiamo. La camera per
  // gli scontrini va via <input type="file" capture>, non getUserMedia,
  // quindi possiamo bloccare anche quella.
  {
    key: "Permissions-Policy",
    value: [
      "camera=()",
      "microphone=()",
      "geolocation=()",
      "interest-cohort=()",
      "payment=()",
      "usb=()",
      "magnetometer=()",
      "accelerometer=()",
      "gyroscope=()",
    ].join(", "),
  },
  { key: "Content-Security-Policy", value: cspDirectives },
  // HSTS extra (Vercel già lo setta ma defense-in-depth)
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

// Build target NATIVO (Capacitor): `npm run build:native` (vedi
// scripts/build-native.mjs) esporta l'app come bundle statico in `out/` da
// impacchettare nella shell iOS/Android. In questa modalità:
//  - output "export" + trailingSlash (ogni rotta → cartella/index.html, che il
//    server locale di Capacitor risolve)
//  - headers()/redirects() NON sono supportati dall'export → esclusi (la CSP e
//    i security headers sono una difesa del sito web; nel WebView nativo non
//    esistono header HTTP per i file locali)
//  - middleware, /api/*, (public) e /auth vengono temporaneamente esclusi
//    dallo script di build (non sono esportabili e nel nativo non servono:
//    auth client-side + API remote su Vercel, vedi src/lib/native.ts)
const isNativeBuild = process.env.BUILD_TARGET === "native";

const nextConfig = {
  reactStrictMode: true,
  ...(isNativeBuild
    ? {
        output: "export",
        trailingSlash: true,
      }
    : {}),
  // Lint IN BUILD riattivato (Fase 7, 2026-07-06): eslint-config-next torna a
  // caricarsi in locale, il codebase è lint-clean (0 errori/0 warning), quindi
  // build locale e Vercel sono di nuovo deterministiche E il lint fa da gate.
  // Niente remotePatterns per next/image: evita CVE-2024-46982 (Image Optimizer
  // DoS via remote URLs) e limita la superficie d'attacco. Tutte le immagini
  // sono locali (icone, scontrini OCR che restano nel client come data URL).
  // In modalità native l'Image Optimizer non esiste (export statico) →
  // unoptimized obbligatorio.
  images: isNativeBuild ? { unoptimized: true } : { remotePatterns: [] },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"],
  },
  webpack: (config) => {
    config.resolve.fallback = { ...config.resolve.fallback, fs: false };
    return config;
  },
  // headers() e redirects() non sono compatibili con output "export" → solo web.
  ...(isNativeBuild
    ? {}
    : {
        headers: async () => [
          {
            source: "/sw.js",
            headers: [
              {
                key: "Cache-Control",
                value: "public, max-age=0, must-revalidate",
              },
              { key: "Service-Worker-Allowed", value: "/" },
            ],
          },
          {
            // Associated Domains (webcredentials): Apple pretende il file
            // servito come application/json — è un file senza estensione in
            // public/, che altrimenti uscirebbe come octet-stream.
            source: "/.well-known/apple-app-site-association",
            headers: [
              { key: "Content-Type", value: "application/json" },
              { key: "Cache-Control", value: "public, max-age=3600" },
            ],
          },
          {
            // Security headers su TUTTE le rotte
            source: "/:path*",
            headers: securityHeaders,
          },
        ],
        // Compat: le vecchie rotte dinamiche sono diventate query-param
        // (necessario per l'export statico della build nativa Capacitor).
        // Questi redirect coprono bookmark/link storici SOLO sul sito web (i
        // redirects non esistono nell'export statico). I pattern uuid ({36}
        // hex+dash) non collidono con le nuove rotte /investments/portfolio e
        // /investments/asset.
        redirects: async () => [
          {
            source: "/investments/:pid([0-9a-fA-F\\-]{36})",
            destination: "/investments/portfolio?id=:pid",
            permanent: false,
          },
          {
            source:
              "/investments/:pid([0-9a-fA-F\\-]{36})/:aid([0-9a-fA-F\\-]{36})",
            destination: "/investments/asset?portfolio=:pid&asset=:aid",
            permanent: false,
          },
          {
            source: "/reports/month/:key(\\d{4}-\\d{2})",
            destination: "/reports/month?key=:key",
            permanent: false,
          },
          // Rebrand sezione: "Famiglia" → "Condivisione" (link d'invito storici
          // /family?join=… inclusi: la query string viene preservata).
          {
            source: "/family",
            destination: "/sharing",
            permanent: false,
          },
        ],
      }),
};

export default nextConfig;
