#!/bin/sh
# =============================================================================
# test-boot-trace.sh — riconoscere una morte da un'uscita normale.
# =============================================================================
# Sbagliare qui ha due facce, entrambe brutte: gridare al lupo a ogni avvio
# (e allora nessuno legge piu' il rapporto), o non accorgersi del crash (e
# allora lo strumento non serve a niente).
#
# Uso: sh scripts/test-boot-trace.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-bt-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" src/lib/boot-trace.ts

cat > "$OUT/run.cjs" <<'JS'
// Finto localStorage: il modulo non deve sapere di girare fuori da un browser.
const store = new Map();
global.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const {
  takeCrashedTrace, startBootTrace, markBoot, bootSucceeded, clearBootTrace,
} = require("./boot-trace.js");

let failures = 0;
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failures++; console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};

// --- 1. Primo avvio in assoluto: niente da segnalare ------------------------
clearBootTrace();
eq("nessuna traccia = nessun rapporto", takeCrashedTrace(), null);

// --- 2. Avvio riuscito: niente da segnalare ---------------------------------
startBootTrace();
markBoot("avvio");
markBoot("dati:caricamento");
markBoot("pronto");
bootSucceeded();
eq("avvio riuscito = nessun rapporto", takeCrashedTrace(), null);

// --- 3. Morte a meta': si riconosce e si dice DOVE ---------------------------
clearBootTrace();
startBootTrace();
markBoot("avvio");
markBoot("authgate:sessione");
markBoot("keychain:lettura");
// ...qui il processo muore: nessun bootSucceeded()
const crash = takeCrashedTrace();
eq("la morte viene riconosciuta", crash !== null, true);
eq("l'ultimo passo e' quello che l'ha fermata",
   crash.steps[crash.steps.length - 1], "keychain:lettura");
eq("e c'e' tutto il percorso", crash.steps,
   ["avvio", "authgate:sessione", "keychain:lettura"]);

// --- 4. Restare sul login NON e' un crash -----------------------------------
// Chi apre l'app, non accede e la chiude lascia una traccia incompleta identica
// a quella di una morte. Confonderle farebbe comparire il rapporto a ogni avvio
// e nessuno lo leggerebbe piu'.
clearBootTrace();
startBootTrace();
markBoot("avvio");
markBoot("login:pronto");
eq("fermarsi sul login non e' una morte", takeCrashedTrace(), null);

// --- 5. Ma ripartire DAL login e morire, si ---------------------------------
clearBootTrace();
startBootTrace();
markBoot("avvio");
markBoot("login:pronto");
markBoot("accesso:chiavi");
const dopoLogin = takeCrashedTrace();
eq("morire dopo l'accesso e' una morte", dopoLogin !== null, true);
eq("e si vede dove", dopoLogin.steps[dopoLogin.steps.length - 1], "accesso:chiavi");

// --- 6. Passi ripetuti non sporcano l'elenco --------------------------------
// React monta due volte in sviluppo: senza deduplica il rapporto diventerebbe
// illeggibile proprio quando serve leggerlo a occhio.
clearBootTrace();
startBootTrace();
markBoot("avvio");
markBoot("avvio");
markBoot("avvio");
markBoot("dati:caricamento");
eq("niente doppioni consecutivi", takeCrashedTrace().steps, ["avvio", "dati:caricamento"]);

// --- 7. Non si scrive nulla senza una traccia aperta ------------------------
clearBootTrace();
markBoot("fuori-tempo");
eq("un passo senza traccia aperta si ignora", takeCrashedTrace(), null);

// --- 8. Il rapporto non contiene dati dell'utente ---------------------------
// Questa schermata e' fatta per essere fotografata e mandata: puo' contenere
// solo nomi di passaggi.
clearBootTrace();
startBootTrace();
markBoot("avvio");
markBoot("dati:caricamento");
const t = takeCrashedTrace();
eq("solo passi, nessun valore", Object.keys(t).sort(), ["ok", "startedAt", "steps"]);
eq("i passi sono stringhe brevi", t.steps.every((s) => typeof s === "string" && s.length < 60), true);

console.log(failures ? `\n${failures} asserzioni fallite` : "\nTutto a posto");
process.exit(failures ? 1 : 0);
JS

cd "$OUT" && node run.cjs
