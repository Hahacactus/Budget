// =============================================================================
// rust-licenses.mjs — gli avvisi dei crate Rust dell'app per computer
// =============================================================================
// L'elenco a mano in build-licenses.mjs diceva solo «in prevalenza MIT o
// Apache-2.0»: non basta, MIT chiede il copyright di OGNI pezzo distribuito.
// Qui `cargo metadata` dà il grafo vero (dipendenze normali, dalla radice) e
// per ogni crate si leggono i file di licenza dal registro di cargo. Il testo
// si aggiunge in coda al licenses.txt che sta per essere impacchettato.
//
// Gira nei workflow Mac e Windows, dopo `build:native` e prima di `tauri
// build` (qui sul Mac non c'è cargo):
//   node scripts/rust-licenses.mjs out/licenses.txt
// Prova senza cargo, con un `cargo metadata` salvato:
//   node scripts/rust-licenses.mjs /tmp/out.txt metadata.json
//
// ponytail: senza --filter-platform l'elenco comprende anche i crate di
// Windows nell'app per Mac e viceversa. Un avviso in più non viola niente.
// =============================================================================

import { execSync } from "node:child_process";
import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [target, fixture] = process.argv.slice(2);
if (!target) {
  console.error("uso: node scripts/rust-licenses.mjs <licenses.txt> [metadata.json]");
  process.exit(1);
}

// fileURLToPath e non `.pathname`: su Windows quello vale «/D:/…».
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const meta = JSON.parse(
  fixture
    ? readFileSync(fixture, "utf8")
    : execSync(
        "cargo metadata --format-version 1 --manifest-path src-tauri/Cargo.toml",
        { cwd: root, encoding: "utf8", maxBuffer: 512 * 1024 * 1024 }
      )
);

const pkgs = new Map(meta.packages.map((p) => [p.id, p]));
const nodes = new Map(meta.resolve.nodes.map((n) => [n.id, n]));
const rootId = meta.resolve.root;

// Solo ciò che finisce nel programma: dipendenze normali (kind null), non
// quelle di sviluppo né quelle che servono solo a compilare (build.rs).
const reached = new Set();
const stack = [rootId];
while (stack.length) {
  const node = nodes.get(stack.pop());
  for (const d of node?.deps ?? []) {
    const normal = (d.dep_kinds ?? [{ kind: null }]).some((k) => k.kind === null);
    if (normal && !reached.has(d.pkg)) {
      reached.add(d.pkg);
      stack.push(d.pkg);
    }
  }
}
reached.delete(rootId);

const LICENSE_FILE = /^(licen[cs]e|copying|notice)/i;
// Il testo dell'Apache 2.0 è identico in centinaia di crate ed è già per
// intero in licenses.txt: si sostituisce con un rimando.
const isApacheText = (t) => /Apache License/.test(t) && /Version 2\.0, January 2004/.test(t);

function licenseTexts(dir) {
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => LICENSE_FILE.test(f)).sort();
  } catch {
    return "";
  }
  return files
    .map((f) => {
      try {
        const t = readFileSync(path.join(dir, f), "utf8").trim();
        return isApacheText(t)
          ? "Apache License 2.0: testo completo più sopra, nelle librerie JavaScript."
          : t;
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .join("\n\n");
}

const crates = [...reached]
  .map((id) => pkgs.get(id))
  .filter(Boolean)
  .sort((a, b) => a.name.localeCompare(b.name));

const groups = new Map();
for (const c of crates) {
  const text =
    licenseTexts(path.dirname(c.manifest_path)) ||
    `Il crate non include un file di licenza: vale il testo standard di ${c.license ?? "licenza non dichiarata"}.`;
  if (!groups.has(text)) groups.set(text, []);
  groups.get(text).push(c);
}

const out = [
  "",
  "────────────────────────────",
  `Crate Rust dell'app per computer (${crates.length})`,
  "────────────────────────────",
  "",
];
for (const [text, list] of groups) {
  for (const c of list) {
    out.push(`${c.name} ${c.version} — ${c.license ?? "licenza non dichiarata"}`);
    // MPL 3.2(a): chi riceve l'eseguibile deve sapere dove trovare il sorgente.
    if (/MPL/.test(c.license ?? "")) {
      out.push(`  Codice sorgente (non modificato): https://crates.io/crates/${c.name}/${c.version}`);
    }
  }
  out.push("", text, "", "");
}

appendFileSync(target, out.join("\n"));
console.log(`rust-licenses: ${crates.length} crate in ${groups.size} gruppi → ${target}`);
