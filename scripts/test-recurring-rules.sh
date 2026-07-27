#!/bin/sh
# =============================================================================
# test-recurring-rules.sh — quando un ricorrente genera il suo movimento.
# =============================================================================
# È la parte che tocca i soldi: se genera due volte l'utente si ritrova una
# spesa doppia, se non genera si ritrova un saldo sbagliato. Compiliamo il
# modulo VERO (importa isPending senza estensione, quindi non è eseguibile
# direttamente da Node) e testiamo lì. Uso: sh scripts/test-recurring-rules.sh
set -e
cd "$(dirname "$0")/.."
# La dir temporanea sta DENTRO il progetto di proposito: il modulo importa
# date-fns, e da /tmp la risoluzione di node_modules non risalirebbe fin qui.
OUT="$(mktemp -d "$PWD/.tmp-test-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2020 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/recurring-rules.ts
cat > "$OUT/run.cjs" <<'JS'
const {
  dueDates, upcomingDates, nextOccurrence, ruleStatus, pendingWork,
  occurrenceAt, MAX_CATCHUP_PER_RUN,
} = require("./recurring-rules.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};

const OGGI = "2026-07-27";
const rule = (over = {}) => ({
  id: "r1", kind: "expense", accountId: "acc1", categoryId: "cat1",
  vendorId: "v1", vendor: "Netflix", amount: 12.99, notes: "",
  frequency: "monthly", startDate: "2026-05-12", endDate: null, active: true,
  createdAt: "2026-05-01T00:00:00Z", updatedAt: "2026-05-01T00:00:00Z", ...over,
});
const S = (...d) => new Set(d);

// --- ancoraggio della cadenza -----------------------------------------------
// Ogni occorrenza si calcola dalla PARTENZA: dal 31 gennaio si torna al 31 a
// marzo. Accumulando "precedente + 1 mese" si resterebbe al 28 per sempre.
eq("31 gen +0", occurrenceAt(rule({ startDate: "2026-01-31" }), 0), "2026-01-31");
eq("31 gen +1 (febbraio corto)", occurrenceAt(rule({ startDate: "2026-01-31" }), 1), "2026-02-28");
eq("31 gen +2 (torna al 31)", occurrenceAt(rule({ startDate: "2026-01-31" }), 2), "2026-03-31");

// --- NON anticipa mai -------------------------------------------------------
// Il cuore della richiesta: niente movimenti prima della loro data.
eq("genera solo fino a oggi", dueDates(rule(), S(), OGGI), ["2026-05-12", "2026-06-12", "2026-07-12"]);
eq("nessuna data futura generata",
   dueDates(rule(), S(), OGGI).filter((d) => d > OGGI), []);
eq("regola che parte domani non genera nulla",
   dueDates(rule({ startDate: "2026-07-28" }), S(), OGGI), []);
eq("occorrenza di OGGI si genera",
   dueDates(rule({ startDate: OGGI }), S(), OGGI), [OGGI]);

// --- idempotenza: rigenerare non duplica ------------------------------------
eq("gia' generate → niente da fare",
   dueDates(rule(), S("2026-05-12", "2026-06-12", "2026-07-12"), OGGI), []);
eq("buco in mezzo → si recupera solo quello",
   dueDates(rule(), S("2026-05-12", "2026-07-12"), OGGI), ["2026-06-12"]);

// --- interruzione e fine ----------------------------------------------------
eq("interrotto non genera", dueDates(rule({ active: false }), S(), OGGI), []);
eq("fine passata: si ferma alla fine",
   dueDates(rule({ endDate: "2026-06-30" }), S(), OGGI), ["2026-05-12", "2026-06-12"]);
eq("fine futura non anticipa comunque",
   dueDates(rule({ endDate: "2027-12-31" }), S(), OGGI), ["2026-05-12", "2026-06-12", "2026-07-12"]);

// --- recupero arretrati con tetto -------------------------------------------
{
  const vecchia = rule({ startDate: "2019-01-07", frequency: "weekly" });
  const got = dueDates(vecchia, S(), OGGI);
  eq("settimanale ferma da anni → tetto per passata", got.length, MAX_CATCHUP_PER_RUN);
  eq("recupero in ordine, dalla piu' vecchia", got[0], "2019-01-07");
  // Alla passata successiva riparte da dove era arrivato, senza ricordarsi nulla.
  const dopo = dueDates(vecchia, new Set(got), OGGI);
  eq("seconda passata continua", dopo[0], "2020-03-02");
  eq("nessuna sovrapposizione fra le due passate",
     got.filter((d) => dopo.includes(d)), []);
}

// --- prossima occorrenza e stato --------------------------------------------
eq("prossima occorrenza", nextOccurrence(rule(), OGGI), "2026-08-12");
eq("prossima di un interrotto", nextOccurrence(rule({ active: false }), OGGI), null);
eq("prossima quando la fine e' passata",
   nextOccurrence(rule({ endDate: "2026-07-01" }), OGGI), null);
eq("stato attivo", ruleStatus(rule(), OGGI), "active");
eq("stato interrotto a mano", ruleStatus(rule({ active: false }), OGGI), "stopped");
eq("stato concluso naturalmente", ruleStatus(rule({ endDate: "2026-07-01" }), OGGI), "finished");
eq("senza fine resta attivo", ruleStatus(rule({ endDate: null }), OGGI), "active");

// --- previsioni: si calcolano, non si scrivono -------------------------------
eq("in arrivo entro fine anno",
   upcomingDates(rule(), "2026-12-31", OGGI),
   ["2026-08-12", "2026-09-12", "2026-10-12", "2026-11-12", "2026-12-12"]);
eq("in arrivo esclude il passato",
   upcomingDates(rule(), "2026-12-31", OGGI).filter((d) => d <= OGGI), []);
eq("in arrivo di un interrotto", upcomingDates(rule({ active: false }), "2026-12-31", OGGI), []);

// --- pendingWork: piu' regole insieme ---------------------------------------
{
  const regole = [
    rule({ id: "netflix" }),
    rule({ id: "palestra", startDate: "2026-06-03", amount: 40, vendor: "Palestra" }),
    rule({ id: "spento", active: false }),
  ];
  const movimenti = [
    { id: "t1", seriesId: "netflix", date: "2026-05-12" },
    { id: "t2", seriesId: null, date: "2026-07-01" }, // non ricorrente, ignorato
  ];
  const work = pendingWork(regole, movimenti, OGGI);
  eq("solo le mancanti, regole spente escluse",
     work.map((w) => `${w.ruleId}@${w.date}`),
     ["netflix@2026-06-12", "netflix@2026-07-12", "palestra@2026-06-03", "palestra@2026-07-03"]);
  eq("porta con se' i dati della regola",
     work.find((w) => w.ruleId === "palestra").amount, 40);
  eq("nessuna data futura", work.filter((w) => w.date > OGGI), []);
}

console.log("");
if (failures === 0) console.log("All green");
else { console.log(`${failures} test falliti`); process.exit(1); }
JS
node "$OUT/run.cjs"
