import AppIntents
import Foundation

// =============================================================================
// AddExpenseIntent.swift — «Ehi Siri, aggiungi 12 euro bar».
// =============================================================================
// La scorciatoia NON scrive il movimento, e non è una scelta di comodo: un
// movimento si scrive cifrato con la chiave del suo conto, e quella chiave nasce
// dalla password dentro l'app. Una scorciatoia che scrivesse davvero dovrebbe
// portarsi dietro le chiavi — e allora la cifratura end-to-end non sarebbe più
// tale, perché un processo fuori dall'app potrebbe leggere i dati.
//
// Quindi qui si depositano due valori nel contenitore condiviso e si apre l'app,
// che li ritira (`siri-inbox-handler.tsx`) e apre il modulo già compilato. Un
// tocco su Salva e il movimento entra per la strada di sempre.
//
// ⚠️ iOS 16+. L'app supporta ancora iOS 15: lì la scorciatoia semplicemente non
// compare, e non c'è niente da spiegare all'utente perché non la vede proprio.
// =============================================================================

@available(iOS 16.0, *)
struct AddExpenseIntent: AppIntent {
    static var title: LocalizedStringResource = "Aggiungi una spesa"

    static var description = IntentDescription(
        "Apre BudgetBase con una nuova spesa già compilata, pronta da salvare."
    )

    /// L'app si apre SEMPRE. È il punto dell'intera scorciatoia: la spesa entra
    /// per davvero, subito e cifrata, invece di restare in un limbo da cui
    /// emergerebbe chissà quando.
    static var openAppWhenRun: Bool = true

    @Parameter(title: "Importo", requestValueDialog: "Quanto hai speso?")
    var amount: Double

    @Parameter(title: "Dove", requestValueDialog: "Dove?")
    var vendor: String?

    static var parameterSummary: some ParameterSummary {
        Summary("Aggiungi una spesa di \(\.$amount) a \(\.$vendor)")
    }

    func perform() async throws -> some IntentResult {
        // Un importo negativo o zero non è una spesa. Si esce senza depositare
        // niente: l'app si aprirà sulla sua schermata normale, che è meglio di
        // un modulo con dentro un numero assurdo.
        guard amount > 0, let defaults = WidgetShared.defaults() else {
            return .result()
        }
        defaults.set(amount, forKey: WidgetShared.pendingAmountKey)
        defaults.set(
            (vendor ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
            forKey: WidgetShared.pendingVendorKey
        )
        return .result()
    }
}

/// Le frasi che Siri riconosce senza che l'utente configuri niente.
///
/// ⚠️ Ogni frase DEVE contenere `\(.applicationName)`: è una richiesta del
/// sistema, non una convenzione — senza, le scorciatoie non vengono registrate
/// affatto e Siri risponde che non capisce, senza nessun errore in compilazione.
///
/// ⚠️ Le frasi sono in ITALIANO e basta. Localizzarle vorrebbe dire un String
/// Catalog nel target dell'app: finché non c'è, su un telefono in inglese la
/// scorciatoia esiste ma si evoca con le parole italiane. Il resto dell'app
/// resta bilingue: questo riguarda solo ciò che si dice a Siri.
@available(iOS 16.0, *)
struct BudgetBaseShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: AddExpenseIntent(),
            phrases: [
                "Aggiungi una spesa a \(.applicationName)",
                "Segna una spesa su \(.applicationName)",
                "Nuova spesa in \(.applicationName)"
            ],
            shortTitle: "Aggiungi una spesa",
            systemImageName: "eurosign.circle"
        )
    }
}
