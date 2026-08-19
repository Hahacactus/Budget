#!/bin/sh
# =============================================================================
# test-shared-names.sh — nessun involucro cifrato arriva sotto gli occhi di
# qualcuno.
# =============================================================================
# I nomi delle entita' ALTRUI sono chiusi con la chiave personale del
# proprietario, che non ci verra' mai data: l'unico modo di conoscerli e' il
# dizionario di gruppo, che il proprietario pubblica dal SUO dispositivo.
# Quindi «etichetta mancante» non e' un caso impossibile: e' lo stato normale
# finche' l'altro membro non apre l'app.
#
# Il 19 agosto quel caso e' finito a schermo — nei Report, al posto del nome di
# una categoria, la stringa «fvenc1:b3mMiOFBjOiRn4vD:ZyXprbJ1+zef…» — e non era
# la prima volta (il 10 agosto era successo nel modulo dei movimenti
# condivisi). Da qui la funzione pura, e queste asserzioni.
#
# Uso: sh scripts/test-shared-names.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-shname-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT

# ⚠️ Si compila anche il VERO crypto.ts, non una copia del prefisso: se un
# domani gli involucri cambiassero forma, questo test deve accorgersene invece
# di continuare a passare su una costante scritta a mano.
cat > "$OUT/tsconfig.json" <<'JSON'
{
  "compilerOptions": {
    "module": "commonjs", "target": "es2022", "moduleResolution": "node",
    "esModuleInterop": true, "skipLibCheck": true, "outDir": "js", "rootDir": "..",
    "baseUrl": "..", "paths": { "@/*": ["src/*"] }
  },
  "files": ["../src/lib/groups/shared-names.ts"]
}
JSON

node_modules/.bin/tsc -p "$OUT/tsconfig.json"

# ⚠️ `tsc` risolve l'alias «@/» per i TIPI, ma nel JS emesso lo lascia
# scritto tale e quale e Node non lo sa risolvere. Stessa medicina di
# test-group-errors.sh: si riscrive la require nel file compilato.
sed -i '' 's#require("@/lib/crypto")#require("../crypto")#' \
  "$OUT/js/src/lib/groups/shared-names.js"

cat > "$OUT/run.cjs" <<'JS'
const { sharedDisplayName } = require("./js/src/lib/groups/shared-names.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) { failures++; console.error(`FAIL ${label}: ${a} != ${b}`); }
  else console.log(`ok   ${label}`);
};

// Un involucro VERO: comincia con U+0001, il carattere di controllo che un
// utente non puo' digitare. Scritto come escape, mai come carattere letterale.
const INVOLUCRO = "\u0001fvenc1:b3mMiOFBjOiRn4vD:ZyXprbJ1+zefQQ==";
// La stessa stringa SENZA il carattere di controllo: e' testo che un utente
// puo' aver scritto davvero, e non va scambiata per un cifrato.
const FINTO = "fvenc1:b3mMiOFBjOiRn4vD:ZyXprbJ1+zefQQ==";

// -- 1. Il dizionario vince sempre -------------------------------------------
eq("1 con l'etichetta si usa l'etichetta",
   sharedDisplayName(INVOLUCRO, "Spesa alimentare"), "Spesa alimentare");
eq("1b l'etichetta vince anche su un nome gia' leggibile",
   sharedDisplayName("Vecchio nome", "Nuovo nome"), "Nuovo nome");

// -- 2. Gruppo mai cifrato: il nome grezzo e' buono --------------------------
eq("2 senza etichetta e in chiaro passa",
   sharedDisplayName("Ristorante", undefined), "Ristorante");
eq("2b null vale come assente", sharedDisplayName("Ristorante", null), "Ristorante");

// -- 3. 🔴 IL CASO CHE HA PRODOTTO IL DIFETTO --------------------------------
eq("3 senza etichetta e cifrato NON si restituisce l'involucro",
   sharedDisplayName(INVOLUCRO, undefined), null);
eq("3b etichetta vuota vale come assente",
   sharedDisplayName(INVOLUCRO, ""), null);

// -- 4. Nessuna combinazione restituisce un involucro ------------------------
for (const nome of [INVOLUCRO, "Casa", ""]) {
  for (const etichetta of [undefined, null, "", "Etichetta"]) {
    const r = sharedDisplayName(nome, etichetta);
    if (r !== null && r.indexOf("\u0001fvenc1:") !== -1) {
      failures++;
      console.error(`FAIL 4 involucro restituito per ${JSON.stringify([nome, etichetta])}`);
    }
  }
}
console.log("ok   4 nessuna combinazione restituisce un involucro");

// -- 5. Un testo che SEMBRA un involucro ma non lo e' ------------------------
// Senza il carattere di controllo e' testo normale: nasconderlo dietro un
// segnaposto vorrebbe dire non mostrare a qualcuno il nome che ha scelto.
eq("5 «fvenc1:» digitato a mano resta visibile",
   sharedDisplayName(FINTO, undefined), FINTO);

// -- 6. Il nome vuoto resta vuoto --------------------------------------------
// Una stringa vuota non e' cifrata: e' un nome vuoto. Se tornasse null,
// un'entita' senza nome diventerebbe «Categoria condivisa» anche in un gruppo
// dove i nomi si leggono benissimo.
eq("6 la stringa vuota non diventa un segnaposto",
   sharedDisplayName("", undefined), "");

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
