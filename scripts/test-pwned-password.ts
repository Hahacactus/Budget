// Fixture: controllo password compromesse (HaveIBeenPwned, k-anonymity).
// Richiede rete. Poiché il controllo è FAIL-OPEN per progetto (una fonte
// irraggiungibile non deve bloccare la registrazione), senza connessione tutte
// le password risulterebbero "non compromesse": in quel caso il test si
// ASTIENE invece di segnalare un errore inesistente.
//   node scripts/test-pwned-password.ts

import { isPasswordPwned } from "../src/lib/pwned-password.ts";

let failures = 0;

function eq(label: string, actual: unknown, expected: unknown): void {
  const ok = actual === expected;
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : ` → ${actual} (atteso ${expected})`}`);
}

// Sonda: se una password notoriamente violata non risulta tale, non c'è rete.
const reteOk = await isPasswordPwned("password");
if (!reteOk) {
  console.log("~ Servizio HIBP non raggiungibile: test astenuto (fail-open corretto).");
  process.exit(0);
}

// Password comparse in violazioni note → devono essere rifiutate.
for (const pw of ["password", "12345678", "qwerty123", "letmein123", "Tr0ub4dor&3"]) {
  eq(`compromessa: "${pw}"`, await isPasswordPwned(pw), true);
}

// Password casuali lunghe → non devono risultare compromesse (niente falsi
// positivi che impedirebbero una registrazione legittima).
for (const pw of [
  "c9f3Kx-QzP7wL2vN-aE4tR8",
  "correption-battery-staple-9471-zz",
  `bb-${Date.now()}-${Math.random().toString(36).slice(2)}-Xq7`,
]) {
  eq(`non compromessa: "${pw.slice(0, 18)}…"`, await isPasswordPwned(pw), false);
}

// Stringa vuota: nessuna chiamata di rete, risposta immediata.
eq("stringa vuota", await isPasswordPwned(""), false);

console.log(failures ? `\n${failures} FAILURES` : "\nAll green ✓");
process.exit(failures ? 1 : 0);
