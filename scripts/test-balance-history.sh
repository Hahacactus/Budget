#!/bin/sh
# =============================================================================
# test-balance-history.sh — lo storico del saldo di un conto.
# =============================================================================
# Una linea di saldo sbagliata non si riconosce guardandola: sale e scende come
# ci si aspetta, solo alla quota sbagliata. Le tre trappole vere sono qui sotto
# e nessuna delle tre produrrebbe un errore a runtime:
#
#   - la finestra tagliata all'INIZIO invece che alla fine (il saldo di marzo
#     dipende da tutto ciò che è successo prima di marzo);
#   - l'ultimo punto che non torna col saldo scritto sulla card accanto;
#   - la cassa degli investimenti esclusa perché "non è una spesa" — dal conto
#     però quei soldi escono.
#
# Uso: sh scripts/test-balance-history.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-bhist-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/analytics/balance-history.ts src/lib/analytics/summaries.ts

cat > "$OUT/run.cjs" <<'JS'
const { getBalanceHistory } = require("./analytics/balance-history.js");
const { getAccountBalance } = require("./analytics/summaries.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) { failures++; console.error(`FAIL ${label}: ${a} != ${b}`); }
  else console.log(`ok   ${label}`);
};
const ok = (label, cond) => eq(label, !!cond, true);

const OGGI = "2026-08-13";
let seq = 0;
/** tx(data, tipo, importo, conto, extra) */
const tx = (date, kind, amount, accountId = "a1", extra = {}) => ({
  id: `t${++seq}`, date, kind, accountId, categoryId: null, vendorId: null,
  vendor: "", amount, checked: false, ...extra,
});
const saldi = (o) => new Map(Object.entries(o));
const ultimo = (pts) => pts[pts.length - 1];

// -- 1. Conto vuoto: un punto solo, e vale il saldo iniziale -----------------
{
  const p = getBalanceHistory([], saldi({ a1: 500 }), "a1", 12, OGGI);
  eq("1 un punto solo", p.length, 1);
  eq("1 e vale il saldo iniziale", p[0].balance, 500);
  eq("1 sul mese corrente", p[0].monthKey, "2026-08");
}

// -- 2. L'INVARIANTE: l'ultimo punto vale il saldo della card ----------------
// Se questo salta, la pagina Conti mostra due numeri diversi per la stessa
// cosa e l'utente non sa a quale credere.
{
  const t = [
    tx("2026-01-15", "income", 1000),
    tx("2026-02-03", "expense", 250.55),
    tx("2026-07-30", "expense", 99.45),
    tx("2026-08-01", "income", 2000),
  ];
  const s = saldi({ a1: 300 });
  const p = getBalanceHistory(t, s, "a1", 12, OGGI);
  eq("2 ultimo punto = getAccountBalance",
     ultimo(p).balance, getAccountBalance(t, s, "a1"));
  eq("2 e il numero e' quello atteso", ultimo(p).balance, 2950);
}

// -- 3. La finestra si taglia ALLA FINE, mai all'inizio ----------------------
// Il difetto classico: filtrare i movimenti per data e ripartire dal saldo
// iniziale. La linea risulta bassa di tutto quello che c'era prima.
{
  const t = [
    tx("2024-01-10", "income", 10000),   // fuori finestra
    tx("2025-06-10", "income", 5000),    // fuori finestra
    tx("2026-08-02", "expense", 100),    // dentro
  ];
  const s = saldi({ a1: 0 });
  const p = getBalanceHistory(t, s, "a1", 3, OGGI);
  eq("3 esattamente 3 punti", p.length, 3);
  eq("3 il primo punto porta gia' il passato", p[0].balance, 15000);
  eq("3 e l'ultimo resta corretto", ultimo(p).balance, 14900);
}

// -- 4. Il punto di partenza vale il saldo iniziale --------------------------
// Senza, un conto aperto questo mese darebbe un grafico da un punto solo.
{
  const p = getBalanceHistory(
    [tx("2026-08-05", "expense", 40)], saldi({ a1: 200 }), "a1", 12, OGGI
  );
  eq("4 due punti", p.length, 2);
  eq("4 il primo e' il mese prima", p[0].monthKey, "2026-07");
  eq("4 e vale il saldo iniziale", p[0].balance, 200);
  eq("4 il secondo e' sceso", p[1].balance, 160);
}

// -- 5. Nessun buco fra i mesi, anche quando non succede niente --------------
{
  const p = getBalanceHistory(
    [tx("2026-05-10", "income", 100)], saldi({ a1: 0 }), "a1", 0, OGGI
  );
  eq("5 aprile..agosto", p.map((x) => x.monthKey),
     ["2026-04", "2026-05", "2026-06", "2026-07", "2026-08"]);
  eq("5 i mesi vuoti restano piatti", p.map((x) => x.balance),
     [0, 100, 100, 100, 100]);
}

