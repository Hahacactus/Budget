#!/bin/sh
# =============================================================================
# test-username.sh — regole del nome utente.
# =============================================================================
# Tre requisiti dichiarati dal committente, e ognuno ha un modo silenzioso di
# fallire:
#
#   - «non possano esistere nomi uguali» → due nomi che a occhio sono lo stesso
#     ma per il database sono diversi. Il vincolo c'è e non serve a niente.
#   - «non troppo lunghi» → un nome che nel gruppo condiviso viene tagliato a
#     metà, cioè non fa riconoscere nessuno.
#   - «non devono poter essere volgari» → e il rovescio, che fa più danni:
#     bloccare «Cazzaniga», che è un cognome di persone vere.
#
# Uso: sh scripts/test-username.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-uname-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/profile/username.ts

cat > "$OUT/run.cjs" <<'JS'
const { validateUsername, normalizeUsername, USERNAME_MAX } =
  require("./username.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) { failures++; console.error(`FAIL ${label}: ${a} != ${b}`); }
  else console.log(`ok   ${label}`);
};
const ok = (label, cond) => eq(label, !!cond, true);
const problema = (s) => validateUsername(s).problem ?? null;

// -- 1. Nomi normali passano ------------------------------------------------
{
  ok("1 Lorenzo F.", validateUsername("Lorenzo F.").ok);
  ok("1 anna", validateUsername("anna").ok);
  ok("1 Maria Chiara", validateUsername("Maria Chiara").ok);
  ok("1 accenti", validateUsername("Niccolò").ok);
  ok("1 cifre nel nome", validateUsername("Anna90").ok);
  ok("1 underscore", validateUsername("mario_rossi").ok);
  ok("1 non latino", validateUsername("Ελένη").ok);
}

// -- 2. 🔴 Nomi diversi a occhio uguale = stessa chiave ----------------------
// È tutto il senso del vincolo di unicità: se questi non collidono, il vincolo
// c'è ma non impedisce niente.
{
  const k = (s) => normalizeUsername(s);
  eq("2 maiuscole", k("Lorenzo F"), k("lorenzo f"));
  eq("2 spazi doppi", k("Lorenzo  F"), k("Lorenzo F"));
  eq("2 spazi ai bordi", k("  Lorenzo F  "), k("Lorenzo F"));
  eq("2 punto finale", k("Lorenzo F."), k("Lorenzo F"));
  eq("2 accento", k("Lorènzo"), k("Lorenzo"));
  eq("2 apostrofo", k("D'Angelo"), k("DAngelo"));
}

// -- 3. …ma nomi davvero diversi restano diversi -----------------------------
// Normalizzare troppo è l'errore opposto: rifiuterebbe nomi legittimi dicendo
// che sono già presi.
{
  const k = (s) => normalizeUsername(s);
  ok("3 lo spazio distingue", k("Lorenzo F") !== k("LorenzoF"));
  ok("3 le cifre distinguono", k("Anna1") !== k("Annal"));
  ok("3 nomi diversi", k("Marco") !== k("Marca"));
}

// -- 4. Lunghezza ------------------------------------------------------------
{
  eq("4 una lettera e' troppo poco", problema("a"), "tooShort");
  ok("4 due bastano", validateUsername("Al").ok);
  ok("4 venti vanno", validateUsername("a".repeat(USERNAME_MAX)).ok);
  eq("4 ventuno no", problema("a".repeat(USERNAME_MAX + 1)), "tooLong");
  // Gli spazi in eccesso si tolgono PRIMA di contare, sennò un nome buono
  // verrebbe rifiutato per colpa di un doppio spazio.
  ok("4 spazi non contano", validateUsername("  Lorenzo F  ").ok);
  eq("4 e il salvato e' ripulito",
     validateUsername("  Lorenzo   F  ").value, "Lorenzo F");
}

// -- 5. Caratteri ammessi ----------------------------------------------------
{
  eq("5 niente emoji", problema("Anna 🎉"), "charset");
  eq("5 niente simboli", problema("Anna<script>"), "charset");
  eq("5 niente sole cifre", problema("12345"), "noLetter");
  eq("5 niente vuoto", problema("   "), "empty");
}

// -- 6. Nomi riservati -------------------------------------------------------
{
  eq("6 admin", problema("admin"), "reserved");
  eq("6 BudgetBase", problema("BudgetBase"), "reserved");
  eq("6 Supporto", problema("Supporto"), "reserved");
  eq("6 anche scritto strano", problema("Budget-Base"), "reserved");
  ok("6 ma 'Adminia' e' un nome", validateUsername("Adminia").ok);
}

// -- 7. Volgarita' -----------------------------------------------------------
{
  eq("7 insulto secco", problema("stronzo"), "profanity");
  eq("7 dentro una frase", problema("Anna stronza"), "profanity");
  eq("7 in inglese", problema("fuck you"), "profanity");
  eq("7 con le cifre al posto delle lettere", problema("str0nz0"), "profanity");
  eq("7 spezzato per aggirare", problema("vaffan culo"), "profanity");
  eq("7 slur", problema("nigger"), "profanity");
}

// -- 8. 🔴 …e i falsi positivi, che fanno piu' danni -------------------------
// Una lista di sottostringhe bloccherebbe tutti questi. Sono cognomi, nomi di
// citta' e parole comuni: chi se li vede rifiutare non capisce perche', e non
// ha nemmeno un modo per protestare.
{
  ok("8 Cazzaniga e' un cognome", validateUsername("Cazzaniga").ok);
  ok("8 Merdariu e' un cognome", validateUsername("Merdariu").ok);
  ok("8 Figari e' un cognome", validateUsername("Figari").ok);
  ok("8 Dickinson", validateUsername("Dickinson").ok);
  ok("8 Shitake", validateUsername("Shitake").ok);
  ok("8 Assisi", validateUsername("Assisi").ok);
  ok("8 Scunthorpe", validateUsername("Scunthorpe").ok);
}

// -- 8b. Le parole ambigue: bloccate da sole, ammesse dentro un nome ---------
// «Troia» e «Bastardo» sono insulti E posti veri (un comune del foggiano, una
// frazione umbra) E cognomi. Dire a qualcuno che il suo cognome e' volgare e'
// un danno che ricade sempre su chi non c'entra, quindi si blocca solo la
// parola secca.
{
  eq("8b troia da sola e' bloccata", problema("Troia"), "profanity");
  eq("8b bastardo da solo e' bloccato", problema("bastardo"), "profanity");
  ok("8b ma 'Troia FG' passa", validateUsername("Troia FG").ok);
  ok("8b e 'M. Bastardo' passa", validateUsername("M. Bastardo").ok);
  ok("8b e 'Troiani' passa", validateUsername("Troiani").ok);
}

// -- 9. Il valore salvato e la chiave viaggiano insieme ----------------------
// La UI salva `value`, il database indicizza `key`: se si scollassero, due
// utenti potrebbero prendersi lo stesso nome.
{
  const r = validateUsername("  Lorènzo   F.  ");
  eq("9 value ripulito", r.value, "Lorènzo F.");
  eq("9 key normalizzata", r.key, "lorenzo f");
  eq("9 la key e' quella di normalizeUsername",
     r.key, normalizeUsername(r.value));
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
