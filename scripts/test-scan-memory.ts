// =============================================================================
// test-scan-memory.ts — una correzione deve insegnare, non essere dimenticata.
// =============================================================================
// Il ciclo vero: scansiono → l'app propone → correggo → salvo. Alla scansione
// DOPO deve uscire la correzione, non la scelta di partenza.
//
// È logica che sbaglia in silenzio: non si rompe niente, non compare nessun
// errore — semplicemente l'app continua a proporre il valore vecchio, e ci si
// mette settimane a capire che non sta imparando. Per questo va provata a
// tavolino, con lo stesso codice che gira sul telefono.
//
// Uso: node --experimental-strip-types scripts/test-scan-memory.ts
// =============================================================================

import {
  suggestFromReceipt,
  vendorNameKey,
  type ReceiptSuggestion,
  type SuggestState,
} from "../src/lib/ocr/suggest.ts";
import type { ScanMemory } from "../src/lib/types.ts";

let failures = 0;
const eq = (label: string, got: unknown, want: unknown) => {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  if (a !== b) {
    failures++;
    console.error(`FAIL ${label}: ${a} != ${b}`);
  } else console.log(`ok   ${label}`);
};

const STAMP = "2026-01-01T00:00:00.000Z";
const cat = (id: string, name: string) => ({
  id, name, kind: "expense" as const, parentId: null, color: null, icon: null,
  createdAt: STAMP, updatedAt: STAMP,
});
const vend = (id: string, name: string) => ({
  id, name, color: null, icon: null, notes: null, isSystem: false,
  createdAt: STAMP, updatedAt: STAMP,
});
const acct = (id: string, name: string) => ({
  id, name, color: "#111111", initialBalance: 0, createdAt: STAMP, updatedAt: STAMP,
});

function freshState(): SuggestState {
  return {
    vendors: [vend("v-farmacia", "Farmacia Rossi"), vend("v-super", "Esselunga")],
    categories: [cat("c-salute", "Salute"), cat("c-casa", "Spesa casa"), cat("c-regali", "Regali")],
    accounts: [acct("a-carta", "Carta"), acct("a-contanti", "Contanti")],
    transactions: [],
    scanMemory: [],
  };
}

/** Cosa fa l'app quando si tocca Salva su uno scontrino.
 *
 *  Ricalca `scan/page.tsx` (quali impronte si imparano) e `learnScanChoice`
 *  nello store (una riga per impronta, `updatedAt` all'istante del salvataggio).
 *  Se un giorno quei due pezzi cambiano, va cambiato anche questo — sennò il
 *  test continua a passare provando qualcosa che non esiste più. */
let clock = 0;
function learn(
  state: SuggestState,
  suggestion: ReceiptSuggestion,
  choice: { vendorId: string | null; vendorName: string | null; categoryId: string | null; accountId: string | null }
): void {
  clock += 1000;
  const at = new Date(Date.UTC(2026, 0, 1, 0, 0, 0, 0) + clock).toISOString();
  const fps = new Set(suggestion.fingerprints);
  if (choice.vendorId && choice.vendorName) {
    const key = vendorNameKey(choice.vendorName);
    if (key.length >= 3) fps.add(`name:${key}`);
  }
  for (const fingerprint of fps) {
    const existing = state.scanMemory.find((m) => m.fingerprint === fingerprint);
    const entry: ScanMemory = {
      id: existing?.id ?? `sm-${fingerprint}`,
      fingerprint,
      vendorId: choice.vendorId,
      categoryId: choice.categoryId,
      accountId: choice.accountId,
      createdAt: existing?.createdAt ?? at,
      updatedAt: at,
    };
    state.scanMemory = [
      ...state.scanMemory.filter((m) => m.fingerprint !== fingerprint),
      entry,
    ];
  }
}

const scan = (state: SuggestState, o: { vendor: string | null; piva: string | null; text?: string }) =>
  suggestFromReceipt(
    { rawText: o.text ?? o.vendor ?? "", vendor: o.vendor, piva: o.piva },
    state
  );

