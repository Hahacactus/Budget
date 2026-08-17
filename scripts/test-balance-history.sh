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
const { getBalanceHistory, getBalanceForecast } =
  require("./analytics/balance-history.js");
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
     ultimo(p).balance, getAccountBalance(t, s, "a1", OGGI));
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
     getAccountBalance(t, s, null, OGGI));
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
     getAccountBalance(t, s, "a1", OGGI));
}

// -- 10. 🔴 DATA FUTURA: non conta, pianificata o no --------------------------
// Il saldo deve dire i soldi che ci sono ADESSO. Chi data un movimento in avanti
// per non scordarselo — senza spuntare «pianificato» — se lo vedeva gia' tolto
// dal saldo di oggi, e il numero che si guarda per sapere se si puo' spendere
// diceva soldi non ancora usciti. Segnalato il 14 agosto.
{
  const t = [tx("2026-11-20", "income", 400)];
  const s = saldi({ a1: 100 });
  const p = getBalanceHistory(t, s, "a1", 0, OGGI);
  eq("10 l'entrata futura non gonfia il saldo", getAccountBalance(t, s, "a1", OGGI), 100);
  eq("10 la serie si ferma al mese corrente", ultimo(p).monthKey, "2026-08");
  eq("10 e l'invariante regge", ultimo(p).balance, getAccountBalance(t, s, "a1", OGGI));
}

// -- 10b. E vale anche per una USCITA futura ---------------------------------
// Il caso che fa male: una spesa datata domani faceva sembrare di avere meno
// soldi di quanti se ne hanno, e si rinunciava a spendere per niente.
{
  const t = [tx("2026-08-14", "expense", 300, "a1")];   // domani
  const s = saldi({ a1: 1000 });
  eq("10b la spesa di domani non toglie nulla oggi",
     getAccountBalance(t, s, "a1", OGGI), 1000);
  // E il giorno dopo conta, senza che nessuno tocchi niente.
  eq("10b domani conta", getAccountBalance(t, s, "a1", "2026-08-14"), 700);
}

