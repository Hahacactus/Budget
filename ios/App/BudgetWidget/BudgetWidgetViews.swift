import SwiftUI
import WidgetKit

// =============================================================================
// BudgetWidgetViews.swift — come si disegnano i tre widget.
// =============================================================================
// Nessun calcolo sui dati qui dentro: i numeri arrivano già fatti dalla
// fotografia (`src/lib/widget/snapshot.ts`), perché il widget non sa decifrare
// e non deve poterlo fare. L'unica aritmetica ammessa è quella del CALENDARIO —
// quanti giorni mancano a fine mese — che dipende da oggi e non dai dati.
//
// ℹ️ Le viste per famiglia (`small`, `large`, `circular`…) NON sono `private`
// di proposito: `scripts/render-widgets.sh` le disegna una per una su PNG per
// poterle guardare senza aggiungere il widget a mano su una home. Il `body`
// sceglie la famiglia dall'ambiente, e l'ambiente non si può imporre da fuori
// (`\.widgetFamily` è di sola lettura): rendendole private, l'unica misura che
// si riuscirebbe a provare sarebbe quella predefinita.
// =============================================================================

// -----------------------------------------------------------------------------
// Sfondo del contenitore
// -----------------------------------------------------------------------------
// Da iOS 17 un widget che non dichiara `containerBackground` viene disegnato
// senza margini corretti e in StandBy non compare affatto. Su iOS 16 quel
// modificatore non esiste: da qui i due rami.

extension View {
    @ViewBuilder
    func widgetBackground() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(.fill.tertiary, for: .widget)
        } else {
            // ⚠️ Il `.padding()` NON è un'alternativa estetica al fondo: fino a
            // iOS 16 i widget non ricevevano nessun margine dal sistema, ed è
            // `containerBackground` (iOS 17) ad averli introdotti insieme a sé.
            // Senza questo ramo, su un iPhone fermo a iOS 16 il testo nasce
            // attaccato ai quattro bordi — e non si vedrebbe mai provando sul
            // simulatore aggiornato.
            self.padding()
        }
    }

    /// Per i widget della schermata di blocco: lì lo sfondo lo mette il sistema
    /// (vetro sfocato) e i margini pure, quindi non si aggiunge né l'uno né
    /// gli altri. Un fondo nostro sopra il loro li sporcherebbe.
    @ViewBuilder
    func accessoryBackground() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(.clear, for: .widget)
        } else {
            self
        }
    }
}

/// Quando non c'è nessuna fotografia: appena installato, o dopo un'uscita
/// dall'account. Non un widget vuoto — che sembra rotto — ma un invito.
///
/// ⚠️ Si guarda la famiglia perché il fondo giusto è diverso: sulla home ci
/// vuole quello opaco, sulla schermata di blocco NO. Con un fondo solo, la
/// stessa vista che va bene in home dipingerebbe un rettangolo grigio sopra il
/// vetro del lock screen — e questa vista compare proprio nel momento in cui
/// uno ha appena installato l'app e si sta facendo un'idea.
struct EmptyWidgetView: View {
    @Environment(\.widgetFamily) private var family

    private var isAccessory: Bool {
        switch family {
        case .accessoryCircular, .accessoryRectangular, .accessoryInline: return true
        default: return false
        }
    }

    var body: some View {
        Group {
            if isAccessory {
                Text(WidgetLabels.openApp)
                    .font(.caption2)
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
                    .accessoryBackground()
            } else {
                VStack(spacing: 6) {
                    Image(systemName: "eurosign.circle")
                        .font(.title2)
                        .foregroundStyle(.secondary)
                    Text(WidgetLabels.openApp)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .widgetBackground()
            }
        }
    }
}

/// La riga in fondo: da quando sono veri questi numeri.
struct FreshnessLine: View {
    let snapshot: WidgetSnapshot
    var body: some View {
        Text("\(snapshot.labels.updated) \(snapshot.freshness)")
            .font(.system(size: 9))
            .foregroundStyle(.tertiary)
            .lineLimit(1)
    }
}

/// La barra del budget. Il colore cambia con la soglia — le stesse due dei
/// promemoria (80% e 100%), così l'avviso che arriva la sera e il widget in
/// home raccontano la stessa storia.
struct BudgetBar: View {
    let ratio: Double
    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(.quaternary)
                Capsule()
                    .fill(BudgetBar.tint(ratio))
                    // `min(ratio, 1)`: oltre il 100% la barra resta piena
                    // invece di sbordare fuori dal widget.
                    .frame(width: geo.size.width * min(max(ratio, 0), 1))
            }
        }
        .frame(height: 6)
    }

    static func tint(_ ratio: Double) -> Color {
        if ratio >= 1 { return .red }
        if ratio >= 0.8 { return .orange }
        return .green
    }
}

