// =============================================================================
// build-apk.mjs — un comando solo, dal codice all'APK pronto da mandare.
// =============================================================================
// `npm run apk`
//
// Fa i tre passi nell'ordine giusto (saltarne uno è il modo classico di
// provare il codice vecchio credendolo nuovo), poi mette il risultato sul
// Desktop in due forme:
//
//   BudgetBase-<data>.apk      per Drive, cavo, o qualunque cosa
//   BudgetBase-<data>.apk.zip  per WHATSAPP, che gli .apk li rifiuta
//
// ⚠️ WhatsApp blocca gli eseguibili — .apk, .exe, .bat — su tutte le
// piattaforme, per sicurezza. Non è una questione di dimensione: il file non
// parte proprio. Dentro uno zip passa, perché l'estensione non si vede più.
// =============================================================================

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, copyFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DESKTOP = join(homedir(), "Desktop");

// ⚠️ Il `java` di sistema su questo Mac è la VERSIONE 8, e i plugin di
// Capacitor 8 pretendono la 21. Senza questo, Gradle fallisce con errori che
// parlano di versioni di classe e non dicono qual è il vero problema.
// Si prende il primo che esiste: dal 17 settembre Android Studio sta sul disco
// esterno, con le altre app pesanti.
const JBR_CANDIDATES = [
  "/Applications/Android Studio.app/Contents/jbr/Contents/Home",
  "/Volumes/SamsungT9/Applicazioni/Android Studio.app/Contents/jbr/Contents/Home",
];
const JBR = JBR_CANDIDATES.find((p) => existsSync(p)) ?? JBR_CANDIDATES[0];

function step(label, fn) {
  process.stdout.write(`\n▸ ${label}\n`);
  fn();
}

function run(cmd, args, opts = {}) {
  execFileSync(cmd, args, { stdio: "inherit", cwd: ROOT, ...opts });
}

if (!existsSync(JBR)) {
  console.error(
    `\n✗ JDK 21 non trovato in:\n  ${JBR_CANDIDATES.join("\n  ")}\n\n` +
      `  Serve Android Studio installato: il JDK ci viaggia dentro.\n` +
      `  Se sta altrove, aggiungilo a JBR_CANDIDATES in scripts/build-apk.mjs.\n`
  );
  process.exit(1);
}

step("1/3 — bundle web", () => run("npm", ["run", "build:native"]));

step("2/3 — copia dentro il progetto Android", () =>
  run("npx", ["cap", "sync", "android"])
);

step("3/3 — compilazione APK", () =>
  run("./gradlew", ["assembleDebug"], {
    cwd: join(ROOT, "android"),
    env: { ...process.env, JAVA_HOME: JBR },
  })
);

const built = join(
  ROOT,
  "android/app/build/outputs/apk/debug/app-debug.apk"
);
if (!existsSync(built)) {
  console.error("\n✗ APK non prodotto: guarda gli errori qui sopra.");
  process.exit(1);
}

const d = new Date();
const stamp = `${String(d.getDate()).padStart(2, "0")}-${String(
  d.getMonth() + 1
).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(
  d.getMinutes()
).padStart(2, "0")}`;

if (!existsSync(DESKTOP)) mkdirSync(DESKTOP, { recursive: true });
const apk = join(DESKTOP, `BudgetBase-${stamp}.apk`);
copyFileSync(built, apk);

// Lo zip per WhatsApp. `-j` butta via i percorsi: chi lo apre trova l'APK
// e basta, senza cartelle annidate.
const zip = `${apk}.zip`;
run("zip", ["-qj", zip, apk], { cwd: DESKTOP });

const mb = (p) => (statSync(p).size / 1024 / 1024).toFixed(0);
console.log(`
✓ Fatto.

  ${apk}
     ${mb(apk)} MB — per Google Drive, per il cavo, per qualunque cosa

  ${zip}
     ${mb(zip)} MB — per WHATSAPP, che gli .apk li rifiuta

  Chi lo riceve su Android: apre lo zip (l'app File di sistema lo fa),
  tocca l'APK dentro, e alla richiesta consente l'installazione da quella
  fonte. Se compare «App non sicura bloccata» di Play Protect →
  Altri dettagli → Installa comunque.
`);