// -- 1. Il caso pulito: lo scontrino si legge sempre uguale ------------------
// Se fallisse questo, l'apprendimento non funzionerebbe affatto.
{
  const s = freshState();
  const letto = { vendor: "FARMACIA ROSSI SRL", piva: "12345678901" };

  learn(s, scan(s, letto), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-salute", accountId: "a-carta",
  });
  eq("1 dopo il primo scontrino propone quello che ho scelto",
     scan(s, letto).categoryId, "c-salute");

  // Mi ero sbagliato: era spesa di casa, non salute.
  learn(s, scan(s, letto), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-casa", accountId: "a-contanti",
  });
  eq("1 la correzione vale subito", scan(s, letto).categoryId, "c-casa");
  eq("1 e vale anche il conto corretto", scan(s, letto).accountId, "a-contanti");
}

// -- 2. IL DIFETTO SEGNALATO: la P.IVA non si legge sempre -------------------
// Su carta termica la partita IVA è la riga più piccola e sbiadita: a volte
// l'OCR la prende, a volte no. Quando la correzione capita su uno scontrino in
// cui NON si è letta, resta imparata solo sull'impronta del nome — mentre la
// riga della P.IVA, che ha la precedenza in lettura, conserva la scelta
// sbagliata e continua a vincere per sempre.
{
  const s = freshState();
  const conPiva = { vendor: "FARMACIA ROSSI SRL", piva: "12345678901" };
  const senzaPiva = { vendor: "FARMACIA ROSSI SRL", piva: null };

  learn(s, scan(s, conPiva), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-salute", accountId: "a-carta",
  });
  // Secondo scontrino, P.IVA illeggibile: correggo.
  learn(s, scan(s, senzaPiva), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-casa", accountId: "a-contanti",
  });
  // Terzo scontrino, P.IVA di nuovo leggibile.
  eq("2 la correzione resiste anche se la P.IVA torna leggibile",
     scan(s, conPiva).categoryId, "c-casa");
  eq("2 idem per il conto", scan(s, conPiva).accountId, "a-contanti");
}

// -- 3. Lo stesso, al contrario: correzione CON P.IVA, riletta senza ---------
{
  const s = freshState();
  const conPiva = { vendor: "ESSELUNGA SPA", piva: "98765432109" };
  const senzaPiva = { vendor: "ESSELUNGA SPA", piva: null };

  learn(s, scan(s, senzaPiva), {
    vendorId: "v-super", vendorName: "Esselunga",
    categoryId: "c-regali", accountId: "a-carta",
  });
  learn(s, scan(s, conPiva), {
    vendorId: "v-super", vendorName: "Esselunga",
    categoryId: "c-casa", accountId: "a-carta",
  });
  eq("3 la correzione resiste anche senza P.IVA",
     scan(s, senzaPiva).categoryId, "c-casa");
}

// -- 4. Il nome letto dall'OCR cambia fra uno scontrino e l'altro ------------
// Succede di continuo: intestazione tagliata, una lettera sbagliata, la riga
// del punto vendita al posto dell'insegna.
{
  const s = freshState();
  learn(s, scan(s, { vendor: "FARMACIA ROSSI SRL", piva: null }), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-salute", accountId: "a-carta",
  });
  learn(s, scan(s, { vendor: "FARMACIA ROSSI - VIA VERDI 12", piva: null }), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-casa", accountId: "a-carta",
  });
  eq("4 la correzione vale anche se l'OCR legge l'intestazione diversa",
     scan(s, { vendor: "FARMACIA ROSSI SRL", piva: null }).categoryId, "c-casa");
}

