// scripts/test-recurrence.ts — fixture per la generazione delle occorrenze
// dei movimenti ricorrenti. Eseguibile con Node 25 (type-stripping nativo):
//   node scripts/test-recurrence.ts
//
// Perché esiste: le occorrenze sono MATERIALIZZATE (N righe vere create in
// anticipo, non una regola valutata a runtime), quindi un errore qui non si
// autocorregge mai — resta scritto nei dati dell'utente.
import {
  generateOccurrenceDates,
  countOccurrencesUntil,
  MAX_OCCURRENCES,
} from "../src/lib/recurrence.ts";

let failures = 0;
function eq(actual: unknown, expected: unknown, label: string) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) {
    console.log(`     atteso ${JSON.stringify(expected)}, avuto ${JSON.stringify(actual)}`);
    failures++;
  }
}

// --- cadenze base ------------------------------------------------------------
eq(
  generateOccurrenceDates("2026-01-05", "weekly", 4),
  ["2026-01-05", "2026-01-12", "2026-01-19", "2026-01-26"],
  "settimanale: 4 occorrenze a distanza di 7 giorni"
);
eq(
  generateOccurrenceDates("2026-03-10", "monthly", 3),
  ["2026-03-10", "2026-04-10", "2026-05-10"],
  "mensile: stesso giorno del mese"
);
eq(
  generateOccurrenceDates("2026-01-15", "quarterly", 3),
  ["2026-01-15", "2026-04-15", "2026-07-15"],
  "trimestrale: +3 mesi"
);
eq(
  generateOccurrenceDates("2026-02-01", "yearly", 3),
  ["2026-02-01", "2027-02-01", "2028-02-01"],
  "annuale: +1 anno"
);

// --- bordi di mese: il caso che rompe le implementazioni ingenue --------------
// Ogni occorrenza si calcola dalla data di PARTENZA (base + i periodi), non
// dalla precedente: così il 31 gennaio torna al 31 a marzo invece di restare
// incastrato al 28 per sempre (deriva progressiva).
eq(
  generateOccurrenceDates("2026-01-31", "monthly", 4),
  ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"],
  "mensile dal 31 gennaio: niente deriva, marzo torna al 31"
);
eq(
  generateOccurrenceDates("2026-08-31", "quarterly", 3),
  ["2026-08-31", "2026-11-30", "2027-02-28"],
  "trimestrale dal 31: si accorcia solo dove serve"
);
// 2028 è bisestile: il 29 febbraio esiste, il 2027 no.
eq(
  generateOccurrenceDates("2028-02-29", "yearly", 3),
  ["2028-02-29", "2029-02-28", "2030-02-28"],
  "annuale dal 29 febbraio (anno bisestile)"
);

// --- cambi d'anno ------------------------------------------------------------
eq(
  generateOccurrenceDates("2026-12-20", "monthly", 3),
  ["2026-12-20", "2027-01-20", "2027-02-20"],
  "mensile a cavallo di capodanno"
);

// --- guardie su count --------------------------------------------------------
eq(generateOccurrenceDates("2026-05-01", "monthly", 1), ["2026-05-01"], "count=1 → solo la data stessa");
eq(generateOccurrenceDates("2026-05-01", "monthly", 0), ["2026-05-01"], "count=0 → almeno 1 (mai vuoto)");
eq(generateOccurrenceDates("2026-05-01", "monthly", -5), ["2026-05-01"], "count negativo → almeno 1");
eq(
  generateOccurrenceDates("2026-05-01", "weekly", 9999).length,
  MAX_OCCURRENCES,
  `count enorme → tetto a ${MAX_OCCURRENCES} (protezione runaway)`
);

// --- countOccurrencesUntil: "fino al" ----------------------------------------
eq(countOccurrencesUntil("2026-01-01", "monthly", "2026-12-01"), 12, "mensile per un anno esatto = 12");
eq(countOccurrencesUntil("2026-01-01", "monthly", "2026-12-31"), 12, "fine mese non aggiunge un'occorrenza in piu'");
eq(countOccurrencesUntil("2026-01-01", "monthly", "2026-01-01"), 1, "fine = inizio → 1 (l'occorrenza stessa)");
eq(countOccurrencesUntil("2026-06-01", "monthly", "2026-01-01"), 1, "fine PRIMA dell'inizio → 1, mai 0 o negativo");
eq(countOccurrencesUntil("2026-01-01", "weekly", "2026-01-29"), 5, "settimanale: estremo incluso quando cade esatto");
eq(countOccurrencesUntil("2026-01-01", "yearly", "2030-01-01"), 5, "annuale su 5 anni");
eq(
  countOccurrencesUntil("2026-01-01", "weekly", "2099-01-01"),
  MAX_OCCURRENCES,
  "orizzonte assurdo → tetto, non un ciclo infinito"
);

// --- coerenza fra le due funzioni --------------------------------------------
// Il form usa countOccurrencesUntil per il "fino al" e poi passa il numero a
// generateOccurrenceDates: l'ultima data generata non deve MAI superare il
// limite scelto dall'utente.
for (const [start, until] of [
  ["2026-01-31", "2026-12-31"],
  ["2026-03-15", "2027-03-14"],
  ["2026-11-30", "2027-02-27"],
] as const) {
  const n = countOccurrencesUntil(start, "monthly", until);
  const dates = generateOccurrenceDates(start, "monthly", n);
  eq(
    dates[dates.length - 1]! <= until,
    true,
    `coerenza "fino al ${until}" da ${start}: ultima=${dates[dates.length - 1]} entro il limite`
  );
}

console.log("");
if (failures === 0) console.log("All green ✓");
else {
  console.log(`${failures} test falliti ✗`);
  process.exit(1);
}
