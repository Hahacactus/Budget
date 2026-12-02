#!/bin/sh
# =============================================================================
# test-category-breakdown.sh — spese per categoria (Home, Report).
# =============================================================================
# Fissa cosa contano le due torte: solo i movimenti reali del periodo e del
# conto, senza la cassa degli investimenti, con le quote sul totale.
#
# Uso: sh scripts/test-category-breakdown.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-catbd-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/analytics/categories.ts

cat > "$OUT/run.cjs" <<'JS'
const { getCategoryBreakdown, getCategoryBreakdownByPeriod } =
  require("./analytics/categories.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) { failures++; console.error(`FAIL ${label}: ${a} != ${b}`); }
  else console.log(`ok   ${label}`);
};

const cats = [
  { id: "c1", name: "Spesa", kind: "expense", parentId: null, color: "#111" },
  { id: "c2", name: "Auto", kind: "expense", parentId: null },
  { id: "s1", name: "Stipendio", kind: "income", parentId: null, color: "#222" },
];
let n = 0;
const tx = (date, kind, amount, categoryId, accountId = "a1", extra = {}) =>
  ({ id: `t${n++}`, date, kind, amount, categoryId, accountId, vendor: "", notes: "", ...extra });

const txs = [
  tx("2026-03-02", "expense", 60, "c1"),
  tx("2026-03-03", "expense", 30, "c2"),
  tx("2026-03-04", "expense", 10, null),
  tx("2026-03-05", "expense", 20, "c1", "a2"),
  tx("2026-04-01", "expense", 500, "c1"),                         // altro mese
  tx("2026-03-06", "expense", 999, "c1", "a1", { investmentTxId: "i1" }), // cassa investimenti
  tx("2099-03-07", "expense", 777, "c1", "a1", { planned: true }),  // previsto futuro
  tx("2026-03-08", "income", 1000, "s1"),
];

const short = (r) => r.map((x) => [x.categoryId, x.name, x.color, x.amount, +x.share.toFixed(4)]);

eq("mese, tutti i conti", short(getCategoryBreakdown(txs, cats, "2026-03")), [
  ["c1", "Spesa", "#111", 80, 0.6667],
  ["c2", "Auto", "#94a3b8", 30, 0.25],
  [null, "Senza categoria", "#94a3b8", 10, 0.0833],
]);
eq("mese, un conto", short(getCategoryBreakdown(txs, cats, "2026-03", "expense", "a1")), [
  ["c1", "Spesa", "#111", 60, 0.6],
  ["c2", "Auto", "#94a3b8", 30, 0.3],
  [null, "Senza categoria", "#94a3b8", 10, 0.1],
]);
eq("senza mese = tutto il reale", short(getCategoryBreakdown(txs, cats)), [
  ["c1", "Spesa", "#111", 580, 0.9355],
  ["c2", "Auto", "#94a3b8", 30, 0.0484],
  [null, "Senza categoria", "#94a3b8", 10, 0.0161],
]);
eq("entrate", short(getCategoryBreakdown(txs, cats, "2026-03", "income")), [
  ["s1", "Stipendio", "#222", 1000, 1],
]);
eq("niente = lista vuota", getCategoryBreakdown(txs, cats, "2025-01"), []);

eq("per periodo: mese", short(getCategoryBreakdownByPeriod(txs, cats, "monthly", "2026-03")),
   short(getCategoryBreakdown(txs, cats, "2026-03")));
eq("per periodo: trimestre", short(getCategoryBreakdownByPeriod(txs, cats, "quarterly", "2026-Q1")),
   short(getCategoryBreakdown(txs, cats, "2026-03")));
eq("per periodo: anno, un conto", short(getCategoryBreakdownByPeriod(txs, cats, "yearly", "2026", "expense", "a1")), [
  ["c1", "Spesa", "#111", 560, 0.9333],
  ["c2", "Auto", "#94a3b8", 30, 0.05],
  [null, "Senza categoria", "#94a3b8", 10, 0.0167],
]);

if (failures) { console.error(failures + " FALLITI"); process.exit(1); }
console.log("Tutti i test passati");
JS
node "$OUT/run.cjs"
