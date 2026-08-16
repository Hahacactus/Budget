#!/bin/sh
# =============================================================================
# render-widgets.sh — guarda i widget iOS senza aggiungerli a una home.
# =============================================================================
# Un widget si prova solo aggiungendolo alla schermata: tenere premuto, "+",
# cercare l'app, scegliere la misura — a mano, per ogni misura, ogni volta che
# si tocca una riga di layout. E dal simulatore non si automatizza.
#
# Qui le stesse identiche viste vengono compilate per macOS e disegnate su PNG,
# una per misura. Non prova l'integrazione con WidgetKit (quella la prova la
# build vera) ma prova l'unica cosa che la build NON prova: come viene.
#
# ⚠️ I margini se li mette il sistema, dentro un widget vero: qui li aggiunge il
# banco (`.padding`), sennò tutto sembrerebbe attaccato ai bordi e si
# rincorrerebbe un difetto che non esiste.
#
# Uso: sh scripts/render-widgets.sh [cartella-di-uscita]
# =============================================================================
set -e
cd "$(dirname "$0")/.."
OUT="${1:-$PWD/.widget-preview}"
mkdir -p "$OUT"
WORK="$(mktemp -d "$PWD/.tmp-wr-XXXXXX")"
trap 'rm -rf "$WORK"' EXIT

# Dati d'esempio: un mese all'84% del budget (soglia arancione), tre conti,
# un'entrata fra le uscite. Scelti per far scattare i casi che si sbagliano.
cat > "$WORK/snap.json" <<'JSON'
{"v":1,"updatedAt":"2026-08-12T08:30:00.000Z","locale":"it-IT","currency":"EUR",
"month":{"key":"2026-08","spent":842.5,"income":2100,"budget":1200,"budgetSpent":1010},
"balance":{"total":4210.75,"accounts":[
 {"name":"Principale","color":"#3B82F6","balance":3120.5},
 {"name":"Risparmi","color":"#22C55E","balance":1090.25},
 {"name":"Contanti","color":"#F59E0B","balance":80},
 {"name":"Carta prepagata","color":"#EC4899","balance":220.4},
 {"name":"Conto vacanze","color":"#8B5CF6","balance":640}]},
"recent":[
 {"date":"2026-08-12","vendor":"Supermercato","category":"Spesa casa","amount":43.2,"income":false},
 {"date":"2026-08-11","vendor":"Bar Centrale","category":"Fuori casa","amount":4.5,"income":false},
 {"date":"2026-08-10","vendor":"Stipendio","category":null,"amount":2100,"income":true},
 {"date":"2026-08-09","vendor":"Farmacia","category":"Salute","amount":18.9,"income":false},
 {"date":"2026-08-08","vendor":"Benzinaio","category":"Auto","amount":62,"income":false},
 {"date":"2026-08-07","vendor":"Panetteria Rossi","category":"Spesa casa","amount":7.4,"income":false},
 {"date":"2026-08-06","vendor":"Abbonamento treno","category":"Trasporti","amount":45,"income":false},
 {"date":"2026-08-05","vendor":"Libreria","category":"Tempo libero","amount":24.9,"income":false},
 {"date":"2026-08-04","vendor":"Ferramenta","category":"Casa","amount":13.5,"income":false},
 {"date":"2026-08-03","vendor":"Rimborso spese","category":null,"amount":80,"income":true},
 {"date":"2026-08-02","vendor":"Ristorante Da Gino","category":"Fuori casa","amount":68.3,"income":false},
 {"date":"2026-08-01","vendor":"Affitto","category":"Casa","amount":750,"income":false},
 {"date":"2026-07-31","vendor":"Palestra","category":"Salute","amount":39,"income":false},
 {"date":"2026-07-30","vendor":"Edicola","category":"Tempo libero","amount":2.5,"income":false},
 {"date":"2026-07-29","vendor":"Assicurazione auto","category":"Auto","amount":312.6,"income":false}],
"labels":{"spent":"Speso questo mese","budget":"Budget","left":"rimasti","perDay":"al giorno",
 "balance":"Saldo","recent":"Ultimi movimenti","income":"Entrate","updated":"aggiornato",
 "noBudget":"Nessun budget impostato"}}
