import AppIntents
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
        // La lingua dell'app, come le altre etichette del widget.
        snapshot.locale.hasPrefix("it") ? "giorni" : "days"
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
    /// Cresce a ogni freccia; il resto lo fa la vista, che sola sa quante righe
    /// le stanno dentro.
    var page: Int = 0
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryRectangular: rectangular
        case .accessoryInline: inline
        case .systemLarge: list(limit: 6)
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
        // 🔴 Chi ha più conti di quanti ne stiano NON deve restarci fregato: il
        // widget mostrava i primi e basta, e gli altri non esistevano. Stesse
        // frecce dei movimenti — un widget riceve i tocchi, non i gesti.
        let totale = snapshot.balance.accounts.count
        let pagine = totale > 0 ? (totale + limit - 1) / limit : 1
        let indice = page % max(pagine, 1)
        let da = indice * limit
        let righe = totale > 0
            ? Array(snapshot.balance.accounts[da..<min(da + limit, totale)])
            : []
        return VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 4) {
                total
                Spacer(minLength: 0)
                if pagine > 1 {
                    PagingArrows(page: page, pagine: pagine, list: .accounts)
                }
            }
            Divider()
            ForEach(righe, id: \.self) { account in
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
    /// Cresce all'infinito a ogni freccia: il resto lo fa `pagina` qui sotto,
    /// perché quante righe stiano in una pagina lo sa solo la misura.
    var page: Int = 0
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryRectangular: rectangular
        // Otto e non cinque: il grande è alto più del doppio del medio, che ne
        // tiene tre pieni, e con cinque restava mezzo vuoto — visibile in
        // `render-widgets.sh`, non a occhio nudo su una descrizione.
        case .systemLarge: list(limit: 8)
        case .systemMedium: list(limit: 3)
        default: list(limit: 2)
        }
    }

    /// Le righe di QUESTA pagina, e quante pagine ci sono in tutto.
    ///
    /// ⚠️ Il conto delle pagine si fa sulla fotografia che c'è ADESSO: fra il
    /// tocco della freccia e il ridisegno l'app può averne scritta una nuova,
    /// più corta. Senza il modulo, la pagina memorizzata punterebbe oltre la
    /// fine e il widget resterebbe vuoto — con l'aria di essersi rotto.
    private func slice(limit: Int) -> (righe: ArraySlice<WidgetRecent>, pagine: Int) {
        let totale = snapshot.recent.count
        guard totale > 0 else { return ([], 1) }
        let pagine = (totale + limit - 1) / limit
        let indice = pagine > 0 ? page % pagine : 0
        let da = indice * limit
        return (snapshot.recent[da..<min(da + limit, totale)], pagine)
    }

    func list(limit: Int) -> some View {
        let (righe, pagine) = slice(limit: limit)
        return VStack(alignment: .leading, spacing: 5) {
            HStack(spacing: 4) {
                Text(snapshot.labels.recent)
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                Spacer(minLength: 0)
                // Le frecce solo dove c'è spazio E c'è davvero una seconda
                // pagina. Fuori dal widget piccolo (due righe: le frecce
                // occuperebbero quanto una riga) e fuori dalla schermata di
                // blocco, che mostra una riga sola di proposito.
                if pagine > 1, family == .systemMedium || family == .systemLarge {
                    PagingArrows(page: page, pagine: pagine)
                }
            }
            if snapshot.recent.isEmpty {
                Spacer()
                Text(WidgetLabels.openApp)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Spacer()
            } else {
                ForEach(righe, id: \.self) { entry in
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
    ///
    /// ⚠️ Nessuna freccia qui, e non per spazio: sfogliare a telefono bloccato
    /// significherebbe leggere tutta la lista senza sbloccare niente.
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

// -----------------------------------------------------------------------------
// Sfogliare gli ultimi movimenti
// -----------------------------------------------------------------------------
// 🔴 **In WidgetKit non esiste nessuna vista che scorre.** Non è una mancanza da
// aggirare con l'ingegno: un widget non riceve i gesti, riceve i TOCCHI e basta.
// L'unico modo di mostrare più righe di quante ne stiano è cambiare pagina, e
// l'unico modo di farlo senza aprire l'app sono i bottoni interattivi — che
// esistono da **iOS 17**. Su iOS 16 le frecce non compaiono e il widget resta
// esattamente com'era.
//
// ⚠️ Stanno QUI e non in `BudgetWidgetBundle.swift`, che sarebbe il posto
// naturale: `render-widgets.sh` compila solo questo file e il modello, e
// `BudgetWidgetBundle.swift` non può aggiungersi perché ha il suo `@main`.
// Separandoli si perderebbe l'unico strumento con cui i widget si guardano.

/// Quale elenco si sta sfogliando. Un solo intent per due widget: le stringhe
/// scelgono la chiave dove si ricorda la pagina e il widget da ridisegnare.
enum PagedList: String {
    case recent
    case accounts

    var storageKey: String {
        switch self {
        case .recent: return WidgetShared.recentPageKey
        case .accounts: return WidgetShared.accountPageKey
        }
    }

    /// ⚠️ Deve combaciare con il `kind:` della `StaticConfiguration`. Sbagliarlo
    /// non da' nessun errore: la freccia funziona e il widget non si ridisegna.
    var widgetKind: String {
        switch self {
        case .recent: return "BudgetBaseRecent"
        case .accounts: return "BudgetBaseBalance"
        }
    }
}

enum RecentPage {
    static func current(_ list: PagedList) -> Int {
        WidgetShared.defaults()?.integer(forKey: list.storageKey) ?? 0
    }

    static var current: Int { current(.recent) }

    /// ⚠️ **Quante pagine ci siano lo sa solo la VISTA**, perché dipende dalla
    /// misura del widget — e sulla stessa schermata possono essercene tre di
    /// misure diverse. Per questo il numero di pagine arriva da fuori invece di
    /// essere dedotto qui: è l'unico punto in cui l'avvolgimento è calcolabile
    /// giusto per il widget che è stato toccato davvero.
    ///
    /// `+ pagine` prima del modulo: quello di Swift resta negativo sui
    /// negativi, e «indietro» da pagina 0 non mostrerebbe l'ultima pagina ma
    /// una pagina che non esiste.
    static func advance(_ list: PagedList, by delta: Int, pagine: Int) {
        guard let defaults = WidgetShared.defaults() else { return }
        let quante = max(pagine, 1)
        defaults.set((current(list) + delta + quante) % quante, forKey: list.storageKey)
    }
}

@available(iOS 17.0, *)
struct RecentPageIntent: AppIntent {
    /// ⚠️ Letterale e non calcolata: `appintentsmetadataprocessor` estrae le
    /// stringhe staticamente, senza mai eseguire il nostro codice (vedi
    /// `AddExpenseIntent`). Non si legge da nessuna parte — un intent di
    /// bottone non compare fra le scorciatoie — ma senza il target non compila.
    static var title: LocalizedStringResource = "Show other transactions"
    /// Il tocco deve girare pagina e finire lì: aprire l'app è ciò che fa già
    /// il resto del widget.
    static var openAppWhenRun: Bool = false

    @Parameter(title: "Delta") var delta: Int
    @Parameter(title: "Pages") var pages: Int
    /// `PagedList.rawValue`. Stringa e non enum: un tipo custom in un
    /// `@Parameter` vuole conformarsi ad `AppEnum`, che e' molta cerimonia per
    /// scegliere fra due valori.
    @Parameter(title: "List") var list: String

    init() {
        delta = 1
        pages = 1
        list = PagedList.recent.rawValue
    }

    init(list: PagedList, delta: Int, pages: Int) {
        self.delta = delta
        self.pages = pages
        self.list = list.rawValue
    }

    func perform() async throws -> some IntentResult {
        let quale = PagedList(rawValue: list) ?? .recent
        RecentPage.advance(quale, by: delta, pagine: pages)
        // Solo il widget toccato, non `reloadAllTimelines()`: ridisegnare anche
        // gli altri a ogni freccia è esattamente la spesa che rendeva scattosa
        // la schermata dei widget.
        WidgetCenter.shared.reloadTimelines(ofKind: quale.widgetKind)
        return .result()
    }
}

/// «‹ 1/3 ›» in testa all'elenco.
///
/// 🔴 **Il numero di pagina non è decorazione: è l'unica cosa che dice che
/// esiste altro da vedere.** Due frecce sole si possono leggere come ornamento
/// e restare non toccate — è successo con la sfumatura ai lati delle linguette
/// dei Report, che c'era e nessuno vedeva. «1/3» non si può fraintendere.
///
/// I bottoni dentro un widget esistono da iOS 17. Su iOS 16 non compare nulla e
/// il widget mostra la prima pagina, cioè esattamente com'era prima.
struct PagingArrows: View {
    let page: Int
    let pagine: Int
    var list: PagedList = .recent

    var body: some View {
        if #available(iOS 17.0, *) {
            HStack(spacing: 2) {
                freccia("chevron.left", delta: -1)
                Text("\(page % max(pagine, 1) + 1)/\(pagine)")
                    .font(.system(size: 9, design: .rounded))
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
                freccia("chevron.right", delta: 1)
            }
        }
    }

    @available(iOS 17.0, *)
    private func freccia(_ nome: String, delta: Int) -> some View {
        Button(intent: RecentPageIntent(list: list, delta: delta, pages: pagine)) {
            Image(systemName: nome)
                .font(.system(size: 9, weight: .semibold))
                // L'area toccabile è più larga del disegno: una punta di
                // freccia di nove punti è sotto ai 44 raccomandati, e su un
                // widget un tocco mancato apre l'app invece di girare pagina.
                .frame(width: 22, height: 22)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .foregroundStyle(.secondary)
    }
}
