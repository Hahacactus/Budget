import Foundation

// =============================================================================
// WidgetShared.swift — il contratto fra l'app e il suo widget.
// =============================================================================
// ⚠️ Questo file appartiene a DUE target (App e BudgetWidget). È l'unico modo
// perché i due lati non possano divergere: sono processi diversi che si parlano
// solo attraverso stringhe: se l'app scrivesse su "snapshot" e il widget
// leggesse "widgetSnapshot", non ci sarebbe nessun errore di compilazione —
// solo un widget eternamente vuoto, senza un posto dove andare a guardare.
//
// Se lo si sposta o rinomina, va rifatta l'appartenenza a ENTRAMBI i target.
// =============================================================================

enum WidgetShared {
    /// Il contenitore condiviso fra l'app e l'estensione. Deve combaciare con
    /// `com.apple.security.application-groups` nei DUE file .entitlements.
    ///
    /// ⚠️ Deve anche esistere sul portale sviluppatori: con la firma automatica
    /// lo registra Xcode da sé quando si aggiunge la capability, ma se il
    /// profilo non lo contiene la app si compila e poi NON riesce ad aprire il
    /// contenitore — `UserDefaults(suiteName:)` restituisce nil e non lancia
    /// niente. Da qui il log in `defaults()`: è l'unico sintomo che si avrebbe.
    static let appGroup = "group.app.iVault"

    /// La fotografia dei dati, JSON prodotto da `src/lib/widget/snapshot.ts`.
    static let snapshotKey = "snapshot"

    /// La spesa dettata a Siri e non ancora raccolta dall'app.
    /// Due chiavi separate e non un JSON: sono due valori, e passare da una
    /// codifica per due campi vorrebbe dire poter fallire nel decodificarli.
    static let pendingAmountKey = "pendingAmount"
    static let pendingVendorKey = "pendingVendor"

    /// La pagina mostrata dal widget «ultimi movimenti».
    ///
    /// ⚠️ È l'unico valore che l'ESTENSIONE scrive e l'app legge, al contrario
    /// di tutti gli altri: lo cambiano le frecce, che girano nel processo del
    /// widget. L'app lo tocca solo per azzerarlo all'uscita dall'account —
    /// senza, il prossimo che accede troverebbe il widget aperto a pagina 3.
    static let recentPageKey = "recentPage"

    /// La pagina mostrata dal widget «saldo», quando i conti non ci stanno
    /// tutti. Chiave separata da quella dei movimenti: sono due widget diversi
    /// che si sfogliano indipendentemente, e condividerne una sola farebbe
    /// girare pagina all'altro a ogni tocco.
    static let accountPageKey = "accountPage"

    /// `nil` quando l'App Group non è disponibile (entitlement mancante dal
    /// profilo di firma). Chi chiama deve reggerlo senza cadere: un widget che
    /// non si aggiorna è un fastidio, un'app che si chiude è un disastro.
    static func defaults() -> UserDefaults? {
        guard let defaults = UserDefaults(suiteName: appGroup) else {
            NSLog("[BudgetBase] App Group \(appGroup) non disponibile: il widget non si aggiornerà.")
            return nil
        }
        return defaults
    }
}
