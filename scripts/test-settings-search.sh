#!/bin/sh
# =============================================================================
# test-settings-search.sh — la lente delle Impostazioni.
# =============================================================================
# Una ricerca in un menu fallisce in modo silenzioso: non dà errore, dà zero
# risultati, e l'utente conclude che l'impostazione non esiste. Le asserzioni
# qui sotto sono scritte come le scriverebbe qualcuno che cerca DAVVERO — con
# la parola sbagliata, in inglese, con un refuso, senza accenti.
#
# Uso: sh scripts/test-settings-search.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-ssearch-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/settings/search.ts

cat > "$OUT/run.cjs" <<'JS'
const { searchSettings, normalize } = require("./search.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) { failures++; console.error(`FAIL ${label}: ${a} != ${b}`); }
  else console.log(`ok   ${label}`);
};
const ok = (label, cond) => eq(label, !!cond, true);

// Un registro realistico, con gli stessi sinonimi che useremo nell'app.
const VOCI = [
  { sectionId: "aspetto", title: "Aspetto", sectionTitle: "Aspetto",
    keywords: ["tema", "scuro", "chiaro", "theme", "dark", "light", "colori"],
    description: "Tema chiaro o scuro" },
  { sectionId: "aspetto", title: "Lingua", sectionTitle: "Aspetto",
    keywords: ["language", "italiano", "inglese", "english"] },
  { sectionId: "aspetto", title: "Valuta", sectionTitle: "Aspetto",
    keywords: ["euro", "eur", "dollaro", "currency", "simbolo", "soldi"] },
  { sectionId: "notifiche", title: "Notifiche", sectionTitle: "Notifiche",
    keywords: ["avvisi", "promemoria", "notifications", "budget", "ricorrenti"] },
  { sectionId: "sicurezza", title: "Codice di recupero", sectionTitle: "Sicurezza",
    keywords: ["recovery code", "password dimenticata", "emergenza"] },
  { sectionId: "sicurezza", title: "Blocco con Face ID", sectionTitle: "Sicurezza",
    keywords: ["biometrico", "impronta", "face id", "touch id", "app lock"] },
  { sectionId: "sicurezza", title: "Cambia password", sectionTitle: "Sicurezza",
    keywords: ["password", "cambio password", "change password"] },
  { sectionId: "dati", title: "Esporta in Excel", sectionTitle: "Dati",
    keywords: ["export", "excel", "xlsx", "backup", "scarica"] },
  { sectionId: "account", title: "Elimina account", sectionTitle: "Account",
    keywords: ["cancella account", "delete account", "chiudi account"],
    description: "Elimina definitivamente l'account e tutti i dati" },
  { sectionId: "account", title: "Esci", sectionTitle: "Account",
    keywords: ["logout", "sign out", "disconnetti"] },
];
const primi = (q, n = 1) => searchSettings(VOCI, q).slice(0, n).map((h) => h.title);

// -- 1. La parola che usa l'utente, non la nostra ----------------------------
{
  eq("1 euro -> Valuta", primi("euro"), ["Valuta"]);
  eq("1 soldi -> Valuta", primi("soldi"), ["Valuta"]);
  eq("1 impronta -> Face ID", primi("impronta"), ["Blocco con Face ID"]);
  eq("1 logout -> Esci", primi("logout"), ["Esci"]);
  eq("1 backup -> Esporta", primi("backup"), ["Esporta in Excel"]);
}

// -- 2. Inglese anche con l'app in italiano ----------------------------------
// Chi ha sempre usato telefoni in inglese digita «dark», non «scuro».
{
  eq("2 dark -> Aspetto", primi("dark"), ["Aspetto"]);
  eq("2 currency -> Valuta", primi("currency"), ["Valuta"]);
  eq("2 language -> Lingua", primi("language"), ["Lingua"]);
}

// -- 3. Refusi ---------------------------------------------------------------
{
  eq("3 notifche -> Notifiche", primi("notifche"), ["Notifiche"]);
  eq("3 lettere invertite: lingau -> Lingua", primi("lingau"), ["Lingua"]);
  eq("3 e valtua -> Valuta", primi("valtua"), ["Valuta"]);
  eq("3 passwrod -> Cambia password", primi("passwrod"), ["Cambia password"]);
}

// -- 4. Accenti e maiuscole non contano --------------------------------------
{
  eq("4 con accento", primi("língua"), ["Lingua"]);
  eq("4 maiuscolo", primi("VALUTA"), ["Valuta"]);
  eq("4 normalize toglie i segni", normalize("Però, così"), "pero cosi");
}

// -- 5. 🔴 Tutte le parole devono trovare qualcosa ---------------------------
// «codice recupero» non deve restituire ogni voce che contiene «codice», e
// soprattutto non deve restituire mezzo menu.
{
  const r = searchSettings(VOCI, "codice recupero");
  eq("5 un solo risultato", r.length, 1);
  eq("5 ed e' quello giusto", r[0].title, "Codice di recupero");
}
{
  const r = searchSettings(VOCI, "cambia password");
  eq("5 due parole, la voce giusta in testa", r[0].title, "Cambia password");
}

// -- 6. Nessun risultato quando davvero non c'e' -----------------------------
// Una lente che risponde sempre qualcosa e' peggio di una che ammette il vuoto.
{
  eq("6 parola estranea", searchSettings(VOCI, "criptovalute").length, 0);
  eq("6 stringa vuota", searchSettings(VOCI, "").length, 0);
  eq("6 solo spazi", searchSettings(VOCI, "   ").length, 0);
}

// -- 7. Il titolo esatto batte il sinonimo -----------------------------------
// «budget» e' un sinonimo di Notifiche (avvisi di budget) ma se un giorno
// esistesse una voce chiamata Budget dovrebbe vincere lei.
{
  const conBudget = [...VOCI, { sectionId: "budget", title: "Budget",
    sectionTitle: "Dati", keywords: [] }];
  eq("7 vince il titolo esatto",
     searchSettings(conBudget, "budget")[0].title, "Budget");
}

// -- 8. Si trova anche cio' che la sezione chiama in un altro modo -----------
// «elimina account» sta sotto una sezione che non contiene quelle parole.
{
  eq("8 elimina account", primi("elimina account"), ["Elimina account"]);
  eq("8 cancella account", primi("cancella account"), ["Elimina account"]);
  eq("8 delete account", primi("delete account"), ["Elimina account"]);
}

// -- 9. Il prefisso basta: si cerca mentre si digita -------------------------
{
  eq("9 not", primi("not"), ["Notifiche"]);
  eq("9 val", primi("val"), ["Valuta"]);
  eq("9 esp", primi("esp"), ["Esporta in Excel"]);
}

// -- 10. ⚠️ Le parole corte NON si perdonano ---------------------------------
// A quattro lettere una lettera di differenza cambia la parola: perdonarla
// riempirebbe i risultati di voci che non c'entrano niente.
{
  eq("10 'casa' non diventa 'cosa' ne' altro",
     searchSettings(VOCI, "casa").length, 0);
}

// -- 11. L'ordine e' stabile fra una digitazione e l'altra -------------------
// A pari punteggio decide l'ordine del registro, non l'ordine di iterazione:
// dei risultati che si riordinano da soli mentre scrivi sono inusabili.
{
  const a = searchSettings(VOCI, "account").map((h) => h.title);
  const b = searchSettings(VOCI, "account").map((h) => h.title);
  eq("11 due ricerche uguali danno lo stesso ordine", a, b);
  ok("11 e i risultati ci sono", a.length >= 2);
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
