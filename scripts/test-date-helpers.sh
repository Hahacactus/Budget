#!/bin/sh
# =============================================================================
# test-date-helpers.sh — prova TZ-safety dei date-helper SUI MODULI REALI.
# =============================================================================
# utils.ts ha import senza estensione (non eseguibile direttamente da Node):
# compiliamo utils+periods in CommonJS in una dir temporanea e testiamo lì,
# in TRE fusi (NY = il fuso dove il vecchio codice sbagliava, Roma, Auckland).
# Uso: sh scripts/test-date-helpers.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2020 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/utils.ts src/lib/analytics/periods.ts
cat > "$OUT/run.cjs" <<'JS'
const { monthKey, yearKey, parseIsoDate } = require("./utils.js");
const { getPeriodKey, txInPeriod } = require("./analytics/periods.js");
let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { failures++; console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`); }
  else console.log(`ok   ${label}`);
};
console.log("TZ:", Intl.DateTimeFormat().resolvedOptions().timeZone);
eq("monthKey 1 marzo", monthKey("2026-03-01"), "2026-03");
eq("monthKey capodanno", monthKey("2026-01-01"), "2026-01");
eq("yearKey capodanno", yearKey("2026-01-01"), "2026");
eq("parseIsoDate mese locale", parseIsoDate("2026-03-01").getMonth(), 2);
eq("parseIsoDate giorno locale", parseIsoDate("2026-03-01").getDate(), 1);
eq("getPeriodKey monthly", getPeriodKey("2026-04-01", "monthly"), "2026-04");
eq("getPeriodKey quarterly 1 aprile", getPeriodKey("2026-04-01", "quarterly"), "2026-Q2");
eq("getPeriodKey yearly capodanno", getPeriodKey("2026-01-01", "yearly"), "2026");
eq("txInPeriod quarterly confine", txInPeriod("2026-07-01", "quarterly", "2026-Q3"), true);
eq("txInPeriod yearly capodanno", txInPeriod("2026-01-01", "yearly", "2026"), true);
eq("monthKey(Date)", monthKey(new Date(2026, 5, 15)), "2026-06");
if (failures) { console.error(failures + " FALLITI"); process.exit(1); }
console.log("Tutti i test passati");
JS
for tz in America/New_York Europe/Rome Pacific/Auckland; do
  echo "=== TZ $tz ==="
  NODE_PATH="$PWD/node_modules" TZ="$tz" node "$OUT/run.cjs"
done
