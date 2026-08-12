#!/bin/sh
# =============================================================================
# test-bank-categorize.sh — dalla causale della banca al negozio.
# =============================================================================
# È il pezzo che decide se importare un estratto conto serve a qualcosa o
# lascia 300 righe da sistemare a mano. E sbaglia in silenzio in due modi
# opposti, entrambi brutti: non riconoscere niente (inutile), o riconoscere
# troppo e attribuire spese al negozio sbagliato (peggio, perché non si vede).
#
# Le causali qui sotto sono nella forma in cui le scrivono le banche italiane.
# Uso: sh scripts/test-bank-categorize.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-bcat-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/bank-categorize.ts

cat > "$OUT/run.cjs" <<'JS'
const { cleanBankDescription, guessForBankRows } = require("./bank-categorize.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) { failures++; console.error(`FAIL ${label}: ${a} != ${b}`); }
  else console.log(`ok   ${label}`);
};
const ok = (label, cond) => eq(label, !!cond, true);

// -- 1. Togliere il gergo della banca ----------------------------------------
{
  const c = cleanBankDescription;
  eq("1 pos + carta + data", c("PAGAMENTO POS CARTA 1234 DEL 12/03/26 ESSELUNGA MILANO"),
     "esselunga milano");
  eq("1 addebito SDD", c("ADDEBITO SDD ENEL ENERGIA SPA"), "enel energia spa");
  eq("1 bonifico con beneficiario", c("BONIFICO A FAVORE DI MARIO ROSSI"), "mario rossi");
  eq("1 prelievo", c("PRELIEVO ATM VIA ROMA"), "via roma");
  eq("1 inglese", c("CARD PAYMENT TO SPOTIFY"), "spotify");
  eq("1 orario e codice", c("PAG POS 14:32 RIF 8891234ABC FARMACIA CENTRALE"),
     "farmacia centrale");
}

// -- 2. Quando NON c'è un negozio, non se ne inventa uno ---------------------
// È metà del valore: una risposta sbagliata su un movimento importato non si
// nota, e resta lì a falsare i report per sempre.
{
  const c = cleanBankDescription;
  eq("2 solo un codice", c("BONIFICO CRO 0123456789012345"), "");
  eq("2 solo gergo", c("COMMISSIONI"), "");
  eq("2 spese tenuta conto", c("SPESE TENUTA CONTO"), "");
  eq("2 imposta di bollo", c("IMPOSTA DI BOLLO"), "");
  eq("2 stringa vuota", c(""), "");
  eq("2 solo numeri", c("12345678 9012"), "");
}

// -- 3. L'IBAN non deve sopravvivere -----------------------------------------
// Un IBAN dentro il nome del negozio farebbe una riga di anagrafica per ogni
// bonifico, e sono tutti diversi.
{
  eq("3 iban rimosso",
     cleanBankDescription("BONIFICO DA IT60X0542811101000000123456 STIPENDIO"),
     "stipendio");
}

// -- 4. Il motore vero: insegna nota -> categoria dalle regole ---------------
{
  const STAMP = "2026-01-01T00:00:00.000Z";
  const cat = (id, name) => ({ id, name, kind: "expense", parentId: null, color: null,
    icon: null, createdAt: STAMP, updatedAt: STAMP });
  const state = {
    vendors: [],
    categories: [cat("c-spesa", "Spesa"), cat("c-salute", "Salute")],
    accounts: [],
    transactions: [],
    scanMemory: [],
  };
  const rows = [
    { date: "2026-03-12", description: "PAGAMENTO POS ESSELUNGA MILANO", amount: 43.2, income: false, line: 2 },
    { date: "2026-03-13", description: "BONIFICO CRO 0123456789012345", amount: 100, income: false, line: 3 },
  ];
  const g = guessForBankRows(rows, state);
  ok("4 l'insegna nota si riconosce", !!g[0].vendorName);
  eq("4 e porta una categoria dalle regole", g[0].categoryId, "c-spesa");
  eq("4 il bonifico anonimo resta senza", [g[1].vendorName, g[1].categoryId], [null, null]);
}

