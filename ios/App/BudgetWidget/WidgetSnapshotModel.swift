import Foundation
import SwiftUI

// =============================================================================
// WidgetSnapshotModel.swift — l'altra metà del contratto con l'app.
// =============================================================================
// Rispecchia `WidgetSnapshot` di `src/lib/widget/snapshot.ts`. Se di là si
// aggiunge un campo, di qua va aggiunto qui — ma NON è un obbligo simmetrico:
// i campi in più che arrivano dall'app vengono ignorati senza rompere niente,
// mentre un campo che il widget si aspetta e non arriva farebbe fallire tutta
// la decodifica e svuoterebbe il widget. Da qui la regola: tutto opzionale o
// con un valore di ripiego, tranne la versione.
// =============================================================================

struct WidgetAccount: Codable, Hashable {
    var name: String
    var color: String
    var balance: Double
}

struct WidgetRecent: Codable, Hashable {
    var date: String
    var vendor: String
    var category: String?
    var amount: Double
    var income: Bool
}

struct WidgetMonth: Codable, Hashable {
    var key: String
    var spent: Double
    var income: Double
    var budget: Double
    var budgetSpent: Double

    /// Quanto del budget è stato consumato, 0…∞. `nil` quando non c'è budget:
    /// distinto da "zero speso", che è tutt'altra cosa e va mostrato diverso.
    var ratio: Double? {
        guard budget > 0 else { return nil }
        return budgetSpent / budget
    }
}

struct WidgetBalance: Codable, Hashable {
    var total: Double
    var accounts: [WidgetAccount]
}

/// Le parole accanto ai numeri, già tradotte dall'app.
///
/// ⚠️ Arrivano dalla fotografia e non da un file di localizzazione qui dentro,
/// per un motivo che si vede solo in un caso preciso: la lingua di
/// un'estensione la decide il TELEFONO, quella dell'app la sceglie l'utente
/// nelle impostazioni. Chi tiene BudgetBase in italiano su un iPhone in inglese
/// si troverebbe il widget inglese appoggiato a un'app italiana, sulla stessa
/// schermata. Costa mezzo kilobyte ed è la fine del problema.
struct WidgetLabels: Codable, Hashable {
    var spent: String
    var budget: String
    var left: String
    var perDay: String
    var balance: String
    var recent: String
    var income: String
    var updated: String
    var noBudget: String
}

extension WidgetLabels {
    /// Le parole da usare quando una fotografia NON c'è: appena installato,
    /// dopo un'uscita dall'account, o nella galleria di scelta dei widget.
    ///
    /// È l'unico punto in cui la lingua si prende dal telefono, e non c'è
    /// alternativa: senza fotografia non si sa cosa l'utente abbia scelto
    /// nell'app. Due lingue scritte a mano invece di un impianto di
    /// localizzazione, perché sono nove parole che si vedono per pochi secondi.
    static var fallback: WidgetLabels {
        return DeviceLanguage.isItalian
            ? WidgetLabels(
                spent: "Speso questo mese", budget: "Budget", left: "rimasti",
                perDay: "al giorno", balance: "Saldo", recent: "Ultimi movimenti",
                income: "Entrate", updated: "aggiornato",
                noBudget: "Nessun budget impostato")
            : WidgetLabels(
                spent: "Spent this month", budget: "Budget", left: "left",
                perDay: "per day", balance: "Balance", recent: "Recent",
                income: "Income", updated: "updated", noBudget: "No budget set")
    }

    /// L'invito ad aprire l'app, quando non c'è ancora niente da mostrare.
    static var openApp: String {
        DeviceLanguage.isItalian ? "Apri BudgetBase" : "Open BudgetBase"
    }
}

