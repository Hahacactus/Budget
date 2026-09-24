import Foundation
#if canImport(FoundationModels)
import FoundationModels

/// Apple Intelligence sulla scansione: dal testo OCR dello scontrino ricava il
/// NOME del negozio e il TIPO di esercente, e basta. Importo e data restano al
/// parser JS (`src/lib/ocr/parse.ts`): sul corpus di prova il modello del
/// telefono sbagliava 4 totali su 24, il parser nessuno.
///
/// Gira SUL TELEFONO (SystemLanguageModel): niente rete, niente limiti
/// giornalieri, il testo non esce dal dispositivo. Ogni errore — modello
/// assente o ancora in download, lingua, guardrail, tempi — lo gestisce il
/// chiamante tornando alla lettura di sempre.
///
/// ⚠️ Niente Capacitor qui: `scripts/eval-receipt-ai.sh` compila QUESTO file
/// sul Mac e lo misura sul corpus, così le istruzioni provate sono quelle che
/// viaggiano nell'app. Prima di cambiarle, rilanciarlo.
@available(iOS 26.0, macOS 26.0, *)
enum ReceiptReader {
    /// Le voci sono gli stessi `MerchantKind` di `suggest.ts`, più `other`.
    @Generable
    enum ShopType: String {
        case groceries, bar, restaurant, pharmacy, fuel, transport, utilities, home
        case electronics, clothing, sport, children, beauty, pets, books
        case entertainment, tobacco, parking, travel, car, other
    }

    @Generable
    struct Reading {
        // `merchant` NON è opzionale di proposito: con un `String?` il modello
        // rispondeva null su tutti gli scontrini. Se inventa, lo scarta il
        // controllo in JS (`groundedAiName`), che lo vuole stampato in testa.
        @Guide(description: "The shop name printed at the top: brand or sign, without S.R.L., S.P.A., DI … owner names")
        var merchant: String
        @Guide(description: "What the shop sells or does")
        var type: ShopType
    }

    // Esempi con nomi INVENTATI e assenti dal corpus: un esempio che cita un
    // negozio vero finiva nella risposta di scontrini che non lo nominavano.
    static let instructions = """
    You read shop receipts, mostly Italian ("scontrini"), from OCR text. The text can be messy: columns merged on one line, broken words, O instead of 0. Copy from the text; never invent.
    merchant: the shop's name, usually in the first lines. Skip bank names, card circuits, addresses, VAT numbers and "DOCUMENTO COMMERCIALE". Prefer the brand or sign over the company name. Drop legal suffixes and owner names ("PASTICCERIA LUCIA DI BIANCHI LUCIA & C. SAS" → "Pasticceria Lucia"). If the first line is only a category word ("TRATTORIA"), add the name on the next line ("Trattoria Da Nino").
    type: the shop category, from the merchant and the items bought. bar = cafés, coffee bars, pastry shops; restaurant = restaurants, pizzerias, fast food; groceries = supermarkets and food shops; home = hardware, DIY, furniture, household goods; travel = hotels and lodging.
    """

    static func makeSession() -> LanguageModelSession {
        LanguageModelSession(instructions: instructions)
    }

    static func read(_ text: String, with session: LanguageModelSession) async throws -> Reading {
        try await session.respond(
            to: "Receipt OCR text:\n\(text)",
            generating: Reading.self,
            options: GenerationOptions(samplingMode: .greedy)
        ).content
    }
}
#endif
