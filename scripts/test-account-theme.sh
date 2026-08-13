#!/bin/sh
# =============================================================================
# test-account-theme.sh — il colore del conto non deve rendere illeggibile nulla.
# =============================================================================
# Il colore lo sceglie l'utente, fra dieci della tavolozza o uno qualunque col
# selettore. Da quello nascono le variabili del tema, e un difetto qui non si
# vede in nessun test: l'app funziona, si legge solo peggio — e chi la usa lo
# descrive come «le scritte diventano trasparenti», che è esattamente com'è
# stato segnalato.
#
# Qui si misura il rapporto di contrasto WCAG per OGNI colore della tavolozza,
# in tema chiaro E scuro. Soglia 4.5:1, quella del testo normale.
#
# Uso: sh scripts/test-account-theme.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-atheme-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/color-utils.ts

cat > "$OUT/run.cjs" <<'JS'
const { deriveAccountTheme } = require("./color-utils.js");

let failures = 0;
const ok = (label, cond, extra = "") => {
  if (cond) console.log(`ok   ${label}${extra}`);
  else { failures++; console.error(`FAIL ${label}${extra}`); }
};

// --- Contrasto WCAG da una stringa "h s% l%" --------------------------------
function hslToRgb(str) {
  const [h, s, l] = str.replace(/%/g, "").split(/\s+/).map(Number);
  const S = s / 100, L = l / 100;
  const c = (1 - Math.abs(2 * L - 1)) * S;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = L - c / 2;
  const g = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
          : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return g.map((v) => v + m);
}
function luminanza(str) {
  const [r, g, b] = hslToRgb(str).map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrasto(a, b) {
  const la = luminanza(a), lb = luminanza(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// La tavolozza vera della pagina Conti, piu' i casi estremi.
const COLORI = {
  blu: "#3b82f6", verde: "#10b981", ambra: "#f59e0b", rosa: "#ec4899",
  viola: "#8b5cf6", rosso: "#ef4444", ciano: "#06b6d4", lime: "#84cc16",
  arancio: "#f97316", indaco: "#6366f1",
  "giallo acceso": "#ffe600", "blu notte": "#0b1a4a", nero: "#000000",
  bianco: "#ffffff", grigio: "#808080",
};
// Sfondi della pagina, da globals.css.
const FONDO_CHIARO = "0 0% 100%";
const FONDO_SCURO = "222 25% 9%";
const SOGLIA = 4.5;

// -- 1. 🔴 Il testo sulla scheda-suggerimento si legge, in entrambi i temi ---
// È il difetto segnalato: sfondo `accent`, testo `accent-foreground`.
for (const [nome, hex] of Object.entries(COLORI)) {
  for (const scuro of [false, true]) {
    const th = deriveAccountTheme(hex, scuro);
    const r = contrasto(th.accent, th.accentForeground);
    ok(`1 ${nome} (${scuro ? "scuro" : "chiaro"}) accent`, r >= SOGLIA,
       ` — ${r.toFixed(2)}:1`);
  }
}

// -- 2. `text-primary` su una card si legge ----------------------------------
// Le frecce del tutorial e i collegamenti usano il colore primario come TESTO.
for (const [nome, hex] of Object.entries(COLORI)) {
  for (const scuro of [false, true]) {
    const th = deriveAccountTheme(hex, scuro);
    const fondo = scuro ? FONDO_SCURO : FONDO_CHIARO;
    const r = contrasto(th.primary, fondo);
    ok(`2 ${nome} (${scuro ? "scuro" : "chiaro"}) primary su fondo`,
       r >= 3.0, ` — ${r.toFixed(2)}:1`);
  }
}

// -- 3. Il testo DENTRO un bottone primario si legge -------------------------
for (const [nome, hex] of Object.entries(COLORI)) {
  for (const scuro of [false, true]) {
    const th = deriveAccountTheme(hex, scuro);
    const r = contrasto(th.primary, th.primaryForeground);
    ok(`3 ${nome} (${scuro ? "scuro" : "chiaro"}) bottone`, r >= SOGLIA,
       ` — ${r.toFixed(2)}:1`);
  }
}

// -- 4. La tinta del conto si riconosce ancora -------------------------------
// Se per garantire il contrasto appiattissimo tutto sullo stesso colore, il
// theming per conto non servirebbe piu' a niente.
{
  const tinta = (s) => Number(s.split(" ")[0]);
  const blu = deriveAccountTheme(COLORI.blu, false);
  const verde = deriveAccountTheme(COLORI.verde, false);
  ok("4 conti diversi restano di tinta diversa",
     Math.abs(tinta(blu.primary) - tinta(verde.primary)) > 30);
  ok("4 e la tinta e' quella del conto, non un'altra",
     Math.abs(tinta(blu.primary) - 217) < 6, ` — h=${tinta(blu.primary)}`);
}

// -- 5. Chiaro e scuro devono DAVVERO essere diversi -------------------------
// Il difetto era proprio questo: una sola versione, buona solo per il chiaro.
{
  const c = deriveAccountTheme(COLORI.ciano, false);
  const s = deriveAccountTheme(COLORI.ciano, true);
  ok("5 accent diverso fra i due temi", c.accent !== s.accent);
  ok("5 accent chiaro e' chiaro", Number(c.accent.split(" ")[2].replace("%","")) > 80);
  ok("5 accent scuro e' scuro", Number(s.accent.split(" ")[2].replace("%","")) < 35);
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
