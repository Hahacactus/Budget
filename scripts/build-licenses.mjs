// =============================================================================
// build-licenses.mjs — gli avvisi delle licenze open source, in public/licenses.txt
// =============================================================================
// MIT, Apache-2.0, OFL e MPL chiedono che chi distribuisce il programma porti
// con sé il copyright e il testo della licenza. L'app li mostra in
// Impostazioni › Legale › Licenze open source (`settings/legale/licenze`).
//
// Le librerie JavaScript si leggono da node_modules (solo quelle di
// produzione, con le loro dipendenze); i pezzi che non passano da npm (font,
// modelli OCR, librerie native, Rust) sono scritti a mano qui sotto.
//
// Da rilanciare quando cambiano le dipendenze:  node scripts/build-licenses.mjs
// =============================================================================

import { execSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const OFL_URL = "https://openfontlicense.org";

// Ciò che non è in node_modules. Il testo completo delle licenze standard è
// in fondo al file (una copia sola, non una per pacchetto).
const MANUAL = `
────────────────────────────
Componenti non distribuiti tramite npm
────────────────────────────

Plus Jakarta Sans — Copyright 2020 The Plus Jakarta Sans Project Authors.
Fraunces — Copyright 2020 The Fraunces Project Authors.
JetBrains Mono — Copyright 2020 The JetBrains Mono Project Authors.
  Licenza: SIL Open Font License 1.1 (${OFL_URL}), testo completo in fondo.

Tesseract OCR, modelli di lingua «ita» ed «eng» (tesseract-ocr/tessdata,
  distribuiti come @tesseract.js-data) — Copyright Google e contributori.
  Licenza: Apache License 2.0.

Google ML Kit Text Recognition (app Android) — Copyright Google LLC.
  Soggetto ai Termini di servizio delle API di Google e di ML Kit:
  https://developers.google.com/ml-kit/terms

Librerie AndroidX (appcompat, coordinatorlayout, core-splashscreen)
  — Copyright The Android Open Source Project. Licenza: Apache License 2.0.

Tauri 2 e i crate Rust dell'app per computer: l'elenco completo, con gli
  avvisi di ciascuno, è in fondo a questo file nell'app per Windows e Mac
  (scripts/rust-licenses.mjs, alla compilazione).

Codice sorgente dei componenti con licenza MPL-2.0. La MPL chiede che chi
  riceve il programma sappia dove trovarne il sorgente. Nessuno è stato
  modificato: @capgo/capacitor-native-biometric (versione indicata sotto)
  sta su https://github.com/Cap-go/capacitor-native-biometric e su
  https://www.npmjs.com/package/@capgo/capacitor-native-biometric; i crate
  Rust MPL hanno il loro indirizzo accanto al nome. Su richiesta a
  support@budgetbase.it ne inviamo una copia.
`;

const LICENSE_FILE = /^(licen[cs]e|copying|notice)(\.|-|$)/i;

function readLicenseTexts(dir) {
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => LICENSE_FILE.test(f)).sort();
  } catch {
    return "";
  }
  return files
    .map((f) => {
      try {
        return readFileSync(path.join(dir, f), "utf8").trim();
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .join("\n\n");
}

function licenseOf(pkg) {
  if (typeof pkg.license === "string") return pkg.license;
  if (pkg.license?.type) return pkg.license.type;
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => l.type ?? l).join(" OR ");
  return "vedi il testo";
}

const dirs = execSync("npm ls --omit=dev --all --parseable", {
  cwd: root,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
})
  .split("\n")
  .map((s) => s.trim())
  .filter((s) => s && s !== root);

const seen = new Map();
for (const dir of dirs) {
  let pkg;
  try {
    pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
  } catch {
    continue;
  }
  if (!pkg.name || pkg.private) continue;
  const key = `${pkg.name}@${pkg.version}`;
  if (seen.has(key)) continue;
  seen.set(key, {
    name: pkg.name,
    version: pkg.version,
    license: licenseOf(pkg),
    text: readLicenseTexts(dir),
  });
}

const entries = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));

const out = [
  "BudgetBase — Licenze open source",
  "",
  "BudgetBase usa componenti di terzi distribuiti con licenze open source.",
  "Restano dei rispettivi autori; qui sotto, per ciascuno, la licenza e gli",
  "avvisi di copyright che la accompagnano.",
  MANUAL,
  "────────────────────────────",
  `Librerie JavaScript (${entries.length})`,
  "────────────────────────────",
  "",
];
// Molti pacchetti hanno lo STESSO testo (tutti i Radix, tutti i Supabase…):
// un gruppo per testo, con l'elenco dei pacchetti sopra. Il file passa da
// quasi mezzo mega a una frazione, senza perdere un avviso.
const groups = new Map();
for (const e of entries) {
  const key = e.text || `__standard__${e.license}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(e);
}
for (const [key, list] of groups) {
  for (const e of list) out.push(`${e.name} ${e.version} — ${e.license}`);
  out.push(
    "",
    key.startsWith("__standard__")
      ? "Il pacchetto non include un file di licenza: vale il testo standard della licenza indicata, in fondo."
      : key,
    "",
    "· · ·",
    ""
  );
}

// Testi standard per i pacchetti che non portano il proprio file.
const MIT = `MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
const apache = readFileSync(path.join(root, "node_modules", "tesseract.js", "LICENSE.md"), "utf8").trim();
out.push(
  "────────────────────────────",
  "MIT License (testo standard)",
  "────────────────────────────",
  "",
  MIT,
  "",
  "────────────────────────────",
  "Apache License 2.0 (testo completo)",
  "────────────────────────────",
  "",
  apache,
  ""
);

// Testo completo dell'OFL, richiesto per i font inclusi nell'app.
const ofl = readFileSync(path.join(root, "scripts", "OFL-1.1.txt"), "utf8").trim();
out.push(
  "────────────────────────────",
  "SIL Open Font License 1.1 (testo completo)",
  "────────────────────────────",
  "",
  ofl,
  ""
);

writeFileSync(path.join(root, "public", "licenses.txt"), out.join("\n"));
console.log(`public/licenses.txt: ${entries.length} librerie`);