// -----------------------------------------------------------------------------
// 1 — Budget del mese
// -----------------------------------------------------------------------------

struct MonthWidgetView: View {
    let snapshot: WidgetSnapshot
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryCircular: circular
        case .accessoryRectangular: rectangular
        case .accessoryInline: inline
        case .systemLarge: large
        case .systemMedium: medium
        default: small
        }
    }

    // -- home ----------------------------------------------------------------

    private var header: some View {
        Text(snapshot.labels.spent)
            .font(.caption2)
            .foregroundStyle(.secondary)
            .lineLimit(1)
    }

    private var amount: some View {
        Text(snapshot.money(snapshot.month.spent, compact: true))
            .font(.system(.title2, design: .rounded).weight(.semibold))
            .minimumScaleFactor(0.6)
            .lineLimit(1)
    }

    /// "960 € di 1.200 €" — sotto la barra, così i due numeri della barra sono
    /// dichiarati. Senza, un utente con spese non categorizzate vedrebbe una
    /// barra che non torna col numero grande e non avrebbe modo di capire.
    private var budgetCaption: some View {
        Group {
            if let ratio = snapshot.month.ratio {
                Text("\(snapshot.money(snapshot.month.budgetSpent, compact: true)) / \(snapshot.money(snapshot.month.budget, compact: true)) · \(snapshot.percent(ratio))")
            } else {
                Text(snapshot.labels.noBudget)
            }
        }
        .font(.system(size: 10))
        .foregroundStyle(.secondary)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
    }

    var small: some View {
        VStack(alignment: .leading, spacing: 4) {
            header
            amount
            if let ratio = snapshot.month.ratio {
                BudgetBar(ratio: ratio)
                Text(snapshot.percent(ratio))
                    .font(.system(size: 10).weight(.medium))
                    .foregroundStyle(BudgetBar.tint(ratio))
            }
            Spacer(minLength: 0)
            FreshnessLine(snapshot: snapshot)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetBackground()
    }

    var medium: some View {
        VStack(alignment: .leading, spacing: 6) {
            header
            HStack(alignment: .firstTextBaseline) {
                amount
                Spacer()
                VStack(alignment: .trailing, spacing: 1) {
                    Text(snapshot.labels.income)
                        .font(.system(size: 9))
                        .foregroundStyle(.secondary)
                    Text(snapshot.money(snapshot.month.income, compact: true))
                        .font(.system(size: 13, design: .rounded).weight(.medium))
                        .foregroundStyle(.green)
                }
            }
            if let ratio = snapshot.month.ratio { BudgetBar(ratio: ratio) }
            budgetCaption
            Spacer(minLength: 0)
            FreshnessLine(snapshot: snapshot)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetBackground()
    }

    /// Il grande aggiunge l'unica cosa che il widget può calcolare da sé senza
    /// tradire la cifratura: quanti giorni restano, e quanto si può spendere al
    /// giorno per non sforare. È aritmetica di calendario su numeri già dati.
    var large: some View {
        VStack(alignment: .leading, spacing: 10) {
            header
            amount
            if let ratio = snapshot.month.ratio { BudgetBar(ratio: ratio) }
            budgetCaption
            Divider()
            HStack(spacing: 0) {
                statBlock(
                    value: snapshot.money(max(snapshot.month.budget - snapshot.month.budgetSpent, 0), compact: true),
                    caption: snapshot.labels.left
                )
                Spacer()
                statBlock(value: "\(daysLeft)", caption: daysCaption)
                Spacer()
                statBlock(value: snapshot.money(perDay, compact: true), caption: snapshot.labels.perDay)
            }
            // Il grande ha spazio per una domanda in più: non solo "quanto ho
            // speso", ma "in cosa". Senza, restava mezzo widget di vuoto, e un
            // widget vuoto perde il confronto con quelli piccoli nel momento in
            // cui si sceglie quale tenere in home.
            if !snapshot.recent.isEmpty {
                Divider()
                VStack(alignment: .leading, spacing: 5) {
                    ForEach(snapshot.recent.prefix(3), id: \.self) { entry in
                        HStack(spacing: 6) {
                            Text(entry.vendor)
                                .font(.system(size: 12))
                                .lineLimit(1)
                            Spacer(minLength: 4)
                            Text("\(entry.income ? "+" : "−")\(snapshot.money(entry.amount, compact: true))")
                                .font(.system(size: 12, design: .rounded).weight(.medium))
                                .foregroundStyle(entry.income ? .green : .secondary)
                                .lineLimit(1)
                        }
                    }
                }
            }
            Spacer(minLength: 0)
            FreshnessLine(snapshot: snapshot)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetBackground()
    }

    private func statBlock(value: String, caption: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(value)
                .font(.system(.headline, design: .rounded))
                .minimumScaleFactor(0.6)
                .lineLimit(1)
            Text(caption)
                .font(.system(size: 9))
                .foregroundStyle(.secondary)
                .lineLimit(1)
        }
    }

    /// Giorni che restano nel mese, oggi compreso: se è il 31, resta un giorno
    /// — quello in corso — non zero, sennò la spesa giornaliera diventerebbe
    /// una divisione per zero.
    private var daysLeft: Int {
        let cal = Calendar.current
        let now = Date()
        guard let range = cal.range(of: .day, in: .month, for: now) else { return 1 }
        return max(range.count - cal.component(.day, from: now) + 1, 1)
    }

    private var daysCaption: String {
        Locale.current.identifier.hasPrefix("it") ? "giorni" : "days"
    }

    private var perDay: Double {
        max(snapshot.month.budget - snapshot.month.budgetSpent, 0) / Double(daysLeft)
    }

    // -- schermata di blocco -------------------------------------------------
    // Solo numeri, mai nomi: qui si legge senza sbloccare il telefono, e "quanto
    // ho speso" è già il massimo che valga la pena esporre.

    var circular: some View {
        Group {
            if let ratio = snapshot.month.ratio {
                Gauge(value: min(ratio, 1)) {
                    Image(systemName: "eurosign")
                } currentValueLabel: {
                    Text(snapshot.percent(ratio)).minimumScaleFactor(0.5)
                }
                .gaugeStyle(.accessoryCircularCapacity)
            } else {
                Gauge(value: 0) {
                    Image(systemName: "eurosign")
                } currentValueLabel: {
                    Text("—")
                }
                .gaugeStyle(.accessoryCircularCapacity)
            }
        }
        .accessoryBackground()
    }

    var rectangular: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(snapshot.labels.spent)
                .font(.caption2)
                .widgetAccentable()
                .lineLimit(1)
            Text(snapshot.money(snapshot.month.spent, compact: true))
                .font(.headline)
                .lineLimit(1)
            // ⚠️ Qui c'era un `Gauge` con stile `.accessoryLinearCapacity`, e
            // NON si disegnava: al suo posto compariva il rettangolo giallo col
            // divieto, cioè il segnaposto con cui SwiftUI dice "non so cosa
            // farmene di questa vista". Trovato disegnando le viste su PNG
            // (`scripts/render-widgets.sh`) — dalla compilazione non emergeva, e
            // sul telefono si sarebbe visto solo aggiungendo proprio questo
            // widget proprio alla schermata di blocco. La nostra barra funziona
            // ovunque ed è per giunta la stessa che si vede in home.
            if let ratio = snapshot.month.ratio {
                BudgetBar(ratio: ratio)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessoryBackground()
    }

    var inline: some View {
        Group {
            if let ratio = snapshot.month.ratio {
                Text("\(snapshot.money(snapshot.month.spent, compact: true)) · \(snapshot.percent(ratio))")
            } else {
                Text(snapshot.money(snapshot.month.spent, compact: true))
            }
        }
        .accessoryBackground()
    }
}

// -----------------------------------------------------------------------------
// 2 — Saldo
// -----------------------------------------------------------------------------

struct BalanceWidgetView: View {
    let snapshot: WidgetSnapshot
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryRectangular: rectangular
        case .accessoryInline: inline
        case .systemLarge: list(limit: 5)
        case .systemMedium: list(limit: 3)
        default: small
        }
    }

    private var total: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(snapshot.labels.balance)
                .font(.caption2)
                .foregroundStyle(.secondary)
            Text(snapshot.money(snapshot.balance.total, compact: true))
                .font(.system(.title2, design: .rounded).weight(.semibold))
                .minimumScaleFactor(0.6)
                .lineLimit(1)
                // Un saldo negativo si vede a colpo d'occhio: è l'informazione
                // per cui uno mette questo widget in home.
                .foregroundStyle(snapshot.balance.total < 0 ? .red : .primary)
        }
    }

    var small: some View {
        VStack(alignment: .leading, spacing: 4) {
            total
            Spacer(minLength: 0)
            FreshnessLine(snapshot: snapshot)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetBackground()
    }

    func list(limit: Int) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            total
            Divider()
            ForEach(snapshot.balance.accounts.prefix(limit), id: \.self) { account in
                HStack(spacing: 6) {
                    Circle()
                        .fill(Color(hex: account.color))
                        .frame(width: 7, height: 7)
                    Text(account.name)
                        .font(.system(size: 12))
                        .lineLimit(1)
                    Spacer(minLength: 4)
                    Text(snapshot.money(account.balance, compact: true))
                        .font(.system(size: 12, design: .rounded).weight(.medium))
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            // Il saldo dice dove sei, non se puoi permettertelo: il mese in
            // corso lo dice. Sta in fondo e non in cima perché il numero per cui
            // uno mette QUESTO widget resta il totale — ma con due soli conti la
            // lista finiva a metà widget e sotto restava il vuoto.
            HStack(spacing: 10) {
                Text("\(snapshot.labels.spent): \(snapshot.money(snapshot.month.spent, compact: true))")
                Spacer(minLength: 4)
                Text("\(snapshot.labels.income): \(snapshot.money(snapshot.month.income, compact: true))")
                    .foregroundStyle(.green)
            }
            .font(.system(size: 10))
            .foregroundStyle(.secondary)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            FreshnessLine(snapshot: snapshot)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetBackground()
    }

    var rectangular: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(snapshot.labels.balance)
                .font(.caption2)
                .widgetAccentable()
            Text(snapshot.money(snapshot.balance.total, compact: true))
                .font(.headline)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessoryBackground()
    }

    var inline: some View {
        Text(snapshot.money(snapshot.balance.total, compact: true))
            .accessoryBackground()
    }
}