// -- 10c. Il confine e' OGGI COMPRESO ----------------------------------------
// Un movimento datato oggi e' successo: escluderlo farebbe sparire dal saldo la
// spesa appena registrata, che e' il caso piu' frequente di tutti.
{
  const t = [tx(OGGI, "expense", 50, "a1")];
  eq("10c oggi conta", getAccountBalance(t, saldi({ a1: 200 }), "a1", OGGI), 150);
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

// =============================================================================
// PREVISIONE
// =============================================================================
// Il rischio qui non è un errore di calcolo, è una linea autorevole e falsa.

/** n mesi consecutivi che finiscono nel mese PRIMA di `fino`, con un movimento
 *  per mese dell'importo dato. */
const mensili = (n, importi, fino = "2026-08") => {
  const [fy, fm] = fino.split("-").map(Number);
  const out = [];
  for (let i = n; i >= 1; i--) {
    const tot = fy * 12 + (fm - 1) - i;
    const k = `${Math.floor(tot / 12)}-${String((tot % 12) + 1).padStart(2, "0")}`;
    const v = Array.isArray(importi) ? importi[n - i] : importi;
    out.push(tx(`${k}-15`, v >= 0 ? "income" : "expense", Math.abs(v)));
  }
  return out;
};

// -- 14. Sotto i sei mesi non si stima niente --------------------------------
{
  const t = mensili(4, 100);
  const h = getBalanceHistory(t, saldi({ a1: 0 }), "a1", 0, OGGI);
  eq("14 quattro mesi: nessuna stima",
     getBalanceForecast(t, h, "a1", OGGI).points.length, 0);
}

// -- 15. Da sei mesi in su la stima parte ------------------------------------
{
  const t = mensili(6, 100);
  const h = getBalanceHistory(t, saldi({ a1: 0 }), "a1", 0, OGGI);
  const f = getBalanceForecast(t, h, "a1", OGGI);
  eq("15 sei punti stimati", f.points.length, 6);
  eq("15 flusso mensile riconosciuto", f.monthlyNet, 100);
  eq("15 e dichiara su quanti mesi", f.basedOnMonths, 6);
  ok("15 tutti flaggati", f.points.every((p) => p.forecast === true));
}

// -- 16. 🔴 IL SALDO INIZIALE MANCANTE NON GONFIA LA PENDENZA ----------------
// La preoccupazione dell'utente: chi non compila il saldo iniziale parte da 0 e
// arriva a 10.000 in un anno; una retta tirata sui SALDI direbbe 20.000 l'anno
// dopo. Qui si estrapola il FLUSSO, quindi due utenti con gli stessi movimenti
// e saldi iniziali diversi devono ottenere la STESSA pendenza — due rette
// parallele, non due rette divergenti.
{
  const t = mensili(12, 800);
  const senza = getBalanceForecast(
    t, getBalanceHistory(t, saldi({ a1: 0 }), "a1", 0, OGGI), "a1", OGGI);
  const con = getBalanceForecast(
    t, getBalanceHistory(t, saldi({ a1: 40000 }), "a1", 0, OGGI), "a1", OGGI);
  eq("16 stessa pendenza col saldo iniziale o senza",
     senza.monthlyNet, con.monthlyNet);
  eq("16 la distanza fra le due resta il saldo iniziale, sempre",
     con.points.map((p, i) => p.balance - senza.points[i].balance),
     [40000, 40000, 40000, 40000, 40000, 40000]);
  eq("16 e non e' la pendenza dei saldi (0 -> 9600 in un anno)",
     senza.monthlyNet, 800);
}

// -- 17. 🔴 Un movimento straordinario non entra nella stima -----------------
// Un'auto comprata o una tredicesima, spalmate dalla MEDIA su ogni mese
// futuro, sposterebbero la linea di centinaia di euro. La mediana le ignora.
{
  const t = mensili(12, [200, 200, 200, 200, 200, 12000, 200, 200, 200, 200, 200, 200]);
  const h = getBalanceHistory(t, saldi({ a1: 0 }), "a1", 0, OGGI);
  const f = getBalanceForecast(t, h, "a1", OGGI);
  eq("17 la mediana ignora i 12.000 una tantum", f.monthlyNet, 200);
  // La media sarebbe 1183: la differenza a sei mesi e' quasi 6.000 euro.
  ok("17 e la stima resta vicina al vero",
     Math.abs(f.points[5].balance - (h[h.length - 1].balance + 1200)) < 1);
}

// -- 18. Un conto che si sta svuotando lo dice -------------------------------
{
  const t = mensili(8, -300);
  const h = getBalanceHistory(t, saldi({ a1: 3000 }), "a1", 0, OGGI);
  const f = getBalanceForecast(t, h, "a1", OGGI);
  eq("18 flusso negativo", f.monthlyNet, -300);
  ok("18 la stima scende", f.points[5].balance < h[h.length - 1].balance);
}

// -- 19. La stima riparte dall'ultimo punto vero, senza salti né buchi -------
{
  const t = mensili(7, 150);
  const h = getBalanceHistory(t, saldi({ a1: 500 }), "a1", 0, OGGI);
  const f = getBalanceForecast(t, h, "a1", OGGI);
  const ultimoVero = h[h.length - 1];
  eq("19 lo storico finisce col mese in corso", ultimoVero.monthKey, "2026-08");
  eq("19 la stima riprende dal mese dopo, senza buchi né sovrapposizioni",
     f.points.map((p) => p.monthKey),
     ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
  eq("19 e parte dal saldo vero + un mese di flusso",
     f.points[0].balance, ultimoVero.balance + 150);
}

// -- 20. Il mese in corso non conta come mese tipico -------------------------
// E' mezzo vuoto per definizione: contarlo tirerebbe giu' la mediana ogni volta
// che si apre l'app il giorno 3.
{
  const t = [...mensili(6, 1000), tx("2026-08-02", "income", 10)];
  const h = getBalanceHistory(t, saldi({ a1: 0 }), "a1", 0, OGGI);
  const f = getBalanceForecast(t, h, "a1", OGGI);
  eq("20 agosto (in corso) escluso dalla mediana", f.monthlyNet, 1000);
  eq("20 e dai mesi contati", f.basedOnMonths, 6);
}

// -- 21. I mesi senza movimenti non contano come mesi a flusso zero ----------
// Sono quasi sempre mesi non registrati, non mesi in pari: contarli come zero
// farebbe sembrare piatto un conto che piatto non e'.
{
  const t = [...mensili(3, 500, "2026-03"), ...mensili(2, 500)];
  const h = getBalanceHistory(t, saldi({ a1: 0 }), "a1", 0, OGGI);
  eq("21 cinque mesi con movimenti su nove: niente stima",
     getBalanceForecast(t, h, "a1", OGGI).points.length, 0);
}

// -- 22. Il conto sbagliato non entra neanche nella stima --------------------
{
  const t = [...mensili(6, 100), ...mensili(6, 9000).map((x) => ({ ...x, accountId: "a2" }))];
  const h = getBalanceHistory(t, saldi({ a1: 0, a2: 0 }), "a1", 0, OGGI);
  eq("22 solo i movimenti del conto chiesto",
     getBalanceForecast(t, h, "a1", OGGI).monthlyNet, 100);
}

// -- 23. 🔴 IL SALDO E' UN NUMERO SOLO, DECOMPONIBILE IN DUE ------------------
// La dashboard scrive «saldi iniziali X · movimenti fino a oggi Y» e mostra
// come totale il numero grande: se i tre non tornano, la schermata si
// contraddice da sola sotto gli occhi di chi la guarda. Ed e' la stessa
// identita' che rende verificabile un «il saldo e' sbagliato»: la causa sta
// per forza in uno dei due addendi.
{
  const s = saldi({ a1: 1000, a2: 2000, a3: 0 });
  const t = [
    tx("2024-03-01", "income", 10000, "a1"),          // anni passati: CONTANO
    tx("2025-11-20", "expense", 4000, "a2"),
    tx("2026-08-01", "expense", 300, "a3"),
    tx("2026-12-31", "expense", 1000, "a1"),          // futuro: fuori
    tx("2026-09-15", "income", 500, "a2", { planned: true }), // futuro: fuori
  ];
  const totale = getAccountBalance(t, s, null, OGGI);
  const iniziali = 1000 + 2000 + 0;
  const movimenti = 10000 - 4000 - 300;
  eq("23 il totale e' iniziali + movimenti fino a oggi", totale, iniziali + movimenti);
  eq("23 e vale davvero", totale, 8700);
}

// -- 24. 🔴 LA SOMMA DEI CONTI FA IL COMPLESSIVO ------------------------------
// La dashboard elenca il saldo di ogni conto sotto al totale: se le righe non
// sommano al numero grande, uno dei due mente e non si sa quale. Rompere
// l'identita' e' facilissimo — basta che un filtro valga per lo scope "tutti"
// e non per il singolo conto.
{
  const s = saldi({ a1: 1000, a2: 2000, a3: 0 });
  const t = [
    tx("2024-03-01", "income", 10000, "a1"),
    tx("2025-11-20", "expense", 4000, "a2"),
    tx("2026-08-01", "expense", 300, "a3"),
    tx("2026-12-31", "expense", 1000, "a1"),
    tx("2026-08-13", "income", 77, "a3"),
    tx("2026-07-01", "expense", 250, "a1", { investmentTxId: "i1" }),
  ];
  const perConto = ["a1", "a2", "a3"]
    .map((id) => getAccountBalance(t, s, id, OGGI))
    .reduce((x, y) => x + y, 0);
  eq("24 le righe sommano al totale", perConto, getAccountBalance(t, s, null, OGGI));
}

// -- 25. 🔴 GLI ANNI PRECEDENTI CONTANO ---------------------------------------
// Il saldo di oggi non e' «iniziale + flussi dell'anno»: quella era la formula
// della dashboard, e per chi usa la app da piu' di un anno dava un numero che
// non e' mai stato il suo saldo. Un movimento del 2024 sposta il saldo di oggi.
{
  const s = saldi({ a1: 0 });
  const soloVecchi = [tx("2024-05-05", "income", 10000, "a1")];
  eq("25 un movimento di due anni fa conta ancora",
     getAccountBalance(soloVecchi, s, "a1", OGGI), 10000);
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
