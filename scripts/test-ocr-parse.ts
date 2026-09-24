// scripts/test-ocr-parse.ts — fixture pura per parser scontrini + suggerimenti.
// Eseguibile con Node 25 (type-stripping nativo): node scripts/test-ocr-parse.ts
import {
  extractTotal,
  extractDate,
  extractPiva,
  extractVendor,
  isValidPartitaIva,
} from "../src/lib/ocr/parse.ts";
import {
  suggestFromReceipt,
  receiptFingerprints,
  vendorNameKey,
  groundedAiName,
} from "../src/lib/ocr/suggest.ts";
import { extractTotalFromWords } from "../src/lib/ocr/parse.ts";
import {
  reconstructText,
  mergeSplitCurrency,
  type OcrWord,
} from "../src/lib/ocr/layout.ts";
import type {
  Account,
  Category,
  ScanMemory,
  Transaction,
  Vendor,
} from "../src/lib/types.ts";

let failures = 0;
function eq(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) {
    failures++;
    console.error(`FAIL ${label}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

// Data "oggi" fissa per i test di data (determinismo).
const NOW = new Date(2026, 6, 11); // 11 luglio 2026 (locale)

// --- TOTALE -----------------------------------------------------------------

// IL BUG ORIGINALE: senza riga TOTALE leggibile, l'aliquota "AL 10,00 %"
// vinceva il fallback max (10,00 €). Ora: % escluse + aritmetica di cassa.
eq(
  "totale: aliquota 10% NON è l'importo (cassa: 10,00−1,50)",
  extractTotal(
    "SUPERMERCATO DA MARIO\nPANE 2,50\nLATTE 1,80\nMELE 4,20\nAL 10,00 %\nIMPONIBILE 7,73\nIMPOSTA 0,77\nCONTANTI 10,00\nRESTO 1,50"
  ),
  8.5
);
eq(
  "totale: keyword TOTALE vince, aliquota ignorata",
  extractTotal("PANE 2,50\nTOTALE 8,50\nAL 10,00 %\nIMPONIBILE 7,73"),
  8.5
);
eq(
  "totale: IVA 22,00% non diventa 22€",
  extractTotal("CAFFETTERIA ROSSI\nCAFFE 1,20\nIVA 22,00%\nTOTALE 1,20"),
  1.2
);
eq(
  "totale: keyword forte confermata dalla cassa",
  extractTotal("TOTALE COMPLESSIVO 45,30\nCONTANTI 50,00\nRESTO 4,70"),
  45.3
);
eq(
  "totale: solo cassa (contante − resto)",
  extractTotal("BAR SPORT\nCAFFE 1,20\nCORNETTO 1,30\nCONTANTI 5,00\nRESTO 2,50"),
  2.5
);
eq(
  "totale: pagamento carta senza keyword",
  extractTotal("PIZZA MARGHERITA 7,50\nBIBITA 3,00\nPAGAMENTO ELETTRONICO 10,50"),
  10.5
);
eq(
  "totale: SUBTOTALE non vince su TOTALE",
  extractTotal("SUBTOTALE 30,00\nSCONTO 2,50\nTOTALE EURO 27,50"),
  27.5
);
eq(
  "totale: riga prodotto 'CARTA IGIENICA' non scavalca TOTALE",
  extractTotal("MINIMARKET\nCARTA IGIENICA 3,49\nACQUA 0,50\nTOTALE 25,00"),
  25
);
eq(
  "totale: importo sulla riga dopo la keyword",
  extractTotal("TOTALE\n  12,34\nCONTANTI 12,34"),
  12.34
);
eq(
  "totale: IMPORTO PAGATO (keyword massima)",
  extractTotal("IMPORTO PAGATO 15,80\nCARTA DI CREDITO 15,80"),
  15.8
);

// --- DATA --------------------------------------------------------------------

eq(
  "data: confusione OCR 29/O6/25 + orario",
  extractDate("SCONTRINO\n29/O6/25 18:42\nGRAZIE", NOW),
  "2025-06-29"
);
eq(
  "data: la scadenza promo futura è ignorata",
  extractDate("11/07/2026 10:15\nPunti validi fino al 31/12/2026", NOW),
  "2026-07-11"
);
eq(
  "data: con orario batte una data vecchia senza orario",
  extractDate("Cliente dal 01/01/2020\n11/07/2026 10:15", NOW),
  "2026-07-11"
);
eq(
  "data: mese testuale",
  extractDate("Roma, 11 LUG 2026", NOW),
  "2026-07-11"
);
eq(
  "data: dal numero documento fiscale (Esselunga)",
  extractDate("DOCUMENTO N. 1036 290625\nGRAZIE E ARRIVEDERCI", NOW),
  "2025-06-29"
);
// Se la data non c'è, deve restare NULL fino in fondo: la pagina di scansione
// lascia il campo vuoto invece di mettere oggi. Mettere la data odierna
// sembrava un dato letto dallo scontrino e finiva salvata sbagliata.
eq(
  "data: scontrino senza data → null, nessun ripiego su oggi",
  extractDate("SUPERMERCATO XYZ\nPANE 1,20\nTOTALE 1,20\nGRAZIE", NOW),
  null
);
eq(
  "data: la P.IVA non genera date inventate",
  extractDate("P.IVA 04916380159\nGRAZIE", NOW),
  null
);
eq(
  "data: solo date future → null",
  extractDate("Offerta valida fino al 01/01/2027", NOW),
  null
);

// --- PARTITA IVA ---------------------------------------------------------------

eq("piva: checksum valido", isValidPartitaIva("04916380159"), true);
eq("piva: cifra sbagliata → invalida", isValidPartitaIva("04916380158"), false);
eq(
  "piva: estratta con label",
  extractPiva("ESSELUNGA S.P.A.\nP.IVA 04916380159\nTOTALE 8,50"),
  "04916380159"
);
eq(
  "piva: run nudo di 11 cifre valido",
  extractPiva("ESSELUNGA SPA\n04916380159\nVIA ROMA 1"),
  "04916380159"
);
eq(
  "piva: OCR sbagliato → null (mai fingerprint errato)",
  extractPiva("P.IVA 04916380158"),
  null
);
eq("piva: telefono ignorato", extractPiva("TEL 02123456789"), null);

// --- ESERCENTE ------------------------------------------------------------------

eq(
  "vendor: header banca saltato",
  extractVendor("INTESA SANPAOLO\nPATENTANDO SRL\nVIA ROMA 1"),
  "PATENTANDO SRL"
);

// --- FINGERPRINT -----------------------------------------------------------------

eq("nameKey: suffissi legali via", vendorNameKey("ESSELUNGA S.P.A."), "esselunga");
eq(
  "fingerprints: piva prima del nome",
  receiptFingerprints("04916380159", "ESSELUNGA S.P.A."),
  ["piva:04916380159", "name:esselunga"]
);
eq("fingerprints: nome troppo corto scartato", receiptFingerprints(null, "AB"), []);

// --- SUGGERIMENTI ------------------------------------------------------------------

const nowIso = "2026-07-01T00:00:00.000Z";
const acc = (id: string, name: string): Account => ({
  id, name, color: "#000", initialBalance: 0, createdAt: nowIso, updatedAt: nowIso,
});
const cat = (id: string, name: string, kind: "income" | "expense" = "expense"): Category => ({
  id, name, kind, color: "#000", createdAt: nowIso, updatedAt: nowIso,
});
const ven = (id: string, name: string, isSystem = false): Vendor => ({
  id, name, color: null, notes: null, isSystem, createdAt: nowIso, updatedAt: nowIso,
});
const tx = (vendorId: string, categoryId: string | null, accountId: string): Transaction => ({
  id: `t${Math.random()}`, date: "2026-06-01", kind: "expense", accountId,
  categoryId, vendorId, vendor: "x", amount: 10, notes: "", checked: false,
  createdAt: nowIso, updatedAt: nowIso,
});
const mem = (fingerprint: string, vendorId: string | null, categoryId: string | null, accountId: string | null): ScanMemory => ({
  id: `m${Math.random()}`, fingerprint, vendorId, categoryId, accountId,
  createdAt: nowIso, updatedAt: nowIso,
});

const baseState = {
  accounts: [acc("a1", "Principale"), acc("a2", "Contanti")],
  categories: [
    cat("c-spesa", "Spesa alimentare"),
    cat("c-salute", "Salute"),
    cat("c-svago", "Tempo libero"),
    cat("c-altro", "Altro"),
  ],
  vendors: [ven("v-sys", "Sconosciuto", true), ven("v-essel", "Spesa Esselunga"), ven("v-bar", "Bar Centrale")],
  transactions: [] as Transaction[],
  scanMemory: [] as ScanMemory[],
};

// 1) MEMORIA: fingerprint P.IVA → tutto appreso (vendor+categoria+conto).
{
  const s = suggestFromReceipt(
    { rawText: "QUALCOSA SRL\nP.IVA 04916380159\nTOTALE 10,00", vendor: "QUALCOSA SRL", piva: "04916380159" },
    { ...baseState, scanMemory: [mem("piva:04916380159", "v-essel", "c-spesa", "a2")] }
  );
  eq("suggest memoria: vendor", s.vendorId, "v-essel");
  eq("suggest memoria: categoria", s.categoryId, "c-spesa");
  eq("suggest memoria: conto", s.accountId, "a2");
  eq("suggest memoria: source", s.source, "memory");
}

// 2) STORICO: vendor riconosciuto per nome → categoria/conto dominanti.
{
  const s = suggestFromReceipt(
    { rawText: "ESSELUNGA S.P.A.\nTOTALE 20,00", vendor: "ESSELUNGA S.P.A.", piva: null },
    {
      ...baseState,
      transactions: [
        tx("v-essel", "c-spesa", "a2"),
        tx("v-essel", "c-spesa", "a2"),
        tx("v-essel", "c-altro", "a1"),
      ],
    }
  );
  eq("suggest storico: vendor (token overlap)", s.vendorId, "v-essel");
  eq("suggest storico: categoria dominante", s.categoryId, "c-spesa");
  eq("suggest storico: conto dominante", s.accountId, "a2");
  eq("suggest storico: source", s.source, "history");
}

// 3) REGOLE: esercente mai visto → categoria dal tipo (farmacia → Salute).
{
  const s = suggestFromReceipt(
    { rawText: "FARMACIA SAN MARCO\nTOTALE 12,00", vendor: "FARMACIA SAN MARCO", piva: null },
    baseState
  );
  eq("suggest regole: kind", s.kind, "pharmacy");
  eq("suggest regole: categoria Salute", s.categoryId, "c-salute");
  eq("suggest regole: nessun vendor", s.vendorId, null);
  eq("suggest regole: source", s.source, "rules");
}

// 4) Insegna nota: nome canonico + tipo, anche con testo sporco.
{
  const s = suggestFromReceipt(
    { rawText: "xx yy\nesselunga spa\nTOTALE 5,00", vendor: null, piva: null },
    { ...baseState, vendors: [ven("v-sys", "Sconosciuto", true)] }
  );
  eq("suggest insegna: nome canonico", s.vendorName, "Esselunga");
  eq("suggest insegna: kind groceries", s.kind, "groceries");
  eq("suggest insegna: categoria Spesa", s.categoryId, "c-spesa");
}

// 5) La memoria vince sullo storico e sulle regole.
{
  const s = suggestFromReceipt(
    { rawText: "ESSELUNGA\nP.IVA 04916380159", vendor: "ESSELUNGA", piva: "04916380159" },
    {
      ...baseState,
      transactions: [tx("v-essel", "c-altro", "a1"), tx("v-essel", "c-altro", "a1")],
      scanMemory: [mem("piva:04916380159", "v-essel", "c-svago", "a2")],
    }
  );
  eq("suggest priorità: memoria batte storico", s.categoryId, "c-svago");
  eq("suggest priorità: conto dalla memoria", s.accountId, "a2");
}

// 6) Riferimenti appresi a entità eliminate → ignorati (fallback storia/regole).
{
  const s = suggestFromReceipt(
    { rawText: "ESSELUNGA\nP.IVA 04916380159", vendor: "ESSELUNGA", piva: "04916380159" },
    { ...baseState, scanMemory: [mem("piva:04916380159", "v-morto", "c-morta", null)] }
  );
  eq("suggest memoria orfana: vendor da fuzzy", s.vendorId, "v-essel");
  eq("suggest memoria orfana: categoria dalle regole", s.categoryId, "c-spesa");
}

// 7) Vendor "Bar Centrale" con una sola transazione → storico insufficiente,
//    categoria dalle regole (bar → Tempo libero).
{
  const s = suggestFromReceipt(
    { rawText: "BAR CENTRALE SNC\nCAFFE 1,20\nTOTALE 1,20", vendor: "BAR CENTRALE SNC", piva: null },
    { ...baseState, transactions: [tx("v-bar", "c-svago", "a1")] }
  );
  eq("suggest bar: vendor", s.vendorId, "v-bar");
  eq("suggest bar: kind", s.kind, "bar");
  eq("suggest bar: categoria Tempo libero (regole)", s.categoryId, "c-svago");
}

// --- SCAN v4: totale garbled + memoria per TIPOLOGIA -------------------------------

// La keyword TOTALE letta male dall'OCR era il "prezzo a caso": senza keyword
// si finiva nel fallback max, che con uno sconto prende la riga-prodotto.
eq(
  "totale v4: T0TALE garbled recuperato (fallback max sarebbe 12,90)",
  extractTotal("MACELLERIA GINO\nARROSTO 12,90\nSCONTO 5,00\nT0TALE 8,50"),
  8.5
);
eq(
  "totale v4: TDTALE garbled",
  extractTotal("BAR\nCAFFE 1,20\nTDTALE 23,45"),
  23.45
);
eq(
  "totale v4: TOT. IVA non vince quando TOTALE è garbled",
  extractTotal("SPESA 20,00\nTOT. IVA 4,10\nT0TALE 24,10"),
  24.1
);
eq(
  "totale v4: riga PUNTI fedeltà esclusa",
  extractTotal("PANE 2,50\nTOTALE 12,00\nTOTALE PUNTI 88,00"),
  12
);
eq(
  "totale v4: sequenza di cifre '707413' NON è un fuzzy TOTALE",
  extractTotal("COD 707413\nPANE 2,50\nTOTALE 3,00"),
  3
);
eq(
  "data v4: anno incollato all'orario (10/07/2615:42 → 2026-07-10)",
  extractDate("SCONTRINO\n10/07/2615:42\nTOTALE 5,00", NOW),
  "2026-07-10"
);

// 8) MEMORIA PER TIPOLOGIA: l'impronta di QUESTO scontrino non è mai stata
//    vista (OCR diverso: niente P.IVA, nome abbreviato) ma il fuzzy riconosce
//    il fornitore → si riusa la memoria imparata per quel fornitore.
{
  const s = suggestFromReceipt(
    { rawText: "LATTERIA P.\nLATTE 1,50\nTOTALE 1,50", vendor: "LATTERIA P.", piva: null },
    {
      ...baseState,
      vendors: [...baseState.vendors, ven("v-latt", "Latteria di Paolo")],
      scanMemory: [mem("piva:04916380159", "v-latt", "c-spesa", "a2")],
    }
  );
  eq("suggest tipologia: vendor dal fuzzy", s.vendorId, "v-latt");
  eq("suggest tipologia: categoria dalla memoria del vendor", s.categoryId, "c-spesa");
  eq("suggest tipologia: conto dalla memoria del vendor", s.accountId, "a2");
  eq("suggest tipologia: source memory", s.source, "memory");
}

// 9) Con più memorie per lo stesso vendor vince la più RECENTE.
{
  const oldMem = { ...mem("piva:111", "v-latt", "c-altro", "a1"), updatedAt: "2026-01-01T00:00:00.000Z" };
  const newMem = { ...mem("piva:222", "v-latt", "c-spesa", "a2"), updatedAt: "2026-07-01T00:00:00.000Z" };
  const s = suggestFromReceipt(
    { rawText: "LATTERIA P.\nTOTALE 2,00", vendor: "LATTERIA P.", piva: null },
    {
      ...baseState,
      vendors: [...baseState.vendors, ven("v-latt", "Latteria di Paolo")],
      scanMemory: [oldMem, newMem],
    }
  );
  eq("suggest tipologia: vince la memoria più recente", s.categoryId, "c-spesa");
}

// --- LAYOUT: ricostruzione righe dai box (scontrino McDonald's reale) --------

// mergeSplitCurrency: euro/cent spezzati → importo unito; run lunghi protetti.
eq("merge: 9 • 30", mergeSplitCurrency("IN Totale EURO 9 • 30"), "IN Totale EURO 9.30");
eq("merge: 1. 30", mergeSplitCurrency("1. 30"), "1.30");
eq("merge: 9 30", mergeSplitCurrency("Pagamento Contanti 9 30"), "Pagamento Contanti 9.30");
eq("merge: P.IVA intatta", mergeSplitCurrency("P.Iva 03444370120"), "P.Iva 03444370120");
eq("merge: indirizzo intatto", mergeSplitCurrency("Via Provinciale Per Lecco 267"), "Via Provinciale Per Lecco 267");

// Box VERI del McDonald's (Apple Vision, regione totale): l'etichetta e il
// valore stanno su osservazioni diverse, con euro/cent spezzati. La
// ricostruzione per riga deve riunire "IN Totale EURO 9,30".
{
  const h = 0.008;
  const words: OcrWord[] = [
    { text: "TOTALE", x: 0.6899, y: 0.5274, w: 0.0738, h },
    { text: "5.20", x: 0.6996, y: 0.5403, w: 0.0508, h },
    { text: "IN Totale EURO", x: 0.3004, y: 0.6148, w: 0.1589, h },
    { text: "9", x: 0.6676, y: 0.6177, w: 0.0136, h },
    { text: "• 30", x: 0.6919, y: 0.6192, w: 0.0310, h },
    { text: "Pagamento Contanti", x: 0.3237, y: 0.6257, w: 0.1988, h },
    { text: "9", x: 0.6667, y: 0.6279, w: 0.0155, h },
    { text: "30", x: 0.6919, y: 0.6308, w: 0.0271, h },
  ];
  const recon = reconstructText(words);
  eq("layout: riunisce IN Totale EURO 9.30", recon.includes("IN Totale EURO 9.30"), true);
  eq("layout: riunisce Pagamento Contanti 9.30", recon.includes("Pagamento Contanti 9.30"), true);
  eq("layout: totale dal ricostruito = 9.30", extractTotal(recon), 9.3);
}

// --- REGRESSIONE "totale 2026,10 €" (data letta come importo, Mc reale) ------
// mergeSplitCurrency NON deve fondere l'anno con l'orario…
eq("merge: data+orario INTATTI", mergeSplitCurrency("19/07/2026 10:00"), "19/07/2026 10:00");
eq(
  "merge: riga INCL. IVA intatta",
  mergeSplitCurrency("INCL. IVA: 19/07/2026 10:00"),
  "INCL. IVA: 19/07/2026 10:00"
);
// …e anche se la corruzione arriva già fatta dall'OCR, la data non è un importo:
eq(
  "totale: data corrotta su riga TOTALE non vince",
  extractTotal("TOTALE 19/07/2026.10:00\n2 Cappuccino 1.30\nIN Totale EURO 9.30"),
  9.3
);
eq(
  "totale: data corrotta non vince il fallback max",
  extractTotal("MCC TRANS 030\n19/07/2026.10:00\n2 Cappuccino 1.30"),
  1.3
);
eq(
  "totale: data con punti (promo) esclusa",
  extractTotal("PROMO valida 26.10.2025\nTOTALE 12,00"),
  12
);

// Fallback testo (web/Tesseract o build native vecchia): il lookahead salta la
// riga-aliquota e prende il 9,30 orfano, ignorando il subtotale 5,20.
eq(
  "totale: colonna spezzata, salta %",
  extractTotal(
    "2 Cappuccino\nTOTALE\n5.20\nIN Totale EURO\nPagamento Contanti\nImporto pagato\nIVA%\nTOTALE\n10.00%\n9.30"
  ),
  9.3
);

// --- VENDOR: match tollerante (l'utente ha "Mc donald", scontrino McDonald's) -
{
  const s = suggestFromReceipt(
    {
      rawText: "McCafe\nMcDonald's Lipomo\nDOCUMENTO COMMERCIALE\nIN Totale EURO 9.30",
      vendor: "McCafe",
      piva: "03444370120",
    },
    { ...baseState, vendors: [...baseState.vendors, ven("v-mcd", "Mc donald")] }
  );
  eq("vendor tollerante: Mc donald ↔ McDonald's", s.vendorId, "v-mcd");
  eq("vendor tollerante: kind ristorante", s.kind, "restaurant");
}
// "Esse lunga" ↔ "Esselunga" (spazio spurio): deve agganciare via forma
// compattata (senza il concorrente "Spesa Esselunga" del baseState).
{
  const s = suggestFromReceipt(
    { rawText: "ESSELUNGA SPA\nTOTALE 12,00", vendor: "ESSELUNGA SPA", piva: null },
    { ...baseState, vendors: [ven("v-sys", "Sconosciuto", true), ven("v-el", "Esse lunga")] }
  );
  eq("vendor tollerante: Esse lunga ↔ Esselunga", s.vendorId, "v-el");
}
// Parole DERIVATE (stessa radice): vendor "Gelato" ↔ scontrino "GELATERIA".
{
  const s = suggestFromReceipt(
    { rawText: "GELATERIA DA MARIO\nCONO 3,50\nTOTALE 3,50", vendor: "GELATERIA DA MARIO", piva: null },
    { ...baseState, vendors: [ven("v-sys", "Sconosciuto", true), ven("v-gel", "Gelato")] }
  );
  eq("vendor derivato: Gelato ↔ gelateria", s.vendorId, "v-gel");
}
// Altri derivati comuni (pizzeria/pizza, macelleria/macellaio, libreria/libro).
{
  const cases: Array<[string, string]> = [
    ["PIZZERIA NAPOLI", "Pizza"],
    ["MACELLERIA ROSSI", "Macellaio"],
    ["LIBRERIA CENTRALE", "Libro"],
  ];
  for (const [txt, vname] of cases) {
    const s = suggestFromReceipt(
      { rawText: `${txt}\nTOTALE 5,00`, vendor: txt, piva: null },
      { ...baseState, vendors: [ven("v-sys", "Sconosciuto", true), ven("v-d", vname)] }
    );
    eq(`vendor derivato: ${vname} ↔ ${txt}`, s.vendorId, "v-d");
  }
}
// INGLESE: book ↔ bookshop / bookstore (composti) via radice.
{
  for (const txt of ["BOOKSHOP LONDON", "THE BOOKSTORE"]) {
    const s = suggestFromReceipt(
      { rawText: `${txt}\nTOTAL 5.00`, vendor: txt, piva: null },
      { ...baseState, vendors: [ven("v-sys", "Sconosciuto", true), ven("v-bk", "Book")] }
    );
    eq(`vendor derivato EN: Book ↔ ${txt}`, s.vendorId, "v-bk");
  }
}
// La radice è un FALLBACK: se un match PRIMARIO esiste, vince lui (non la radice).
{
  const s = suggestFromReceipt(
    { rawText: "GELATERIA MARIO\nTOTALE 3,00", vendor: "GELATERIA MARIO", piva: null },
    {
      ...baseState,
      vendors: [
        ven("v-sys", "Sconosciuto", true),
        ven("v-gel", "Gelato"), // solo radice (fallback)
        ven("v-mario", "Gelateria Mario"), // match primario (esatto/substring)
      ],
    }
  );
  eq("vendor: il match primario batte la radice", s.vendorId, "v-mario");
}
// Guardia: derivati che NON condividono radice non si agganciano.
{
  const s = suggestFromReceipt(
    { rawText: "PANETTERIA SOLE\nTOTALE 4,00", vendor: "PANETTERIA SOLE", piva: null },
    { ...baseState, vendors: [ven("v-sys", "Sconosciuto", true), ven("v-x", "Gelato")] }
  );
  eq("vendor derivato: niente falso (panetteria ≠ gelato)", s.vendorId, null);
}

// Guardia falsi positivi: un fornitore senza attinenza NON deve agganciarsi.
{
  const s = suggestFromReceipt(
    { rawText: "FARMACIA COMUNALE\nTOTALE 8,00", vendor: "FARMACIA COMUNALE", piva: null },
    { ...baseState, vendors: [...baseState.vendors, ven("v-x", "Ferramenta Rossi")] }
  );
  eq("vendor tollerante: niente falso positivo", s.vendorId, null);
}

// --- TOTALE DAI BOX (extractTotalFromWords) -----------------------------------
// Il clustering testuale su foto inclinate incollava i centesimi di DUE righe
// ("30"+"30" → "30,30 €", segnalato dall'utente). In box-space la banda è
// ancorata alla keyword e i numeri si uniscono solo se adiacenti in X.

const BW = (text: string, x: number, y: number, w: number, h: number): OcrWord =>
  ({ text, x, y, w, h });

// Box VERI dello scontrino McDonald's (Apple Vision, altezze reali).
const MC_WORDS: OcrWord[] = [
  BW("IVA", 0.58624, 0.52326, 0.03682, 0.01308),
  BW("TOTALE", 0.68992, 0.52742, 0.07376, 0.01347), // header colonna
  BW("2 Menu Cappuccino", 0.32754, 0.53162, 0.20270, 0.02163),
  BW("10%", 0.58624, 0.53634, 0.03682, 0.01453),
  BW("5.20", 0.69961, 0.54032, 0.05080, 0.01674), // prezzo del PRIMO articolo
  BW("1 Donut Zucchero", 0.33333, 0.60169, 0.18217, 0.01463),
  BW("1", 0.67345, 0.60029, 0.00969, 0.00872),
  BW("60", 0.70058, 0.59738, 0.02519, 0.01017),
  BW("9", 0.67054, 0.60901, 0.01163, 0.00872),
  BW("30", 0.69671, 0.60756, 0.02519, 0.01308),
  BW("IN Totale EURO", 0.30039, 0.61483, 0.15891, 0.01599),
  BW("9", 0.66764, 0.61773, 0.01357, 0.01017),
  BW("• 30", 0.69186, 0.61919, 0.03101, 0.01308),
  BW("Pagamento Contanti", 0.32365, 0.62566, 0.19878, 0.01797),
  BW("9", 0.66667, 0.62791, 0.01550, 0.01163),
  BW("30", 0.69186, 0.63081, 0.02713, 0.01308),
  BW("Importo pagato", 0.30522, 0.63885, 0.15812, 0.01844),
  BW("IVA", 0.68798, 0.63953, 0.03101, 0.01017),
  BW("TOTALE", 0.56589, 0.64373, 0.06210, 0.00906),
  BW("IVA%", 0.46899, 0.64535, 0.04651, 0.01453),
  BW("0.85", 0.68023, 0.64971, 0.04651, 0.01453),
  BW("9.30", 0.57558, 0.65262, 0.04651, 0.01599),
  BW("10.00%", 0.46027, 0.65552, 0.06783, 0.01890),
  BW("INCL. IVA:", 0.28488, 0.66567, 0.11240, 0.02037),
  BW("2543-0030", 0.62112, 0.66570, 0.10271, 0.01599),
  BW("19/07/2026 10:00", 0.34013, 0.67468, 0.17927, 0.02589),
];
eq("box: Mc reale → 9.30", extractTotalFromWords(MC_WORDS), 9.3);

// Il caso "30,30 €": cifra-euro scivolata fuori banda (foto inclinata), sulla
// riga TOTALE resta solo il "30" orfano; i centesimi della riga sotto NON
// devono unirsi. Il totale arriva dalla cassa (Pagamento Contanti 9+30).
eq(
  "box: centesimi orfani MAI fusi cross-riga (niente 30,30)",
  extractTotalFromWords([
    BW("TOTALE", 0.3, 0.6, 0.08, 0.012),
    BW("30", 0.69, 0.601, 0.025, 0.012), // orfano sulla riga totale
    BW("Pagamento Contanti", 0.33, 0.616, 0.2, 0.014),
    BW("9", 0.665, 0.6165, 0.013, 0.011),
    BW("30", 0.69, 0.617, 0.025, 0.012),
  ]),
  9.3
);

// Un anno ("2026") non è mai un importo nemmeno in box-space.
eq(
  "box: anno mai importo",
  extractTotalFromWords([
    BW("TOTALE", 0.3, 0.6, 0.08, 0.012),
    BW("2026", 0.69, 0.601, 0.04, 0.012),
  ]),
  null
);

// Importo intero in un solo frammento sulla riga keyword.
eq(
  "box: importo intero nel frammento",
  extractTotalFromWords([
    BW("TOTALE EURO", 0.3, 0.6, 0.1, 0.012),
    BW("9,30", 0.69, 0.601, 0.04, 0.012),
  ]),
  9.3
);

// L'header di colonna "TOTALE" col prezzo del primo articolo sulla riga SOTTO
// (trappola Mc): fuori banda → non deve produrre 5,20.
eq(
  "box: header TOTALE non aggancia il prezzo sotto",
  extractTotalFromWords([
    BW("TOTALE", 0.69, 0.527, 0.074, 0.0135),
    BW("5.20", 0.6996, 0.5403, 0.0508, 0.0167),
    BW("IN Totale EURO", 0.3, 0.6148, 0.1589, 0.016),
    BW("9", 0.6676, 0.6177, 0.0136, 0.0102),
    BW("• 30", 0.6919, 0.6192, 0.031, 0.0131),
  ]),
  9.3
);

// --- APPLE INTELLIGENCE: riempie i buchi delle regole, non le scavalca -------

{
  const s = suggestFromReceipt(
    {
      rawText: "RISTORANTE PIZZERIA\nDA GENNARO\nVia Toledo 118\nPIZZA 7,00\nTOTALE 7,00",
      vendor: "RISTORANTE PIZZERIA",
      piva: null,
      ai: { vendor: "Pizzeria Da Gennaro", kind: "restaurant" },
    },
    baseState
  );
  eq("ai: nome stampato in testa → usato", s.vendorName, "Pizzeria Da Gennaro");
  eq("ai: badge", s.ai, true);
}
// Il modello ha preso un articolo per il nome: non sta in testa → resta il parser.
{
  const s = suggestFromReceipt(
    {
      rawText: "PRET A MANGER\n123 OXFORD STREET\nFLAT WHITE 3.45\nTOTAL 3.45",
      vendor: "PRET A MANGER",
      piva: null,
      ai: { vendor: "Flat White", kind: "bar" },
    },
    baseState
  );
  eq("ai: articolo scambiato per nome → scartato", s.vendorName, "PRET A MANGER");
  eq("ai: il tipo vale dove le regole tacciono", s.kind, "bar");
  eq("ai: … e porta la categoria", s.categoryId, "c-svago");
}
// L'insegna del dizionario vince, qualunque cosa dica il modello.
{
  const s = suggestFromReceipt(
    {
      rawText: "ESSELUNGA S.P.A.\nTOTALE 5,00",
      vendor: "ESSELUNGA S.P.A.",
      piva: null,
      ai: { vendor: "Supermercato Rossi", kind: "home" },
    },
    { ...baseState, vendors: [ven("v-sys", "Sconosciuto", true)] }
  );
  eq("ai: l'insegna nota batte il modello (nome)", s.vendorName, "Esselunga");
  eq("ai: l'insegna nota batte il modello (tipo)", s.kind, "groceries");
  eq("ai: nessun contributo → nessun badge", s.ai, false);
}
eq(
  "ai: la parola chiave batte il tipo del modello",
  suggestFromReceipt(
    {
      rawText: "FARMACIA SAN MARCO\nTOTALE 12,00",
      vendor: "FARMACIA SAN MARCO",
      piva: null,
      ai: { vendor: "Farmacia San Marco", kind: "groceries" },
    },
    baseState
  ).kind,
  "pharmacy"
);
for (const k of ["other", "toString", "constructor"]) {
  const s = suggestFromReceipt(
    { rawText: "NEGOZIO XYZ\nTOTALE 3,00", vendor: "NEGOZIO XYZ", piva: null, ai: { vendor: null, kind: k } },
    baseState
  );
  eq(`ai: tipo «${k}» ignorato`, s.kind, null);
}
// Ciò che è stato imparato prima (sotto il nome del parser) si trova ancora, e
// da ora si impara sotto il nome nuovo.
{
  const s = suggestFromReceipt(
    {
      rawText: "RISTORANTE PIZZERIA\nDA GENNARO\nTOTALE 20,00",
      vendor: "RISTORANTE PIZZERIA",
      piva: null,
      ai: { vendor: "Pizzeria Da Gennaro", kind: "restaurant" },
    },
    { ...baseState, scanMemory: [mem("name:ristorante pizzeria", null, "c-svago", "a2")] }
  );
  eq("ai: la memoria sotto il vecchio nome si trova", s.accountId, "a2");
  eq("ai: si impara sotto il nome nuovo", s.fingerprints, ["name:pizzeria da gennaro"]);
}
eq(
  "ai: un refuso ammesso",
  groundedAiName("Pizzeria Mario", "PIZZERlA MARIO\nTOTALE 5,00"),
  "Pizzeria Mario"
);
eq(
  "ai: parola storpiata → scartato",
  groundedAiName("Ambulatorio Veterinaire", "AMBULATORIO VETERINARIO\nVISITA 45,00"),
  null
);
eq("ai: nome vuoto → null", groundedAiName("  ", "BAR\nTOTALE 1,00"), null);

// Categoria dal tipo: il sinonimo vale a INIZIO parola («sport» è dentro «Trasporti»).
eq(
  "categoria: sport → Sport, non Trasporti",
  suggestFromReceipt(
    { rawText: "DECATHLON\nTOTALE 30,00", vendor: "DECATHLON", piva: null },
    { ...baseState, categories: [cat("c-tr", "Trasporti"), cat("c-sp", "Sport e palestra")] }
  ).categoryId,
  "c-sp"
);
eq(
  "categoria: senza Sport → nessuna, non Trasporti",
  suggestFromReceipt(
    { rawText: "DECATHLON\nTOTALE 30,00", vendor: "DECATHLON", piva: null },
    { ...baseState, categories: [cat("c-tr", "Trasporti")] }
  ).categoryId,
  null
);

console.log(failures ? `\n${failures} FAILURES` : "\nAll green ✓");
process.exit(failures ? 1 : 0);