// -----------------------------------------------------------------------------
// 3 — Ultimi movimenti
// -----------------------------------------------------------------------------

struct RecentWidgetView: View {
    let snapshot: WidgetSnapshot
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryRectangular: rectangular
        case .systemLarge: list(limit: 5)
        case .systemMedium: list(limit: 3)
        default: list(limit: 2)
        }
    }

    func list(limit: Int) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(snapshot.labels.recent)
                .font(.caption2)
                .foregroundStyle(.secondary)
            if snapshot.recent.isEmpty {
                Spacer()
                Text(WidgetLabels.openApp)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Spacer()
            } else {
                ForEach(snapshot.recent.prefix(limit), id: \.self) { entry in
                    row(entry, showCategory: family != .systemSmall)
                }
            }
            Spacer(minLength: 0)
            FreshnessLine(snapshot: snapshot)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetBackground()
    }

    private func row(_ entry: WidgetRecent, showCategory: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            VStack(alignment: .leading, spacing: 0) {
                Text(entry.vendor)
                    .font(.system(size: 12).weight(.medium))
                    .lineLimit(1)
                if showCategory, let category = entry.category {
                    Text(category)
                        .font(.system(size: 9))
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 4)
            // Il segno lo porta `income`, non l'importo: nella fotografia gli
            // importi sono sempre positivi, come nel resto dell'app.
            Text("\(entry.income ? "+" : "−")\(snapshot.money(entry.amount))")
                .font(.system(size: 12, design: .rounded).weight(.medium))
                .foregroundStyle(entry.income ? .green : .primary)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
    }

    /// Sulla schermata di blocco una riga sola, e senza categoria: è visibile a
    /// telefono bloccato, e più righe vorrebbe dire consegnare a chiunque
    /// guardi lo schermo il riassunto della giornata.
    var rectangular: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(snapshot.labels.recent)
                .font(.caption2)
                .widgetAccentable()
            if let entry = snapshot.recent.first {
                Text(entry.vendor).font(.system(size: 13).weight(.medium)).lineLimit(1)
                Text("\(entry.income ? "+" : "−")\(snapshot.money(entry.amount))")
                    .font(.system(size: 13, design: .rounded))
                    .lineLimit(1)
            } else {
                Text("—").font(.headline)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessoryBackground()
    }
}
