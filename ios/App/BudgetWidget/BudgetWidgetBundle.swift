import SwiftUI
import WidgetKit

// =============================================================================
// BudgetWidgetBundle.swift — i tre widget e quando si ridisegnano.
// =============================================================================
// Il ridisegno lo comanda l'APP: a ogni caricamento scrive la fotografia e
// chiama `reloadAllTimelines()` (vedi WidgetBridgePlugin). Qui la timeline
// contiene quindi una sola voce, con una sola scadenza automatica — la
// mezzanotte — che non serve ai dati (quelli non cambiano da soli) ma al
// CALENDARIO: il widget grande mostra i giorni che restano nel mese e la spesa
// giornaliera concessa, e senza il giro di mezzanotte resterebbero fermi al
// giorno in cui l'app è stata aperta l'ultima volta.
// =============================================================================

struct SnapshotEntry: TimelineEntry {
    let date: Date
    /// `nil` = nessuna fotografia: appena installato, dopo l'uscita
    /// dall'account, o fotografia di una versione che questa estensione non sa
    /// leggere. In tutti e tre i casi si mostra l'invito ad aprire l'app, mai
    /// numeri a caso.
    let snapshot: WidgetSnapshot?
    /// La pagina degli «ultimi movimenti», letta qui e non nella vista: una
    /// vista di widget si disegna anche fuori da un aggiornamento di timeline,
    /// e leggere il disco da lì darebbe pagine diverse fra due ridisegni.
    var page: Int = 0
    /// La pagina del widget «saldo», indipendente da quella dei movimenti.
    var accountPage: Int = 0
}

struct SnapshotProvider: TimelineProvider {
    func placeholder(in context: Context) -> SnapshotEntry {
        SnapshotEntry(date: Date(), snapshot: .placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (SnapshotEntry) -> Void) {
        // In galleria (`isPreview`) si mostra il campione anche a chi non ha
        // ancora aperto l'app: una fila di widget vuoti non farebbe capire
        // quale scegliere, che è esattamente ciò che si sta facendo lì.
        let snapshot = context.isPreview ? WidgetSnapshot.placeholder : WidgetSnapshot.load()
        completion(SnapshotEntry(date: Date(), snapshot: snapshot,
                                 page: RecentPage.current(.recent),
                                 accountPage: RecentPage.current(.accounts)))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SnapshotEntry>) -> Void) {
        let entry = SnapshotEntry(
            date: Date(), snapshot: WidgetSnapshot.load(),
            page: RecentPage.current(.recent),
            accountPage: RecentPage.current(.accounts))
        completion(Timeline(entries: [entry], policy: .after(Self.nextMidnight)))
    }

    private static var nextMidnight: Date {
        let cal = Calendar.current
        return cal.date(byAdding: .day, value: 1, to: cal.startOfDay(for: Date()))
            ?? Date().addingTimeInterval(86_400)
    }
}

// -----------------------------------------------------------------------------
// Nomi e descrizioni della galleria
// -----------------------------------------------------------------------------
// Stesso ragionamento delle etichette: qui però la fotografia non c'è ancora
// (la galleria si apre anche senza), quindi la lingua è per forza quella del
// telefono. Sono sei stringhe che si leggono una volta sola, quando si sceglie
// il widget.

private let isItalian = Locale.current.identifier.hasPrefix("it")

private enum Gallery {
    static let monthName = isItalian ? "Budget del mese" : "This month"
    static let monthDesc = isItalian
        ? "Quanto hai speso questo mese e quanto resta del budget."
        : "What you've spent this month and what's left of the budget."
    static let balanceName = isItalian ? "Saldo" : "Balance"
    static let balanceDesc = isItalian
        ? "Il totale disponibile sui tuoi conti."
        : "The total available across your accounts."
    static let recentName = isItalian ? "Ultimi movimenti" : "Recent activity"
    static let recentDesc = isItalian
        ? "Le ultime spese ed entrate registrate."
        : "Your most recent expenses and income."
}

/// Dove porta il tocco. Lo schema `budgetbase://` è dichiarato in
/// `App/Info.plist` e instradato da `deep-link-handler.tsx`, che accetta solo
/// queste tre destinazioni — tutte schermate di sola lettura.
private enum Destination {
    static let month = URL(string: "budgetbase://budget")
    static let balance = URL(string: "budgetbase://accounts")
    static let recent = URL(string: "budgetbase://transactions")
}

// -----------------------------------------------------------------------------

struct MonthWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "BudgetBaseMonth", provider: SnapshotProvider()) { entry in
            if let snapshot = entry.snapshot {
                MonthWidgetView(snapshot: snapshot).widgetURL(Destination.month)
            } else {
                EmptyWidgetView()
            }
        }
        .configurationDisplayName(Gallery.monthName)
        .description(Gallery.monthDesc)
        .supportedFamilies([
            .systemSmall, .systemMedium, .systemLarge,
            .accessoryCircular, .accessoryRectangular, .accessoryInline
        ])
    }
}

struct BalanceWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "BudgetBaseBalance", provider: SnapshotProvider()) { entry in
            if let snapshot = entry.snapshot {
                BalanceWidgetView(snapshot: snapshot, page: entry.accountPage)
                    .widgetURL(Destination.balance)
            } else {
                EmptyWidgetView()
            }
        }
        .configurationDisplayName(Gallery.balanceName)
        .description(Gallery.balanceDesc)
        .supportedFamilies([
            .systemSmall, .systemMedium, .systemLarge,
            .accessoryRectangular, .accessoryInline
        ])
    }
}

struct RecentWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "BudgetBaseRecent", provider: SnapshotProvider()) { entry in
            if let snapshot = entry.snapshot {
                RecentWidgetView(snapshot: snapshot, page: entry.page)
                    .widgetURL(Destination.recent)
            } else {
                EmptyWidgetView()
            }
        }
        .configurationDisplayName(Gallery.recentName)
        .description(Gallery.recentDesc)
        .supportedFamilies([
            .systemSmall, .systemMedium, .systemLarge,
            .accessoryRectangular
        ])
    }
}

@main
struct BudgetWidgetBundle: WidgetBundle {
    var body: some Widget {
        MonthWidget()
        BalanceWidget()
        RecentWidget()
    }
}