// -- 5. Due esercenti diversi non si contaminano -----------------------------
// La rete di sicurezza: risolvere il difetto sopra NON deve trasformare la
// memoria in "l'ultima scelta vale per tutti".
{
  const s = freshState();
  learn(s, scan(s, { vendor: "FARMACIA ROSSI SRL", piva: "12345678901" }), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-salute", accountId: "a-carta",
  });
  learn(s, scan(s, { vendor: "ESSELUNGA SPA", piva: "98765432109" }), {
    vendorId: "v-super", vendorName: "Esselunga",
    categoryId: "c-casa", accountId: "a-contanti",
  });
  eq("5 la farmacia resta salute",
     scan(s, { vendor: "FARMACIA ROSSI SRL", piva: "12345678901" }).categoryId, "c-salute");
  eq("5 il supermercato resta spesa casa",
     scan(s, { vendor: "ESSELUNGA SPA", piva: "98765432109" }).categoryId, "c-casa");
  eq("5 e ognuno tiene il suo conto",
     scan(s, { vendor: "FARMACIA ROSSI SRL", piva: "12345678901" }).accountId, "a-carta");
}

// -- 7. La correzione cade su un'impronta che non si rivedrà mai più ---------
// Il caso peggiore, e capita: scontrino 2 con la P.IVA illeggibile E
// l'intestazione letta male. La correzione finisce su impronte che il terzo
// scontrino non produce, mentre quelle che produce sono rimaste ferme alla
// scelta iniziale. Guardando le sole impronte non c'è modo di accorgersene:
// serve sapere che si tratta dello STESSO FORNITORE, e che per quel fornitore
// esiste una scelta più recente.
{
  const s = freshState();
  learn(s, scan(s, { vendor: "FARMACIA ROSSI SRL", piva: "12345678901" }), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-salute", accountId: "a-carta",
  });
  learn(s, scan(s, { vendor: "FRMCIA R0SSI VIA VERDI", piva: null }), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-casa", accountId: "a-contanti",
  });
  eq("7 vale l'ultima scelta fatta per quel fornitore",
     scan(s, { vendor: "FARMACIA ROSSI SRL", piva: "12345678901" }).categoryId, "c-casa");
}

// -- 8. Il fornitore si chiama diversamente da come lo legge lo scontrino ----
// Molti chiamano i fornitori con nomi corti («Farmacia») mentre l'intestazione
// dice altro («PARAFARMACIA DEL CORSO»). Qui salta anche la rete del punto 7 —
// l'impronta del nome scelto non compare fra quelle dello scontrino — e le
// impronte dello scontrino sono ferme alla prima scelta. L'unica cosa che lega
// le due è il FORNITORE.
{
  const s = freshState();
  s.vendors = [vend("v-farmacia", "Farmacia")];
  const primo = { vendor: "PARAFARMACIA DEL CORSO", piva: "12345678901" };
  const secondo = { vendor: "PARAF. DEL CORSO SNC", piva: null };

  learn(s, scan(s, primo), {
    vendorId: "v-farmacia", vendorName: "Farmacia",
    categoryId: "c-salute", accountId: "a-carta",
  });
  learn(s, scan(s, secondo), {
    vendorId: "v-farmacia", vendorName: "Farmacia",
    categoryId: "c-casa", accountId: "a-contanti",
  });
  eq("8 vale comunque l'ultima scelta per quel fornitore",
     scan(s, primo).categoryId, "c-casa");
}

// -- 6. Una memoria che punta a una categoria eliminata non blocca tutto -----
{
  const s = freshState();
  const letto = { vendor: "FARMACIA ROSSI SRL", piva: "12345678901" };
  learn(s, scan(s, letto), {
    vendorId: "v-farmacia", vendorName: "Farmacia Rossi",
    categoryId: "c-salute", accountId: "a-carta",
  });
  s.categories = s.categories.filter((c) => c.id !== "c-salute");
  const dopo = scan(s, letto);
  eq("6 categoria sparita: nessun suggerimento fantasma", dopo.categoryId, null);
  eq("6 ma il fornitore si riconosce lo stesso", dopo.vendorId, "v-farmacia");
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