/// La lingua del telefono, per quando la fotografia non c'è.
///
/// 🔴 Non `Locale.current`: l'estensione è dichiarata solo in inglese
/// (`CFBundleDevelopmentRegion` en, nessuna traduzione nel bundle), e iOS le
/// dà quindi `en_IT` anche su un iPhone in italiano. Le lingue scelte
/// dall'utente nelle Impostazioni stanno in `preferredLanguages`.
enum DeviceLanguage {
    static var identifier: String { Locale.preferredLanguages.first ?? "en" }
    static var isItalian: Bool { identifier.hasPrefix("it") }
}

struct WidgetSnapshot: Codable, Hashable {
    var v: Int
    var updatedAt: String
    var locale: String
    var currency: String
    var month: WidgetMonth
    var balance: WidgetBalance
    var recent: [WidgetRecent]
    var labels: WidgetLabels

    /// La versione che questa estensione sa leggere. Se non combacia si mostra
    /// "apri l'app" invece di numeri interpretati male: l'app e il widget si
    /// aggiornano insieme, ma fra lo scaricamento e il primo avvio c'è una
    /// finestra in cui in memoria c'è ancora il widget vecchio.
    static let supportedVersion = 1

    static func load() -> WidgetSnapshot? {
        guard
            let raw = WidgetShared.defaults()?.string(forKey: WidgetShared.snapshotKey),
            let data = raw.data(using: .utf8),
            let decoded = try? JSONDecoder().decode(WidgetSnapshot.self, from: data),
            decoded.v == supportedVersion
        else { return nil }
        return decoded
    }

    /// Il campione che iOS mostra nella galleria di scelta dei widget, e che
    /// compare per un istante mentre il widget vero si carica. Numeri
    /// verosimili e non zeri: una galleria piena di "0,00 €" non fa capire a
    /// cosa serva il widget.
    static var placeholder: WidgetSnapshot {
        WidgetSnapshot(
            v: supportedVersion,
            updatedAt: ISO8601DateFormatter().string(from: Date()),
            locale: DeviceLanguage.identifier,
            currency: "EUR",
            month: WidgetMonth(key: "2026-08", spent: 842, income: 2100, budget: 1200, budgetSpent: 960),
            balance: WidgetBalance(total: 4210, accounts: [
                WidgetAccount(name: "Principale", color: "#3B82F6", balance: 3120),
                WidgetAccount(name: "Risparmi", color: "#22C55E", balance: 1090)
            ]),
            recent: [
                WidgetRecent(date: "2026-08-12", vendor: "Supermercato", category: "Spesa", amount: 43.20, income: false),
                WidgetRecent(date: "2026-08-11", vendor: "Bar", category: "Fuori casa", amount: 4.50, income: false),
                WidgetRecent(date: "2026-08-10", vendor: "Stipendio", category: nil, amount: 2100, income: true)
            ],
            labels: .fallback
        )
    }
}

// -----------------------------------------------------------------------------
// Formattazione — la lingua e la valuta le decide l'APP, non il telefono.
// -----------------------------------------------------------------------------
// Chi tiene l'app in italiano su un telefono in inglese ha fatto una scelta, e
// il widget deve rispettarla: sono la stessa app, uno accanto all'altro sulla
// stessa schermata.

/// Formattatori COSTRUITI UNA VOLTA e riusati.
///
/// 🔴 `NumberFormatter` e `DateFormatter` sono fra gli oggetti più cari di
/// Foundation da istanziare: dietro c'è ICU, e costruirne uno costa ordini di
/// grandezza più del formattare. Prima se ne creava uno **per ogni numero
/// scritto**: un widget grande stampa una dozzina di importi, e in una
/// schermata di widget ce ne stanno tre. Sono le allocazioni che rendevano
/// scattosa la pagina dei widget dopo averne aggiunti (segnalato il 12 agosto).
///
/// La chiave tiene dentro tutto ciò che cambia il risultato: lingua, valuta e
/// numero di decimali. Un dizionario e non un singolo formattatore riusato e
/// riconfigurato, perché riconfigurarne uno costa quasi quanto crearlo.
///
/// ⚠️ Nessun blocco di sincronizzazione: le viste dei widget si disegnano sul
/// thread principale. Se un domani qualcosa formattasse fuori da lì, questa
/// cache va protetta.
private enum Formatters {
    private static var numeri: [String: NumberFormatter] = [:]
    private static var date: [String: DateFormatter] = [:]

