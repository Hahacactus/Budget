#!/bin/sh
# =============================================================================
# test-password-change.sh — l'ordine dei passi quando si cambia password
# =============================================================================
# Cambiare password tocca due sistemi che non condividono una transazione: gli
# involucri delle chiavi e la password d'accesso. Se il secondo passo fallisce
# e il primo non viene annullato, gli involucri restano chiusi con una password
# che nessuno userà mai — e i dati diventano illeggibili su ogni dispositivo
# nuovo. Non c'è messaggio d'errore che rimedi.
#
# Qui si prova esattamente quello, senza cambiare la password di un account
# vero: i tre passi sono finti e si può decidere quale fallisce.
#
# Uso: sh scripts/test-password-change.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-pc-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/storage/password-change.ts

cat > "$OUT/run.cjs" <<'JS'
const { runPasswordChange } = require("./password-change.js");

let failures = 0;
const eq = (label, got, want) => {
  const ok = got === want;
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : `  (atteso ${want}, ottenuto ${got})`}`);
};

/** Un finto insieme di passi che registra cosa è stato chiamato. */
function steps({ rewrapThrows = false, hasKeys = true, setOk = true, restoreThrows = false } = {}) {
  const log = [];
  return {
    log,
    rewrap: async () => {
      log.push("rewrap");
      if (rewrapThrows) throw new Error("vecchia password sbagliata");
      return hasKeys ? { wrapped_dek: "vecchio" } : null;
    },
    setPassword: async () => {
      log.push("setPassword");
      return setOk;
    },
    restore: async (prev) => {
      log.push(`restore:${prev.wrapped_dek}`);
      if (restoreThrows) throw new Error("rete assente");
    },
  };
}

(async () => {
  // --- il caso normale -------------------------------------------------------
  {
    const s = steps();
    eq("tutto bene → ok", await runPasswordChange(s, "vecchia", "nuova"), "ok");
    eq("  gli involucri PRIMA della password", s.log.join(","), "rewrap,setPassword");
    eq("  niente ripristino se è andata", s.log.includes("restore:vecchio"), false);
  }

  // --- vecchia password sbagliata -------------------------------------------
  {
    const s = steps({ rewrapThrows: true });
    eq("vecchia sbagliata → wrong-old", await runPasswordChange(s, "sbagliata", "nuova"), "wrong-old");
    // Il punto: la password NON viene toccata. Se venisse cambiata comunque,
    // l'utente si ritroverebbe credenziali nuove e chiavi vecchie.
    eq("  la password non si tocca", s.log.join(","), "rewrap");
  }

  // --- il caso che questo file esiste per coprire ---------------------------
  {
    const s = steps({ setOk: false });
    eq("cambio rifiutato → failed", await runPasswordChange(s, "vecchia", "nuova"), "failed");
    eq("  gli involucri tornano indietro", s.log.join(","), "rewrap,setPassword,restore:vecchio");
  }

  // --- account senza chiavi: non c'è niente da annullare --------------------
  {
    const s = steps({ hasKeys: false, setOk: false });
    eq("senza chiavi → failed", await runPasswordChange(s, "vecchia", "nuova"), "failed");
    eq("  nessun ripristino inventato", s.log.join(","), "rewrap,setPassword");
  }
  {
    const s = steps({ hasKeys: false });
    eq("senza chiavi e cambio riuscito → ok", await runPasswordChange(s, "vecchia", "nuova"), "ok");
  }

  // --- doppio guasto: il ripristino stesso fallisce -------------------------
  // Non deve propagare: chi chiama deve poter mostrare "non riuscito" invece
  // di un'eccezione che sale fino alla schermata bianca.
  {
    const s = steps({ setOk: false, restoreThrows: true });
    eq("ripristino fallito → failed, senza eccezioni", await runPasswordChange(s, "vecchia", "nuova"), "failed");
    eq("  ci ha comunque provato", s.log.join(","), "rewrap,setPassword,restore:vecchio");
  }

  console.log(failures === 0 ? "\ntutti ok" : `\n${failures} FALLITI`);
  process.exit(failures === 0 ? 0 : 1);
})();
JS

node "$OUT/run.cjs"
