#!/bin/sh
# =============================================================================
# test-bank-csv.sh — riconoscere l'estratto conto di una banca qualunque.
# =============================================================================
# Compilato perche' il modulo importa `./import-amount` senza estensione — e
# quell'import non si toglie: il parser degli importi DEVE essere lo stesso del
# resto dell'app, sennò lo stesso "1.234" verrebbe letto in due modi.
# Uso: sh scripts/test-bank-csv.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-bc-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/bank-csv.ts

cat > "$OUT/run.cjs" <<'JS'
// =============================================================================
// test-bank-csv.ts — riconoscere l'estratto conto di una banca qualunque.
// =============================================================================
// Qui un errore non fa rumore: produce movimenti con la data giusta e l'importo
// sbagliato di 1000×, o con l'entrata contata come spesa. Si scopre mesi dopo,
// guardando un report che non torna, quando ormai i movimenti sono mescolati a
// quelli veri.
//
// I campioni sotto sono tracciati REALI (colonne e ordine come li esportano le
// banche), accorciati a poche righe.
//
// Uso: sh scripts/test-bank-csv.sh
// =============================================================================

const { parseBankCsv, parseBankDate, splitCsvLine } = require("./bank-csv.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  if (a !== b) {
    failures++;
    console.error(`FAIL ${label}: ${a} != ${b}`);
  } else console.log(`ok   ${label}`);
};

// -- 1. Separare i campi rispettando le virgolette ---------------------------
// Una causale contiene quasi sempre il separatore. Senza le virgolette la riga
// si spezza e l'importo scivola in un'altra colonna: numeri plausibili, tutti
// sbagliati.
{
  eq("1 riga semplice", splitCsvLine("a;b;c", ";"), ["a", "b", "c"]);
  eq("1 separatore dentro le virgolette",
     splitCsvLine('12/03/2026;"PAGAMENTO POS; MILANO";-15,00', ";"),
     ["12/03/2026", "PAGAMENTO POS; MILANO", "-15,00"]);
  eq("1 apice raddoppiato = apice letterale",
     splitCsvLine('a;"dice ""ciao""";b', ";"), ["a", 'dice "ciao"', "b"]);
  eq("1 campo vuoto in mezzo", splitCsvLine("a;;c", ";"), ["a", "", "c"]);
}

// -- 2. Le date, che è dove si sbaglia in silenzio ---------------------------
{
  eq("2 europea", parseBankDate("12/03/2026", "dd/mm/yyyy"), "2026-03-12");
  eq("2 americana", parseBankDate("12/03/2026", "mm/dd/yyyy"), "2026-12-03");
  eq("2 iso", parseBankDate("2026-03-12", "yyyy-mm-dd"), "2026-03-12");
  eq("2 punti al posto delle barre", parseBankDate("12.03.2026", "dd/mm/yyyy"), "2026-03-12");
  eq("2 anno a due cifre = questo secolo", parseBankDate("12/03/26", "dd/mm/yyyy"), "2026-03-12");
  eq("2 il 31 febbraio non esiste", parseBankDate("31/02/2026", "dd/mm/yyyy"), null);
  eq("2 mese 13 rifiutato", parseBankDate("01/13/2026", "dd/mm/yyyy"), null);
  eq("2 testo qualunque", parseBankDate("Saldo finale", "dd/mm/yyyy"), null);
  eq("2 vuoto", parseBankDate("", "dd/mm/yyyy"), null);
}

