#!/bin/sh
# =============================================================================
# test-budget-tree.sh — budget contro speso (Report, widget, notifiche).
# =============================================================================
# Il budget di un mese può venire da un budget annuale o trimestrale diviso
# per i mesi. Con più conti, nella vista «Complessivo», il budget annuale di
# OGNI conto deve contare: il report deve dire lo stesso numero della pagina
# Budget (`getDerivedBudget`), che li somma.
#
# Uso: sh scripts/test-budget-tree.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-btree-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/analytics/budget.ts

cat > "$OUT/run.cjs" <<'JS'
const { getBudgetVsActualTree, getDerivedBudget } = require("./analytics/budget.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) { failures++; console.error(`FAIL ${label}: ${a} != ${b}`); }
  else console.log(`ok   ${label}`);
};

const cats = [
  { id: "c1", name: "Spesa", kind: "expense", parentId: null, color: "#000" },
  { id: "c2", name: "Auto", kind: "expense", parentId: null, color: "#111" },
];
const b = (categoryId, period, monthKey, amount, accountId) =>
  ({ id: `${categoryId}-${period}-${monthKey}-${accountId}`, categoryId, period, monthKey, amount, accountId });
const tx = (date, amount, accountId, categoryId = "c1") =>
  ({ id: `${date}-${amount}-${accountId}`, date, kind: "expense", amount, accountId, categoryId, vendor: "", notes: "" });

const tree = (txs, budgets, accountId) =>
  getBudgetVsActualTree(txs, cats, budgets, "2026-03", accountId, "monthly", "expense");
const node = (t, id) => t.find((p) => p.categoryId === id);

// --- Complessivo: budget annuali su due conti diversi --------------------------
{
  const budgets = [b("c1", "yearly", "2026", 1200, "a1"), b("c1", "yearly", "2026", 600, "a2")];
  const t = tree([tx("2026-03-05", 90, "a1"), tx("2026-03-06", 30, "a2")], budgets, null);
  eq("complessivo: somma degli annuali di tutti i conti / 12", node(t, "c1").effectiveBudget, 150);
  eq("complessivo: lo speso è di tutti i conti", node(t, "c1").totalActual, 120);
  eq("complessivo: stesso numero della pagina Budget",
     node(t, "c1").effectiveBudget,
     getDerivedBudget(budgets, "2026-03", "monthly", "c1", null).amount);
  eq("complessivo: si dice da dove viene", node(t, "c1").derived, true);
}

// --- Un conto: il suo annuale più quello complessivo (accountId null) -----------
{
  const budgets = [
    b("c1", "yearly", "2026", 1200, "a1"),
    b("c1", "yearly", "2026", 240, null),
    b("c1", "yearly", "2026", 6000, "a2"), // di un altro conto: fuori
  ];
  const t = tree([], budgets, "a1");
  eq("conto a1: il suo annuale + il complessivo", node(t, "c1").effectiveBudget, 120);
  eq("conto a1: come la pagina Budget",
     node(t, "c1").effectiveBudget,
     getDerivedBudget(budgets, "2026-03", "monthly", "c1", "a1").amount);
}

// --- Il trimestrale ha la precedenza sull'annuale (comportamento invariato) -----
{
  const budgets = [
    b("c1", "quarterly", "2026-Q1", 300, "a1"),
    b("c1", "quarterly", "2026-Q1", 150, "a2"),
    b("c1", "yearly", "2026", 12000, "a1"),
  ];
  const t = tree([], budgets, null);
  eq("trimestrali sommati e divisi per 3", node(t, "c1").effectiveBudget, 150);
}

// --- Un budget del mese scritto a mano vince sui derivati (invariato) -----------
{
  const budgets = [b("c1", "monthly", "2026-03", 50, "a1"), b("c1", "yearly", "2026", 1200, "a2")];
  const t = tree([], budgets, null);
  eq("diretto del mese vince", node(t, "c1").effectiveBudget, 50);
  eq("diretto: non derivato", node(t, "c1").derived, false);
}

// --- Categorie senza budget non compaiono (invariato) ---------------------------
{
  const t = tree([tx("2026-03-05", 90, "a1", "c2")], [b("c1", "yearly", "2026", 1200, "a1")], null);
  eq("categoria senza budget assente", node(t, "c2"), undefined);
}

if (failures) { console.error(failures + " FALLITI"); process.exit(1); }
console.log("Tutti i test passati");
JS
node "$OUT/run.cjs"