JSON

cat > "$WORK/main.swift" <<'SWIFT'
import SwiftUI
import WidgetKit
import AppKit

let path = CommandLine.arguments[1]
let out = CommandLine.arguments[2]
let snap = try! JSONDecoder().decode(
    WidgetSnapshot.self,
    from: String(contentsOfFile: path, encoding: .utf8).data(using: .utf8)!
)

@MainActor
func shoot<V: View>(_ view: V, _ size: CGSize, _ name: String, lock: Bool = false) {
    // I margini li mette il sistema dentro un widget vero (da iOS 17 li porta
    // `containerBackground`); fuori non c'e' nessuno a metterli.
    let backdrop = lock ? Color(white: 0.35) : Color(white: 0.11)
    let renderer = ImageRenderer(content:
        view.padding(lock ? 4 : 14)
            .frame(width: size.width, height: size.height)
            .background(backdrop)
            .clipShape(RoundedRectangle(cornerRadius: lock ? 12 : 22))
            .environment(\.colorScheme, .dark)
    )
    renderer.scale = 3
    guard let img = renderer.nsImage, let tiff = img.tiffRepresentation,
          let rep = NSBitmapImageRep(data: tiff),
          let png = rep.representation(using: NSBitmapImageRep.FileType.png, properties: [:])
    else { print("KO \(name)"); return }
    try? png.write(to: URL(fileURLWithPath: "\(out)/\(name).png"))
    print("ok  \(name)")
}

// Misure reali di un iPhone da 6,1".
let S = CGSize(width: 170, height: 170)
let M = CGSize(width: 364, height: 170)
let L = CGSize(width: 364, height: 382)
let RECT = CGSize(width: 160, height: 72)
let CIRC = CGSize(width: 76, height: 76)
let INLINE = CGSize(width: 240, height: 26)

let month = MonthWidgetView(snapshot: snap)
let balance = BalanceWidgetView(snapshot: snap)
let recent = RecentWidgetView(snapshot: snap)

MainActor.assumeIsolated {
    shoot(month.small,  S, "1a-mese-piccolo")
    shoot(month.medium, M, "1b-mese-medio")
    shoot(month.large,  L, "1c-mese-grande")
    shoot(balance.small,          S, "2a-saldo-piccolo")
    shoot(balance.list(limit: 3), M, "2b-saldo-medio")
    shoot(balance.list(limit: 6), L, "2c-saldo-grande")
    shoot(recent.list(limit: 2), S, "3a-recenti-piccolo")
    shoot(recent.list(limit: 3), M, "3b-recenti-medio")
    shoot(recent.list(limit: 8), L, "3c-recenti-grande")
    // L'ULTIMA pagina, che e' il caso che si sbaglia: il numero in alto deve
    // dire 2/2, le righe devono essere le piu' vecchie e devono essere SETTE
    // (15 non si divide per 8) invece di un elenco vuoto o troncato male.
    shoot(RecentWidgetView(snapshot: snap, page: 1).list(limit: 8), L, "3d-recenti-ultima-pagina")
    // Schermata di blocco: fondo chiaro, cosi' si vede se qualcosa e' illeggibile.
    shoot(month.circular,    CIRC,   "4a-blocco-cerchio",    lock: true)
    shoot(month.rectangular, RECT,   "4b-blocco-rettangolo", lock: true)
    shoot(month.inline,      INLINE, "4c-blocco-riga",       lock: true)
    shoot(balance.rectangular, RECT, "4d-blocco-saldo",      lock: true)
    shoot(recent.rectangular,  RECT, "4e-blocco-recenti",    lock: true)
    shoot(EmptyWidgetView(), S, "5-senza-dati")
}
SWIFT

xcrun swiftc -Onone -target arm64-apple-macos14.0 \
  ios/App/Shared/WidgetShared.swift \
  ios/App/BudgetWidget/WidgetSnapshotModel.swift \
  ios/App/BudgetWidget/BudgetWidgetViews.swift \
  "$WORK/main.swift" -o "$WORK/render"

"$WORK/render" "$WORK/snap.json" "$OUT"
echo "\nPNG in $OUT"