// -- 3. Intesa Sanpaolo: preambolo, `;`, dare/avere separati -----------------
// Il caso italiano tipico: quattro righe di intestazione prima della tabella,
// e l'importo spezzato in due colonne.
{
  const csv = [
    "Estratto conto",
    "Intestatario;MARIO ROSSI",
    "IBAN;IT60X0542811101000000123456",
    "",
    "Data contabile;Data valuta;Descrizione;Dare;Avere",
    '12/03/2026;12/03/2026;"PAGAMENTO POS ESSELUNGA";43,20;',
    '13/03/2026;13/03/2026;"BONIFICO STIPENDIO";;2.100,00',
    '14/03/2026;14/03/2026;"COMMISSIONI; SPESE TENUTA CONTO";1,50;',
    "Saldo finale;;;;4.055,30",
  ].join("\n");
  const r = parseBankCsv(csv);
  eq("3 nessun errore", r.error, null);
  eq("3 separatore riconosciuto", r.layout?.separator, ";");
  eq("3 intestazione alla riga 5", r.layout?.headerLine, 5);
  eq("3 tre movimenti", r.rows.length, 3);
  eq("3 la spesa è un'uscita", [r.rows[0].amount, r.rows[0].income], [43.2, false]);
  eq("3 lo stipendio è un'entrata", [r.rows[1].amount, r.rows[1].income], [2100, true]);
  eq("3 causale col separatore dentro, intera",
     r.rows[2].description, "COMMISSIONI; SPESE TENUTA CONTO");
  eq("3 il saldo finale non è un movimento", r.skipped.length, 1);
  eq("3 e si dice perché", r.skipped[0].reason, "data illeggibile");
  eq("3 banca riconosciuta", r.layout?.preset, "Intesa Sanpaolo");
}

// -- 4. Revolut: `,`, colonna unica con segno, date ISO ----------------------
{
  const csv = [
    "Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance",
    "CARD_PAYMENT,Current,2026-03-12 08:14:22,2026-03-12 09:02:11,Supermercato,-43.20,0.00,EUR,COMPLETED,1200.00",
    "TOPUP,Current,2026-03-13 10:00:00,2026-03-13 10:00:05,Payment from Mario,250.00,0.00,EUR,COMPLETED,1450.00",
  ].join("\n");
  const r = parseBankCsv(csv);
  eq("4 nessun errore", r.error, null);
  eq("4 virgola come separatore", r.layout?.separator, ",");
  eq("4 due movimenti", r.rows.length, 2);
  eq("4 il segno meno fa l'uscita", [r.rows[0].amount, r.rows[0].income], [43.2, false]);
  eq("4 senza segno è un'entrata", [r.rows[1].amount, r.rows[1].income], [250, true]);
  eq("4 data ISO letta bene", r.rows[0].date, "2026-03-12");
  eq("4 banca riconosciuta", r.layout?.preset, "Revolut");
}

// -- 5. L'ambiguità dd/mm contro mm/dd ---------------------------------------
// 01/02 è il 1° febbraio in Europa e il 2 gennaio in America: guardando una
// riga sola non si decide. Si guarda tutta la colonna.
{
  const eu = parseBankCsv([
    "Data;Descrizione;Importo",
    "03/04/2026;Uno;-10,00",
    "25/04/2026;Due;-20,00",   // 25 non può essere un mese
  ].join("\n"));
  eq("5 un giorno sopra 12 prova che è europea", eu.layout?.dateFormat, "dd/mm/yyyy");
  eq("5 e la data si legge di conseguenza (aprile 3, non marzo 4)", eu.rows[0].date, "2026-04-03");

  const us = parseBankCsv([
    "Date,Description,Amount",
    "03/04/2026,One,-10.00",
    "03/25/2026,Two,-20.00",   // 25 in seconda posizione: è il giorno
  ].join("\n"));
  eq("5 un giorno sopra 12 in seconda posizione prova che è americana",
     us.layout?.dateFormat, "mm/dd/yyyy");
  eq("5 e la data si legge di conseguenza (marzo 4, non aprile 3)", us.rows[0].date, "2026-03-04");

  const ambiguo = parseBankCsv([
    "Data;Descrizione;Importo",
    "01/02/2026;Uno;-10,00",
  ].join("\n"));
  eq("5 senza prove si sceglie l'europeo, e lo si dichiara",
     ambiguo.layout?.dateFormat, "dd/mm/yyyy");
}

