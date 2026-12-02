// =============================================================================
// test-import-amount.ts — leggere l'importo giusto da una cella importata.
// =============================================================================
// Qui un difetto non dà errore: produce un numero sbagliato che finisce dritto
// nel budget dell'utente. È l'unico percorso-soldi che prima non aveva rete.
//
// Uso: node --experimental-strip-types scripts/test-import-amount.ts
import { parseImportAmount } from "../src/lib/import-amount.ts";

let failures = 0;
const eq = (label: string, got: unknown, want: unknown) => {
  if (got !== want) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};

// --- Il caso che ha motivato la correzione ----------------------------------
// "1.234" solo-punto = MIGLIAIA (europeo), non uno-virgola-234. Prima diventava
// 1.234 (€1,23): un errore di 1000× su ogni riga di un estratto conto europeo.
eq("1.234 (punto migliaia) = 1234", parseImportAmount("1.234"), 1234);
eq("1.500 = 1500", parseImportAmount("1.500"), 1500);
eq("100.000 = 100000", parseImportAmount("100.000"), 100000);
eq("coerente con l'OCR sullo stesso testo", parseImportAmount("1.234"), 1234);

// --- Ma un decimale vero (1 o 2 cifre) resta intatto ------------------------
eq("12.34 (decimale) resta 12.34", parseImportAmount("12.34"), 12.34);
eq("0.99 resta 0.99", parseImportAmount("0.99"), 0.99);
eq("1.5 resta 1.5", parseImportAmount("1.5"), 1.5);

// --- Formati misti: l'ultimo separatore è il decimale -----------------------
eq("europeo 1.234,56", parseImportAmount("1.234,56"), 1234.56);
eq("americano 1,234.56", parseImportAmount("1,234.56"), 1234.56);
eq("europeo grande 1.000.000,00", parseImportAmount("1.000.000,00"), 1000000);
eq("americano grande 1,000,000.00", parseImportAmount("1,000,000.00"), 1000000);

// --- Solo virgola = decimale all'italiana -----------------------------------
eq("12,50 = 12.5", parseImportAmount("12,50"), 12.5);
eq("0,99 = 0.99", parseImportAmount("0,99"), 0.99);

// --- Simboli, spazi, segno --------------------------------------------------
eq("simbolo di valuta ignorato", parseImportAmount("€ 12,50"), 12.5);
eq("dollaro e spazi", parseImportAmount(" $1,234.56 "), 1234.56);
eq("il segno lo decide la colonna, non il testo (valore assoluto)",
   parseImportAmount("-45,00"), 45);

// --- Non-numeri = null (la riga finisce fra gli errori, non a zero) ----------
eq("vuoto = null", parseImportAmount(""), null);
eq("solo spazi = null", parseImportAmount("   "), null);
eq("testo = null", parseImportAmount("abc"), null);
eq("solo simbolo = null", parseImportAmount("€"), null);

// --- Più virgole e nessun punto = virgole delle MIGLIAIA ---------------------
// Un decimale c'è una volta sola: "1,234,567" non può essere 1,234. Prima
// diventava 1.234 (milioni letti come un euro e spiccioli).
eq("americano senza decimali 1,234,567", parseImportAmount("1,234,567"), 1234567);
eq("americano 1,000,000", parseImportAmount("1,000,000"), 1000000);
eq("una virgola sola resta decimale", parseImportAmount("1,234"), 1.234);

console.log(failures ? `\n${failures} asserzioni fallite` : "\nTutto a posto");
process.exit(failures ? 1 : 0);
