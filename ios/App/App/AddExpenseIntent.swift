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
//
// 🔴 **LE STRINGHE QUI DEVONO ESSERE LETTERALI, E IN INGLESE.**
// Non è una preferenza di stile. A build time gira `appintentsmetadataprocessor`,
// che ESTRAE staticamente ogni `LocalizedStringResource` per costruire i
// metadati che Siri e l'app Comandi leggono senza mai eseguire il nostro codice.
// Una stringa calcolata a runtime — un ternario sulla lingua del telefono, una
// funzione di supporto — lo fa fallire con «must be initialized with a call to
// its initializer or a string literal», e allora **l'intero target resta senza
// metadati**: la scorciatoia sparisce del tutto, non solo la traduzione.
// (Provato il 12 agosto: era il primo tentativo, e non compilava affatto.)
//
// Le traduzioni stanno quindi in `Localizable.xcstrings`, chiave = la frase
// inglese qui sotto. La lingua base del bundle è `en`
// (`CFBundleDevelopmentRegion`), e `it` è fra i `knownRegions` del progetto:
// servono entrambe, sennò il catalogo viene compilato e poi ignorato.
// ⚠️ Cambiando una stringa qui, va cambiata **anche la chiave** nel catalogo:
// non c'è nessun errore se non combaciano, compare solo l'inglese.
//
// ⚠️ Resta il fatto che qui la lingua la decide il TELEFONO, non le
// impostazioni dell'app — al contrario del widget, dove le etichette viaggiano
// nella fotografia. È inevitabile: la scorciatoia esiste nell'app Comandi anche
// prima che BudgetBase sia stata aperta la prima volta, quindi non c'è nessuna
// preferenza da leggere.
// =============================================================================

@available(iOS 16.0, *)
struct AddExpenseIntent: AppIntent {
    static var title: LocalizedStringResource = "Add an expense"

    static var description = IntentDescription(
        "Opens BudgetBase with a new expense already filled in, ready to save."
    )

    /// L'app si apre SEMPRE. È il punto dell'intera scorciatoia: la spesa entra
    /// per davvero, subito e cifrata, invece di restare in un limbo da cui
    /// emergerebbe chissà quando.
    static var openAppWhenRun: Bool = true

    @Parameter(title: "Amount", requestValueDialog: "How much did you spend?")
    var amount: Double

    @Parameter(title: "Where", requestValueDialog: "Where did you spend it?")
    var vendor: String?

    static var parameterSummary: some ParameterSummary {
        Summary("Add an expense of \(\.$amount) at \(\.$vendor)")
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
/// ℹ️ Italiano e inglese stanno nella STESSA lista, e non in due file di
/// localizzazione: le frasi sono letterali estratti a build time, quindi
/// elencarle tutte costa nulla e non c'è un ramo che possa sbagliare. Chi ha il
/// telefono in inglese e parla italiano (o viceversa) viene capito comunque;
/// Siri prova solo quelle della lingua in cui gli si parla, le altre restano
/// lì senza dare fastidio.
///
/// 🔴 **Siri riconosce SOLO queste frasi, alla lettera.** Non c'è nessuna
/// comprensione del linguaggio dietro: sono modelli fissi, e una variante non
/// elencata semplicemente non esiste. Da qui due conseguenze da ricordare
/// quando si segnala che «Siri non capisce»:
///   1. **il nome dell'app è obbligatorio** — «aggiungi un movimento» da solo
///      non può funzionare, e non è un difetto nostro: senza il nome Siri non
///      ha modo di sapere a quale app parlare, e infatti `\(.applicationName)`
///      è imposto dal sistema in ogni frase;
///   2. **le parole vanno indovinate in anticipo.** L'app chiama «movimenti»
///      ciò che qui si chiamava solo «spesa»: chi usa l'app dice la parola che
///      legge nell'app, e infatti la prima segnalazione è arrivata proprio con
///      «aggiungi un movimento». Aggiungere un sinonimo costa una riga: nel
///      dubbio si aggiunge.
@available(iOS 16.0, *)
struct BudgetBaseShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: AddExpenseIntent(),
            phrases: [
                // Italiano — «movimento» è la parola che si legge nell'app,
                // «spesa» quella che viene spontanea a voce: servono entrambe.
                "Aggiungi una spesa a \(.applicationName)",
                "Aggiungi un movimento a \(.applicationName)",
                "Segna una spesa su \(.applicationName)",
                "Nuova spesa in \(.applicationName)",
                "Nuovo movimento in \(.applicationName)",
                // English
                "Add an expense to \(.applicationName)",
                "Add a transaction to \(.applicationName)",
                "Log an expense in \(.applicationName)",
                "New expense in \(.applicationName)",
                "New transaction in \(.applicationName)"
            ],
            shortTitle: "Add an expense",
            systemImageName: "eurosign.circle"
        )
    }
}