// -- 6. L'importo europeo, che è l'errore da 1000× ---------------------------
{
  const r = parseBankCsv([
    "Data;Descrizione;Importo",
    "12/03/2026;Mille e due;-1.234,56",
    "13/03/2026;Mille tondi;-1.234",
    "14/03/2026;Dodici e trentaquattro;-12,34",
    "15/03/2026;Notazione contabile;(99,00)",
    "16/03/2026;Segno in coda;45,00-",
  ].join("\n"));
  eq("6 punto migliaia + virgola decimali", r.rows[0].amount, 1234.56);
  eq("6 solo punto con tre cifre = migliaia", r.rows[1].amount, 1234);
  eq("6 virgola decimale", r.rows[2].amount, 12.34);
  eq("6 le parentesi sono un negativo", [r.rows[3].amount, r.rows[3].income], [99, false]);
  eq("6 il meno in coda pure", [r.rows[4].amount, r.rows[4].income], [45, false]);
}

// -- 7. Nessuna riga si perde in silenzio ------------------------------------
// Chi importa un estratto conto lo confronta col PDF della banca. Se
// spariscono tre righe senza dire niente, i conti non tornano e non si capisce
// dove guardare.
{
  const r = parseBankCsv([
    "Data;Descrizione;Importo",
    "12/03/2026;Buona;-10,00",
    "non-una-data;Rotta;-20,00",
    "13/03/2026;Senza importo;",
    "14/03/2026;Giroconto a zero;0,00",
  ].join("\n"));
  eq("7 un solo movimento buono", r.rows.length, 1);
  eq("7 tre righe scartate, non ignorate", r.skipped.length, 3);
  eq("7 con il motivo di ciascuna",
     r.skipped.map((s) => s.reason),
     ["data illeggibile", "importo illeggibile", "importo a zero"]);
  eq("7 e il numero di riga nel file", r.skipped.map((s) => s.line), [3, 4, 5]);
}

// -- 8. File che non si possono leggere: si dice, non si finge ---------------
{
  eq("8 vuoto", parseBankCsv("").error, "file vuoto");
  eq("8 solo spazi", parseBankCsv("\n\n  \n").error, "file vuoto");
  eq("8 nessuna intestazione riconoscibile",
     parseBankCsv("pippo;pluto;paperino\n1;2;3").error, "intestazione non trovata");
  eq("8 c'è la data ma nessun importo",
     parseBankCsv("Data;Descrizione\n12/03/2026;Ciao").error, "intestazione non trovata");
}

// -- 9. Il BOM di Excel non deve rompere la prima colonna --------------------
// Excel salva i CSV con un BOM davanti: si attacca alla prima intestazione,
// che così non combacia più con nessun nome conosciuto e il file sembra
// illeggibile senza motivo apparente.
{
  const r = parseBankCsv("﻿Data;Descrizione;Importo\n12/03/2026;Prova;-10,00");
  eq("9 letto lo stesso", r.error, null);
  eq("9 e la prima colonna è la data", r.rows[0]?.date, "2026-03-12");
}

// -- 10. Fine riga di Windows ------------------------------------------------
{
  const r = parseBankCsv("Data;Descrizione;Importo\r\n12/03/2026;Prova;-10,00\r\n");
  eq("10 CRLF gestito", r.rows.length, 1);
  eq("10 e non resta un \\r attaccato", r.rows[0].description, "Prova");
}

// -- 11. Una colonna in meno del previsto non deve far saltare tutto ---------
{
  const r = parseBankCsv([
    "Data;Descrizione;Importo",
    "12/03/2026;Completa;-10,00",
    "13/03/2026",                       // troncata
  ].join("\n"));
  eq("11 la riga buona passa", r.rows.length, 1);
  eq("11 quella troncata è scartata, non fa cadere il resto", r.skipped.length, 1);
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
