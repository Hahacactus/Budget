#!/bin/sh
# =============================================================================
# test-recurring-series.sh — prova il raggruppamento in SERIE ricorrenti.
# =============================================================================
# recurring-series.ts importa isPending da analytics/pending senza estensione,
# quindi non è eseguibile direttamente da Node: come per test-date-helpers.sh
# compiliamo il modulo VERO (con la sua vera dipendenza) in CommonJS in una dir
# temporanea e testiamo lì. Uso: sh scripts/test-recurring-series.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2020 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/recurring-series.ts
cat > "$OUT/run.cjs" <<'JS'
const { buildRecurringSeries, inferFrequency } = require("./recurring-series.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};

const OGGI = "2026-07-27";
let n = 0;
const tx = (over) => ({
  id: `t${++n}`, date: "2026-01-01", kind: "expense", accountId: "acc1",
  categoryId: "cat1", vendorId: "v1", vendor: "Netflix", amount: 12.99,
  notes: "", checked: false, planned: true, seriesId: "s1",
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", ...over,
});

// --- inferFrequency ---------------------------------------------------------
eq("passo 7gg -> settimanale", inferFrequency(["2026-01-05","2026-01-12","2026-01-19"]), "weekly");
eq("passo ~30gg -> mensile", inferFrequency(["2026-01-10","2026-02-10","2026-03-10"]), "monthly");
eq("mensile irregolare 28/31 -> mensile", inferFrequency(["2026-01-31","2026-02-28","2026-03-31"]), "monthly");
eq("passo ~91gg -> trimestrale", inferFrequency(["2026-01-15","2026-04-15","2026-07-15"]), "quarterly");
eq("passo 365gg -> annuale", inferFrequency(["2026-02-01","2027-02-01"]), "yearly");
eq("una sola occorrenza -> ignota", inferFrequency(["2026-01-01"]), null);
eq("nessuna occorrenza -> null", inferFrequency([]), null);
eq("passo 2gg (cadenza inesistente) -> null", inferFrequency(["2026-01-01","2026-01-03"]), null);
// Il motivo del MINIMO invece della media: un'occorrenza cancellata a mano
// raddoppia un buco. La media direbbe ~45gg (nulla), il minimo dice mensile.
eq("buco in mezzo -> il minimo salva la cadenza", inferFrequency(["2026-01-10","2026-02-10","2026-04-10"]), "monthly");

// --- struttura di base ------------------------------------------------------
{
  const s = buildRecurringSeries([
    tx({ date: "2026-06-10" }), tx({ date: "2026-07-10" }),
    tx({ date: "2026-08-10" }), tx({ date: "2026-09-10" }),
  ], OGGI)[0];
  eq("serie raggruppata per seriesId", s.id, "s1");
  eq("4 occorrenze", s.items.length, 4);
  eq("cadenza dedotta mensile", s.frequency, "monthly");
  eq("prima occorrenza", s.firstDate, "2026-06-10");
  eq("ultima occorrenza", s.lastDate, "2026-09-10");
  eq("prossima = prima futura", s.nextDate, "2026-08-10");
  eq("giugno+luglio gia' avvenute", s.realizedCount, 2);
  eq("agosto+settembre da arrivare", s.pendingCount, 2);
  eq("ha future -> attiva", s.active, true);
  eq("importi uguali", s.mixedAmount, false);
}

// --- serie INTERROTTA -------------------------------------------------------
{
  const s = buildRecurringSeries([
    tx({ date: "2026-04-01" }), tx({ date: "2026-05-01" }), tx({ date: "2026-06-01" }),
  ], OGGI)[0];
  eq("tutte passate -> NON prosegue", s.active, false);
  eq("nessuna prossima", s.nextDate, null);
  eq("zero future", s.pendingCount, 0);
  eq("tre avvenute", s.realizedCount, 3);
}

// --- il giorno stesso conta come avvenuto (coerente con isPending) ----------
{
  const s = buildRecurringSeries([tx({ date: "2026-06-27" }), tx({ date: OGGI })], OGGI)[0];
  eq("occorrenza di OGGI = realizzata", s.pendingCount, 0);
  eq("serie che finisce oggi non prosegue", s.active, false);
}

// --- informazioni dall'occorrenza PIU' RECENTE ------------------------------
{
  const s = buildRecurringSeries([
    tx({ date: "2026-06-10", amount: 9.99, notes: "vecchio prezzo" }),
    tx({ date: "2026-08-10", amount: 12.99, notes: "aumento" }),
  ], OGGI)[0];
  eq("importo = occorrenza piu' recente", s.amount, 12.99);
  eq("note = le piu' recenti", s.notes, "aumento");
  eq("importi diversi -> variabile", s.mixedAmount, true);
}

// --- ordinamento fra piu' serie ---------------------------------------------
{
  const out = buildRecurringSeries([
    tx({ seriesId: "vecchia", date: "2026-01-01" }), tx({ seriesId: "vecchia", date: "2026-02-01" }),
    tx({ seriesId: "lontana", date: "2026-07-01" }), tx({ seriesId: "lontana", date: "2026-12-01" }),
    tx({ seriesId: "vicina",  date: "2026-07-05" }), tx({ seriesId: "vicina",  date: "2026-08-05" }),
  ], OGGI);
  eq("attive per prossima, interrotte in fondo", out.map((s) => s.id), ["vicina","lontana","vecchia"]);
}

// --- i non-ricorrenti restano fuori -----------------------------------------
{
  const out = buildRecurringSeries([
    tx({ seriesId: null, planned: true,  date: "2026-09-01" }),
    tx({ seriesId: null, planned: false, date: "2026-06-01" }),
    tx({ seriesId: "s1", date: "2026-08-01" }), tx({ seriesId: "s1", date: "2026-09-01" }),
  ], OGGI);
  eq("solo le serie vere", out.length, 1);
  eq("il pianificato singolo non entra", out[0].items.length, 2);
}

console.log("");
if (failures === 0) console.log("All green");
else { console.log(`${failures} test falliti`); process.exit(1); }
JS
node "$OUT/run.cjs"
