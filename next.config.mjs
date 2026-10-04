import { securityHeaders } from "./security-headers.mjs";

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
//    auth client-side, vedi src/lib/native.ts)
// Build target SITO (`npm run build:site`, Cloudflare): lo stesso export
// statico, con le pagine pubbliche e senza trailingSlash (`/privacy` →
// privacy.html). Header e redirect li fa worker/index.mjs.
const isNativeBuild = process.env.BUILD_TARGET === "native";
const isExport = isNativeBuild || process.env.BUILD_TARGET === "site";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  ...(isExport ? { output: "export", trailingSlash: isNativeBuild } : {}),
  // Lint IN BUILD riattivato (Fase 7, 2026-07-06): eslint-config-next torna a
  // caricarsi in locale, il codebase è lint-clean (0 errori/0 warning), quindi
  // build locale e Vercel sono di nuovo deterministiche E il lint fa da gate.
  // Niente remotePatterns per next/image: evita CVE-2024-46982 (Image Optimizer
  // DoS via remote URLs) e limita la superficie d'attacco. Tutte le immagini
  // sono locali (icone, scontrini OCR che restano nel client come data URL).
  // Nell'export statico l'Image Optimizer non esiste → unoptimized obbligatorio.
  images: isExport ? { unoptimized: true } : { remotePatterns: [] },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"],
  },
  webpack: (config) => {
    config.resolve.fallback = { ...config.resolve.fallback, fs: false };
    return config;
  },
  // headers() e redirects() non sono compatibili con output "export" → solo web.
  ...(isExport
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
