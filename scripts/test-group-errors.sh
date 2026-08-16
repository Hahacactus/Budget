#!/bin/sh
# =============================================================================
# test-group-errors.sh — codice scaduto, codice sbagliato, o niente rete?
# =============================================================================
# Tre problemi con tre rimedi OPPOSTI: farsene mandare uno nuovo, ricontrollare
# quello che si e' digitato, riprovare con la rete. Sbagliare la frase non
# rompe niente e non lascia nessuna traccia — manda solo la persona a fare la
# cosa inutile, e i gruppi sono l'unica parte dell'app che offline non va.
#
# Uso: sh scripts/test-group-errors.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-ge-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
# ⚠️ `paths` non si passa da riga di comando (TS6064), quindi serve un
# tsconfig usa-e-getta. E tsc NON riscrive i path nel JS emesso: l'alias
# `@/lib/auth-errors` resta nel `require`, e si rimappa dopo con sed.
cat > "$OUT/tsconfig.json" <<JSON
{
  "compilerOptions": {
    "module": "commonjs", "target": "es2022", "moduleResolution": "node",
    "esModuleInterop": true, "skipLibCheck": true,
    "outDir": "$OUT", "rootDir": "$PWD/src/lib",
    "baseUrl": "$PWD", "paths": { "@/*": ["src/*"] }
  },
  "files": ["$PWD/src/lib/groups/group-errors.ts", "$PWD/src/lib/auth-errors.ts"]
}
JSON
node_modules/.bin/tsc -p "$OUT/tsconfig.json"
sed -i '' 's#require("@/lib/auth-errors")#require("../auth-errors.js")#' \
  "$OUT/groups/group-errors.js"

cat > "$OUT/run.cjs" <<'JS'
const { codeForGroupError, groupErrorKey } = require("./groups/group-errors.js");

let failures = 0;
const eq = (label, got, want) => {
  if (got !== want) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};

// --- 1. I tre messaggi delle funzioni SQL -----------------------------------
// Sono stringhe NOSTRE (supabase_group_invite_expiry.sql): se cambiano li',
// questi tre falliscono ed e' esattamente lo scopo.
eq("1 scaduto", codeForGroupError(new Error("invite code expired")), "expired");
eq("1 inesistente", codeForGroupError(new Error("invalid invite code")), "invalidcode");
eq("1 non proprietario",
   codeForGroupError(new Error("only the owner can regenerate the invite")), "notowner");
eq("1 non autenticato", codeForGroupError(new Error("not authenticated")), "notauth");

// --- 2. 🔴 «Scaduto» NON deve diventare «non valido» -------------------------
// Contengono tutti e due la parola «invite» e il controllo del piu' generico
// veniva prima: bastava invertire due righe per mandare chi ha un codice
// scaduto a ricontrollare la digitazione all'infinito.
eq("2 scaduto non e' 'codice sbagliato'",
   codeForGroupError(new Error("invite code expired")) === "invalidcode", false);

// --- 2b. 🔴 La chiave che non e' ancora arrivata NON e' un guasto ------------
// Cadeva in "generic" -> «non e' riuscito, riprova»: e riprovare non puo'
// funzionare, perche' la chiave la incarta un ALTRO membro quando apre l'app.
{
  const e = new Error("La chiave del gruppo non e' ancora arrivata su questo dispositivo");
  e.name = "GroupKeyPendingError";
  eq("2b chiave in attesa", codeForGroupError(e), "keypending");
  eq("2b e non 'generic'", codeForGroupError(e) === "generic", false);
  // Vale anche col telefono senza rete: il problema resta quello, non la linea.
  eq("2b vince sulla rete assente", codeForGroupError(e, true), "keypending");
}

// --- 3. La rete assente, da ogni piattaforma --------------------------------
for (const [nome, testo] of Object.entries({
  ios: "Load failed",
  android: "Failed to fetch",
  node: "fetch failed",
  sistema: "The Internet connection appears to be offline.",
})) {
  eq(`3 ${nome}`, codeForGroupError(new Error(testo)), "offline");
}
{
  // Il segnale buono e' il NOME: vale anche con un testo che non dice niente.
  const e = new Error("qualcosa");
  e.name = "AuthRetryableFetchError";
  eq("3 dal nome dell'errore", codeForGroupError(e), "offline");
}

// --- 4. 🔴 `offline` e' l'ULTIMA spiegazione, mai la prima -------------------
// Se il server HA risposto, vince cio' che ha detto: un codice scaduto provato
// mentre la rete sfarfalla resta «scaduto», sennò si riprova lo stesso codice
// morto convinti che sia colpa della linea.
eq("4 il server ha risposto: vince lui",
   codeForGroupError(new Error("invite code expired"), true), "expired");
eq("4 e vale anche per 'non valido'",
   codeForGroupError(new Error("invalid invite code"), true), "invalidcode");
eq("4 messaggio muto + offline -> offline",
   codeForGroupError(new Error("boom"), true), "offline");
eq("4 messaggio muto senza offline -> generic",
   codeForGroupError(new Error("boom"), false), "generic");

// --- 5. Qualunque forma arrivi dal catch ------------------------------------
eq("5 stringa", codeForGroupError("invite code expired"), "expired");
eq("5 oggetto nudo", codeForGroupError({ message: "invalid invite code" }), "invalidcode");
eq("5 null", codeForGroupError(null), "generic");
eq("5 undefined", codeForGroupError(undefined), "generic");
eq("5 numero", codeForGroupError(42), "generic");

// --- 6. Maiuscole e contorno ------------------------------------------------
// PostgREST puo' impacchettare il testo: si cerca dentro, non si confronta.
eq("6 maiuscole", codeForGroupError(new Error("Invite Code Expired")), "expired");
eq("6 con contorno",
   codeForGroupError(new Error('P0001: invite code expired (fv_join_group)')), "expired");

// --- 7. La chiave i18n ------------------------------------------------------
eq("7 chiave", groupErrorKey("expired"), "sharing.err.expired");

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
