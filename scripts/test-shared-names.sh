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
const { sharedDisplayName, namedForPicking } = require("./js/src/lib/groups/shared-names.js");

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
  for (const etichetta of [undefined, null, "", "Etichetta", INVOLUCRO]) {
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

// -- 6. Il nome vuoto: la categoria creata da un co-membro --------------------
// Chi crea una categoria nei dati di un altro non ha la sua chiave: la riga
// nasce senza nome e il nome sta nel dizionario, finché il proprietario non la
// adotta. Con l'etichetta si legge; senza, una riga bianca non direbbe cosa è.
eq("6 nome vuoto con etichetta → l'etichetta",
   sharedDisplayName("", "Palestra"), "Palestra");
eq("6b nome vuoto senza etichetta → segnaposto, non una riga bianca",
   sharedDisplayName("", undefined), null);

// -- 7. Un'etichetta che è a sua volta un involucro non vale ----------------
// Un nome chiuso due volte, decifrato una, resta un involucro: pubblicato così,
// il dizionario lo servirebbe come se fosse un nome.
eq("7 etichetta cifrata e nome cifrato → segnaposto",
   sharedDisplayName(INVOLUCRO, INVOLUCRO), null);
eq("7b etichetta cifrata e nome in chiaro → il nome",
   sharedDisplayName("Casa", INVOLUCRO), "Casa");

// -- 8. 🔴 Il modulo del movimento sul conto di un altro membro --------------
// Il 22 settembre l'elenco delle categorie mostrava 14 involucri su 23: il
// dizionario aveva solo le categorie già usate. Da un elenco si sceglie, quindi
// chi non ha nome resta fuori — e si conta, per dire che arriva.
{
  const cats = [
    { id: "a", name: INVOLUCRO, kind: "expense" },
    { id: "b", name: INVOLUCRO, kind: "expense" },
    { id: "c", name: "Casa", kind: "expense" },
    { id: "d", name: INVOLUCRO, kind: "expense" },
  ];
  const labels = new Map([
    ["category:a", "Spesa alimentare"],
    ["category:d", INVOLUCRO],
    ["vendor:b", "Esselunga"],
  ]);
  const r = namedForPicking("category", cats, labels);
  eq("8 restano solo le categorie con un nome", r.named.map((c) => c.name),
     ["Spesa alimentare", "Casa"]);
  eq("8b le altre si contano", r.unnamed, 2);
  eq("8c un'etichetta di un altro tipo non vale", r.named.some((c) => c.id === "b"), false);
  eq("8d il resto della riga non cambia", r.named[0], { id: "a", name: "Spesa alimentare", kind: "expense" });
  eq("8e l'elenco di partenza non si tocca", cats[0].name, INVOLUCRO);
  eq("8f nessun involucro nell'elenco",
     r.named.some((c) => c.name.indexOf("\u0001fvenc1:") !== -1), false);
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