// -- 6. Il cambio d'anno non salta né si ripete ------------------------------
{
  const p = getBalanceHistory(
    [tx("2025-12-20", "income", 50), tx("2026-01-05", "income", 50)],
    saldi({ a1: 0 }), "a1", 0, "2026-02-01"
  );
  eq("6 novembre 2025 -> febbraio 2026", p.map((x) => x.monthKey),
     ["2025-11", "2025-12", "2026-01", "2026-02"]);
  eq("6 saldi progressivi", p.map((x) => x.balance), [0, 50, 100, 100]);
}

// -- 7. Il conto sbagliato non entra -----------------------------------------
{
  const t = [tx("2026-08-01", "income", 100, "a1"),
             tx("2026-08-02", "income", 999, "a2")];
  const s = saldi({ a1: 0, a2: 7000 });
  eq("7 solo il conto chiesto",
     ultimo(getBalanceHistory(t, s, "a1", 12, OGGI)).balance, 100);
  eq("7 il complessivo somma tutto",
     ultimo(getBalanceHistory(t, s, null, 12, OGGI)).balance, 8099);
  eq("7 complessivo = getAccountBalance",
     ultimo(getBalanceHistory(t, s, null, 12, OGGI)).balance,
     getAccountBalance(t, s, null));
}

// -- 8. Pianificati: quelli futuri no, quelli scaduti sì ---------------------
{
  const t = [
    tx("2026-12-01", "expense", 500, "a1", { planned: true }),  // futuro: fuori
    tx("2026-03-01", "expense", 100, "a1", { planned: true }),  // scaduto: dentro
  ];
  const s = saldi({ a1: 1000 });
  const p = getBalanceHistory(t, s, "a1", 12, OGGI);
  eq("8 il pianificato futuro non conta", ultimo(p).balance, 900);
  eq("8 e la serie non arriva a dicembre", ultimo(p).monthKey, "2026-08");
}

// -- 9. La cassa degli investimenti INCIDE sul saldo -------------------------
// È esclusa da spese e budget (non è consumo), ma dal conto esce davvero.
{
  const t = [tx("2026-08-01", "expense", 3000, "a1", { investmentTxId: "i1" })];
  const s = saldi({ a1: 5000 });
  eq("9 comprare un asset abbassa il saldo",
     ultimo(getBalanceHistory(t, s, "a1", 12, OGGI)).balance, 2000);
  eq("9 come dice la card",
     ultimo(getBalanceHistory(t, s, "a1", 12, OGGI)).balance,
     getAccountBalance(t, s, "a1"));
}

// -- 10. Data futura NON pianificata: la serie ci arriva ---------------------
// Conta gia' nel saldo di oggi, quindi deve comparire o l'invariante salta.
{
  const t = [tx("2026-11-20", "income", 400)];
  const s = saldi({ a1: 100 });
  const p = getBalanceHistory(t, s, "a1", 0, OGGI);
  eq("10 la serie arriva a novembre", ultimo(p).monthKey, "2026-11");
  eq("10 e l'invariante regge", ultimo(p).balance, getAccountBalance(t, s, "a1"));
}

// -- 11. Saldo negativo: nessun clamp a zero ---------------------------------
{
  const p = getBalanceHistory(
    [tx("2026-08-01", "expense", 250)], saldi({ a1: 100 }), "a1", 12, OGGI
  );
  eq("11 il rosso si vede", ultimo(p).balance, -150);
}

// -- 12. Ordine crescente e finestra rispettata ------------------------------
{
  const t = [];
  for (let m = 1; m <= 8; m++) {
    t.push(tx(`2026-${String(m).padStart(2, "0")}-15`, "income", 10));
  }
  const p = getBalanceHistory(t, saldi({ a1: 0 }), "a1", 4, OGGI);
  eq("12 gli ultimi 4 mesi", p.map((x) => x.monthKey),
     ["2026-05", "2026-06", "2026-07", "2026-08"]);
  eq("12 in ordine crescente",
     p.map((x) => x.monthKey).join(),
     [...p.map((x) => x.monthKey)].sort().join());
  eq("12 con dentro tutto il pregresso", p[0].balance, 50);
}

// -- 13. L'etichetta e' pronta per la UI -------------------------------------
{
  const p = getBalanceHistory([], saldi({ a1: 0 }), "a1", 12, "2026-08-13");
  ok("13 c'e' un'etichetta leggibile", /2026/.test(p[0].label) && p[0].label.length > 4);
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
