#!/bin/sh
# =============================================================================
# eval-receipt-ai.sh — quanto legge bene Apple Intelligence gli scontrini.
# =============================================================================
# Compila sul Mac lo STESSO ios/App/App/ReceiptReader.swift che viaggia
# nell'app, lo fa girare sul corpus (scripts/receipt-ai-corpus.json: 23
# scontrini tipici con le loro trappole, più il McDonald's vero di Scontrini/)
# e confronta l'app con e senza il modello su nome, tipo di negozio e
# categoria. Da rilanciare PRIMA di cambiare le istruzioni del modello: è
# piccolo, e una parola in più nelle istruzioni sposta le risposte.
#
# Serve un Mac con macOS 26+ e Apple Intelligence attiva (è lo stesso modello
# del telefono). Il risultato non è deterministico fra versioni di sistema.
# Uso: sh scripts/eval-receipt-ai.sh
set -e
cd "$(dirname "$0")/.."
ROOT="$PWD"
OUT="$(mktemp -d "$PWD/.tmp-rai-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT

cat > "$OUT/main.swift" <<'SWIFT'
import Foundation
import FoundationModels

struct Case: Decodable { let id: String; let text: String }
guard SystemLanguageModel.default.isAvailable else {
    print("Apple Intelligence non disponibile su questo Mac: \(SystemLanguageModel.default.availability)")
    exit(2)
}
let cases = try JSONDecoder().decode([Case].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
var out: [String: [String: Any]] = [:]
var ms: [Int] = []
for c in cases {
    let t0 = Date()
    do {
        let r = try await ReceiptReader.read(c.text, with: ReceiptReader.makeSession())
        out[c.id] = ["vendor": r.merchant, "kind": r.type.rawValue]
    } catch {
        out[c.id] = [:]
        print("\(c.id): errore \(error)")
    }
    ms.append(Int(Date().timeIntervalSince(t0) * 1000))
}
try JSONSerialization.data(withJSONObject: out).write(to: URL(fileURLWithPath: CommandLine.arguments[2]))
ms.sort()
print("tempo per scontrino: mediana \(ms[ms.count / 2]) ms, massimo \(ms.last ?? 0) ms")
SWIFT

swiftc -O -o "$OUT/eval" ios/App/App/ReceiptReader.swift "$OUT/main.swift"
"$OUT/eval" scripts/receipt-ai-corpus.json "$OUT/ai.json"

cat > "$OUT/score.mts" <<TS
import { readFileSync } from "node:fs";
import { extractVendor, extractPiva } from "$ROOT/src/lib/ocr/parse.ts";
import { suggestFromReceipt } from "$ROOT/src/lib/ocr/suggest.ts";
const cases = JSON.parse(readFileSync("$ROOT/scripts/receipt-ai-corpus.json", "utf8"));
const ai = JSON.parse(readFileSync("$OUT/ai.json", "utf8"));
const now = "2026-09-01T00:00:00.000Z";
// Le categorie di spesa con cui nasce ogni account (lib/seed.ts).
const cats = ["Spesa alimentare", "Affitto / Mutuo", "Bollette", "Trasporti", "Salute", "Tempo libero", "Figli & Istruzione", "Casa & Manutenzione"]
  .map((name, i) => ({ id: "c" + i, name, kind: "expense" as const, color: "#000", createdAt: now, updatedAt: now }));
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const score = { off: { name: 0, kind: 0 }, on: { name: 0, kind: 0 } };
for (const c of cases) {
  const base = { rawText: c.text, vendor: extractVendor(c.text), piva: extractPiva(c.text) };
  const state = { vendors: [], categories: cats, accounts: [], transactions: [], scanMemory: [] };
  const row: string[] = [];
  for (const mode of ["off", "on"] as const) {
    const s = suggestFromReceipt({ ...base, ai: mode === "on" ? ai[c.id] ?? null : null }, state);
    const name = !!s.vendorName && c.names.some((k: string) => norm(s.vendorName!).includes(k) || k.includes(norm(s.vendorName!)));
    const kind = !!s.kind && c.types.includes(s.kind);
    score[mode].name += +name;
    score[mode].kind += +kind;
    const cat = cats.find((x) => x.id === s.categoryId)?.name ?? "—";
    row.push((name ? " " : "✗") + (kind ? " " : "✗") + " " + String(s.vendorName).slice(0, 24).padEnd(24) + " " + String(s.kind).padEnd(12) + " " + cat.padEnd(19));
  }
  console.log(c.id.padEnd(19) + " │ " + row.join(" │ "));
}
const n = cases.length;
console.log("\nsenza modello: nome " + score.off.name + "/" + n + " · tipo " + score.off.kind + "/" + n);
console.log("con il modello: nome " + score.on.name + "/" + n + " · tipo " + score.on.kind + "/" + n);
TS
echo "scontrino           │ SENZA modello                                           │ CON il modello"
node --experimental-strip-types --no-warnings "$OUT/score.mts"