// -- 5. Un fornitore che l'utente ha già viene agganciato --------------------
{
  const STAMP = "2026-01-01T00:00:00.000Z";
  const state = {
    vendors: [{ id: "v-farm", name: "Farmacia Centrale", color: null, icon: null,
                notes: null, isSystem: false, createdAt: STAMP, updatedAt: STAMP }],
    categories: [{ id: "c-salute", name: "Salute", kind: "expense", parentId: null,
                   color: null, icon: null, createdAt: STAMP, updatedAt: STAMP }],
    accounts: [],
    transactions: [],
    scanMemory: [],
  };
  const g = guessForBankRows(
    [{ date: "2026-03-12", description: "PAGAMENTO POS FARMACIA CENTRALE ROMA",
       amount: 12, income: false, line: 2 }],
    state
  );
  eq("5 riconosce il fornitore che esiste gia'", g[0].vendorId, "v-farm");
}

// -- 6. Una correzione gia' imparata vince sulle regole ----------------------
// È il punto dell'intero impianto: quello che l'utente ha deciso conta piu' di
// quello che indovina il dizionario.
{
  const STAMP = "2026-01-01T00:00:00.000Z";
  const state = {
    vendors: [{ id: "v-ess", name: "Esselunga", color: null, icon: null, notes: null,
                isSystem: false, createdAt: STAMP, updatedAt: STAMP }],
    categories: [
      { id: "c-spesa", name: "Spesa", kind: "expense", parentId: null, color: null,
        icon: null, createdAt: STAMP, updatedAt: STAMP },
      { id: "c-regali", name: "Regali", kind: "expense", parentId: null, color: null,
        icon: null, createdAt: STAMP, updatedAt: STAMP },
    ],
    accounts: [],
    transactions: [],
    scanMemory: [{ id: "m1", fingerprint: "name:esselunga", vendorId: "v-ess",
                   categoryId: "c-regali", accountId: null,
                   createdAt: STAMP, updatedAt: "2026-06-01T00:00:00.000Z" }],
  };
  const g = guessForBankRows(
    [{ date: "2026-03-12", description: "PAGAMENTO POS ESSELUNGA MILANO",
       amount: 43.2, income: false, line: 2 }],
    state
  );
  eq("6 vince la scelta imparata, non la regola", g[0].categoryId, "c-regali");
  eq("6 e la fonte lo dichiara", g[0].source, "memory");
}

// -- 7. Due negozi diversi non collassano nello stesso ------------------------
// La memoizzazione lavora sulla causale RIPULITA: se ripulisse troppo, righe
// di negozi diversi finirebbero sulla stessa chiave e prenderebbero la stessa
// risposta. Non darebbe nessun errore, solo spese attribuite a chi non le ha
// fatte.
{
  const STAMP = "2026-01-01T00:00:00.000Z";
  const v = (id, name) => ({ id, name, color: null, icon: null, notes: null,
    isSystem: false, createdAt: STAMP, updatedAt: STAMP });
  const state = {
    vendors: [v("v-a", "Farmacia Centrale"), v("v-b", "Bar Centrale")],
    categories: [], accounts: [], transactions: [], scanMemory: [],
  };
  const g = guessForBankRows([
    { date: "2026-03-12", description: "PAGAMENTO POS FARMACIA CENTRALE", amount: 10, income: false, line: 2 },
    { date: "2026-03-13", description: "PAGAMENTO POS BAR CENTRALE", amount: 3, income: false, line: 3 },
  ], state);
  eq("7 la farmacia e' la farmacia", g[0].vendorId, "v-a");
  eq("7 il bar e' il bar", g[1].vendorId, "v-b");
}

// -- 8. Stessa causale ripetuta: stessa risposta, calcolata una volta --------
{
  const state = { vendors: [], categories: [], accounts: [], transactions: [], scanMemory: [] };
  const riga = (line) => ({ date: "2026-03-12", description: "PAGAMENTO POS ESSELUNGA",
    amount: 10, income: false, line });
  const g = guessForBankRows([riga(2), riga(3), riga(4)], state);
  eq("8 tutte e tre uguali",
     [g[0].vendorName, g[1].vendorName, g[2].vendorName],
     [g[0].vendorName, g[0].vendorName, g[0].vendorName]);
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
