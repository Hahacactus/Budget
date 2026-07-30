#!/bin/sh
# =============================================================================
# test-axis-tick.sh — etichette degli assi dei grafici, SUL MODULO REALE.
# =============================================================================
# Regressione vera, vista sullo screenshot iPad mandato ad App Store: il vecchio
# formatter `${(v/1000).toFixed(0)}k` arrotondava all'intero di migliaia, quindi
# l'asse 0/500/1000/1500/2000 si leggeva "0k, 1k, 1k, 2k, 2k" (due coppie di
# etichette identiche su tacche diverse) e sotto i mille collassava tutto a
# "0k". In un'app di finanza un 500 etichettato "1k" e' un numero falso.
#
# utils.ts ha import senza estensione (non eseguibile da Node cosi' com'e'):
# compiliamo in CommonJS in una dir temporanea, come test-date-helpers.sh.
# Uso: sh scripts/test-axis-tick.sh
set -e
cd "$(dirname "$0")/.."
# La dir temporanea sta DENTRO il progetto: da /tmp il require di clsx e
# tailwind-merge non risolverebbe (node_modules e' qui).
OUT="$(mktemp -d "$PWD/.axistick-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2020 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" src/lib/utils.ts
cat > "$OUT/run.cjs" <<'JS'
const { formatAxisTick } = require("./utils.js");
let failures = 0;
const ok = (label, cond, extra) => {
  if (cond) console.log(`ok   ${label}`);
  else { failures++; console.error(`FAIL ${label}${extra ? " — " + extra : ""}`); }
};
// Il separatore decimale segue la lingua attiva: normalizzo a punto.
const f = (v) => formatAxisTick(v).replace(",", ".");

ok("sotto mille mostra il numero pieno", f(500) === "500", f(500));
ok("100 non diventa 0k", f(100) === "100", f(100));
ok("zero", f(0) === "0", f(0));
ok("mille tondo", f(1000) === "1k", f(1000));
ok("millecinquecento con un decimale", f(1500) === "1.5k", f(1500));
ok("duemila tondo", f(2000) === "2k", f(2000));
ok("milione", f(1000000) === "1M", f(1000000));
ok("milione e mezzo", f(1500000) === "1.5M", f(1500000));
ok("negativi", f(-1500) === "-1.5k", f(-1500));

// Il cuore della regressione: l'asse esatto dello screenshot.
const asse = [0, 500, 1000, 1500, 2000].map(f);
ok("tacche distinte -> etichette distinte", new Set(asse).size === asse.length, asse.join(", "));

// Asse fitto sotto i mille: prima erano cinque "0k".
const fitto = [0, 100, 200, 300, 400].map(f);
ok("asse sotto i mille tutto distinto", new Set(fitto).size === fitto.length, fitto.join(", "));

if (failures) { console.error(`\n${failures} FALLITI`); process.exit(1); }
console.log("\nAll green ✓");
JS
node "$OUT/run.cjs"
