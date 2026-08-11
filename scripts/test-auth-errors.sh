#!/bin/sh
# =============================================================================
# test-auth-errors.sh — la frase giusta davanti al problema giusto.
# =============================================================================
# Qui un difetto non rompe niente: il codice gira, e l'utente legge una
# spiegazione sbagliata e va per la strada sbagliata. Chi e' in aereo si
# convince di aver sbagliato password; chi ha davvero sbagliato password si
# convince di essere in aereo. Nessun errore in console, in nessuno dei due
# casi.
#
# Uso: sh scripts/test-auth-errors.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-ae-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" src/lib/auth-errors.ts

cat > "$OUT/run.cjs" <<'JS'
const { codeForSupabaseError, looksLikeNetworkError } = require("./auth-errors.js");

let failures = 0;
const eq = (label, got, want) => {
  if (got !== want) {
    failures++;
    console.error(`FAIL ${label}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`);
  } else console.log(`ok   ${label}`);
};

// --- 0. Il segnale BUONO: il nome dell'errore, non il suo testo --------------
// ⚠️ La prima versione di questo file riconosceva la rete assente solo dal
// testo, che pero' lo scrive il WebView: cambia fra iOS, Android e web, e in
// certe condizioni non e' nemmeno in inglese. supabase-js invece marca
// `AuthRetryableFetchError` ogni richiesta che non ha ottenuto risposta, e con
// `status 0` non e' nemmeno partita dal dispositivo. Quello e' identico
// ovunque.
const retryable = (message, status = 0) => ({
  name: "AuthRetryableFetchError",
  message,
  status,
});
eq(
  "nome dell'errore: basta lui",
  codeForSupabaseError(retryable("qualunque cosa in qualunque lingua")),
  "offline"
);
eq(
  "anche con un testo che non dice niente",
  codeForSupabaseError(retryable("")),
  "offline"
);
eq(
  "iOS, testo di sistema",
  codeForSupabaseError(retryable("The Internet connection appears to be offline.")),
  "offline"
);
// Un 503 e' un'altra cosa: il server ha risposto, e c'e' arrivata la risposta.
// Dire "sei senza connessione" a chi la connessione ce l'ha lo manda a
// controllare il wifi per un problema che non e' suo.
eq(
  "il servizio giu' NON e' essere offline",
  codeForSupabaseError(retryable("Service Unavailable", 503)),
  "generic"
);

// --- 1. La rete assente si riconosce anche dal messaggio (rete di riserva) ---
// I testi cambiano da piattaforma a piattaforma: WebKit dice "Load failed",
// Chromium "Failed to fetch", Node "fetch failed". Fidarsi di uno solo
// significa che sulle altre l'utente ricade nel messaggio generico.
eq("Chromium/Android", codeForSupabaseError("TypeError: Failed to fetch"), "offline");
eq("WebKit/iOS", codeForSupabaseError("Load failed"), "offline");
eq("Node", codeForSupabaseError("fetch failed"), "offline");
eq("React Native", codeForSupabaseError("Network request failed"), "offline");
eq("generico di rete", codeForSupabaseError("NetworkError when attempting to fetch"), "offline");
eq("riconoscitore diretto", looksLikeNetworkError("load failed"), true);
eq("non tutto e' rete", looksLikeNetworkError("Invalid login credentials"), false);

// --- 2. `offline` e' l'ULTIMA spiegazione, non la prima ----------------------
// ⚠️ Questo e' il punto del file. Se il server HA risposto, quello che ha detto
// vale piu' dell'interruttore di sistema: `navigator.onLine` puo' diventare
// falso un istante dopo una risposta arrivata benissimo. Con la precedenza
// invertita, una password sbagliata digitata mentre la rete sfarfalla
// diventerebbe «sei senza connessione», e l'utente riproverebbe la stessa
// password all'infinito senza sapere che e' quella il problema.
eq(
  "il server ha parlato: vince lui",
  codeForSupabaseError("Invalid login credentials", true),
  "invalid"
);
eq(
  "email non confermata, anche da offline",
  codeForSupabaseError("Email not confirmed", true),
  "unconfirmed"
);
eq(
  "messaggio incomprensibile + niente rete = offline",
  codeForSupabaseError("boom", true),
  "offline"
);
eq(
  "messaggio incomprensibile con la rete = generico",
  codeForSupabaseError("boom", false),
  "generic"
);
eq("offline non e' il default", codeForSupabaseError("boom"), "generic");

// --- 3. I due limiti di frequenza NON sono la stessa cosa --------------------
// «email rate limit» e' il tetto di invio dell'SMTP del progetto: l'utente non
// ha sbagliato niente e riprovare fra un minuto non serve. Confonderlo col
// limite dei tentativi significa dare la colpa a chi non ce l'ha. Verificato
// nei log auth: le password sbagliate rispondono 400, i 429 sono l'SMTP.
eq(
  "tetto delle email",
  codeForSupabaseError("email rate limit exceeded"),
  "emailratelimit"
);
eq(
  "tetto delle email, nome in codice",
  codeForSupabaseError("over_email_send_rate_limit"),
  "emailratelimit"
);
eq(
  "tetto dei tentativi",
  codeForSupabaseError("Request rate limit reached"),
  "ratelimit"
);
eq("troppi tentativi", codeForSupabaseError("Too many requests"), "ratelimit");

// --- 4. Il resto della mappa -------------------------------------------------
eq("credenziali", codeForSupabaseError("Invalid login credentials"), "invalid");
eq("gia' registrata", codeForSupabaseError("User already registered"), "exists");
eq("troppo corta", codeForSupabaseError("Password should be at least 8 characters"), "weak");
eq("maiuscole indifferenti", codeForSupabaseError("INVALID LOGIN CREDENTIALS"), "invalid");

console.log(failures ? `\n${failures} asserzioni fallite` : "\nTutto a posto");
process.exit(failures ? 1 : 0);
JS

cd "$OUT" && node run.cjs
