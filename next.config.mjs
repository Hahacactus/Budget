/** @type {import('next').NextConfig} */

// Content-Security-Policy: bilanciato fra sicurezza e funzionalità.
// - 'unsafe-inline' e 'unsafe-eval' sono necessari per:
//    * theme init script inline in layout.tsx (FOUC prevention)
//    * service worker registration script inline
//    * Tesseract.js (OCR) usa WebAssembly + eval per i worker
// - connect-src include Supabase (DB+Auth+Storage) e Tesseract CDN per i
//   language packs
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
  // Supabase REST/Realtime/Storage + Tesseract CDN per language packs OCR
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://tessdata.projectnaptha.com https://unpkg.com",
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
  // ESLint NON deve bloccare la build di produzione. In locale
  // `eslint-config-next` non si carica ("Failed to load config
  // next/core-web-vitals") → il lint viene saltato in locale ma girava su
  // Vercel, rendendo le build NON deterministiche: una regola cosmetica
  // (react/no-unescaped-entities) ha fatto fallire un deploy pur passando in
  // locale. I tipi restano comunque verificati durante la build (`tsc`).
  // Il lint può essere eseguito separatamente con `npm run lint`.
  eslint: {
    ignoreDuringBuilds: true,
  },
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
        ],
      }),
};

export default nextConfig;
