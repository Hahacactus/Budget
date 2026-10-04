// Header di sicurezza del sito: li usano next.config.mjs (finché il sito sta
// su Vercel) e worker/index.mjs (Cloudflare). Un header nuovo va solo qui.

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
  // Upgrade insecure requests (il sito è servito solo in HTTPS)
  "upgrade-insecure-requests",
].join("; ");

// Security headers applicati a TUTTE le rotte.
export const securityHeaders = [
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
  // HSTS: solo HTTPS, anche per i sottodomini
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];
