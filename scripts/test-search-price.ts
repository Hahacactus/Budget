// scripts/test-search-price.ts — fixture per la ricerca movimenti per prezzo.
// Eseguibile con Node 25 (type-stripping nativo): node scripts/test-search-price.ts
import { parsePriceQuery, sameAmount } from "../src/lib/search.ts";

let failures = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  const ok = actual === expected;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) {
    console.log(`     atteso ${JSON.stringify(expected)}, avuto ${JSON.stringify(actual)}`);
    failures++;
  }
}

// --- parsePriceQuery: prezzi puri → numero -----------------------------------
eq(parsePriceQuery("12,50"), 12.5, "prezzo IT con virgola");
eq(parsePriceQuery("12.50"), 12.5, "prezzo con punto");
eq(parsePriceQuery("€12,50"), 12.5, "prezzo con simbolo euro");
eq(parsePriceQuery("1.234,56"), 1234.56, "prezzo IT con migliaia");
eq(parsePriceQuery("25"), 25, "intero puro = prezzo esatto");
eq(parsePriceQuery("250"), 250, "intero grande = prezzo esatto");
eq(parsePriceQuery("  99 "), 99, "spazi attorno");

// --- non-prezzi → null (ricerca testuale normale) ----------------------------
eq(parsePriceQuery("esselunga"), null, "testo → null");
eq(parsePriceQuery("esselunga 12,50"), null, "testo+prezzo → null (testuale)");
eq(parsePriceQuery("12/07/2026"), null, "data con slash → null");
eq(parsePriceQuery(""), null, "vuoto → null");
eq(parsePriceQuery("2026"), null, "anno (2000-2099, no decimali) → null");
eq(parsePriceQuery("2026,00"), 2026, "2026 coi decimali → prezzo");

// --- sameAmount: confronto al centesimo --------------------------------------
eq(sameAmount(12.5, 12.5), true, "12,50 == 12,50");
eq(sameAmount(12.5, 12.55), false, "12,50 != 12,55 (no fuzzy)");
eq(sameAmount(0.1 + 0.2, 0.3), true, "float 0.1+0.2 == 0.3 al centesimo");
eq(sameAmount(250, 25), false, "250 != 25 (era il bug: match per somiglianza)");

console.log("");
if (failures === 0) console.log("All green ✓");
else {
  console.log(`${failures} FAILURES`);
  process.exit(1);
}