    static func currency(locale: String, code: String, decimals: Int) -> NumberFormatter {
        let key = "c|\(locale)|\(code)|\(decimals)"
        if let f = numeri[key] { return f }
        let f = NumberFormatter()
        f.numberStyle = .currency
        f.locale = Locale(identifier: locale)
        f.currencyCode = code
        f.maximumFractionDigits = decimals
        f.minimumFractionDigits = decimals
        numeri[key] = f
        return f
    }

    static func percent(locale: String) -> NumberFormatter {
        let key = "p|\(locale)"
        if let f = numeri[key] { return f }
        let f = NumberFormatter()
        f.numberStyle = .percent
        f.locale = Locale(identifier: locale)
        f.maximumFractionDigits = 0
        numeri[key] = f
        return f
    }

    /// `pattern` vuoto = ora breve secondo la lingua; altrimenti un formato fisso.
    static func date(locale: String, pattern: String) -> DateFormatter {
        let key = "d|\(locale)|\(pattern)"
        if let f = date[key] { return f }
        let f = DateFormatter()
        f.locale = Locale(identifier: locale)
        if pattern.isEmpty {
            f.timeStyle = .short
            f.dateStyle = .none
        } else {
            f.dateFormat = pattern
        }
        date[key] = f
        return f
    }

    /// Due varianti: con e senza i millisecondi. `Date.toISOString()` del
    /// JavaScript li mette sempre, ma un parser che non li aspetta restituisce
    /// nil invece di ignorarli — e il widget resterebbe senza l'ora.
    static let isoConMillis: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
    static let isoSenzaMillis = ISO8601DateFormatter()
}

extension WidgetSnapshot {
    func money(_ value: Double, compact: Bool = false) -> String {
        // Sullo spazio stretto (widget piccolo, schermata di blocco) i decimali
        // sono i primi a cadere: "1.234 €" si legge, "1.234,56 €" troncato a
        // metà no.
        Formatters.currency(locale: locale, code: currency, decimals: compact ? 0 : 2)
            .string(from: NSNumber(value: value)) ?? "—"
    }

    func percent(_ ratio: Double) -> String {
        Formatters.percent(locale: locale).string(from: NSNumber(value: ratio)) ?? "—"
    }

    /// "aggiornato alle 14:32" / "aggiornato il 10 ago".
    ///
    /// ⚠️ Non è decorazione. Il widget mostra la situazione all'ULTIMA APERTURA
    /// dell'app — non può fare altrimenti, non sapendo decifrare i dati — e un
    /// numero vecchio che non dice di esserlo è una bugia. Con la data lì
    /// sotto, l'utente sa quanto fidarsi.
    var freshness: String {
        guard let date = Formatters.isoConMillis.date(from: updatedAt)
            ?? Formatters.isoSenzaMillis.date(from: updatedAt) else { return "" }
        let pattern = Calendar.current.isDateInToday(date) ? "" : "d MMM"
        return Formatters.date(locale: locale, pattern: pattern).string(from: date)
    }
}

// -----------------------------------------------------------------------------

extension Color {
    /// "#3B82F6" → Color. Il ripiego è grigio e non `.clear`: un pallino
    /// invisibile sembrerebbe un difetto di disegno, uno grigio si legge come
    /// "senza colore".
    init(hex: String) {
        let cleaned = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
        guard cleaned.count == 6, let value = UInt64(cleaned, radix: 16) else {
            self = .gray
            return
        }
        self.init(
            .sRGB,
            red: Double((value >> 16) & 0xFF) / 255,
            green: Double((value >> 8) & 0xFF) / 255,
            blue: Double(value & 0xFF) / 255,
            opacity: 1
        )
    }
}
