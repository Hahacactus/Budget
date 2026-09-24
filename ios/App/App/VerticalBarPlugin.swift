import Capacitor
import UIKit

/// Plugin LOCALE "VerticalBar" — dice alla pagina su quale lato dello schermo
/// il sistema mette la sua barra verticale.
///
/// Sull'iPhone Duo (iOS 27.1) status bar e navigazione delle app non stanno in
/// alto ma su un LATO — sullo schermo esterno a destra, sotto il pollice — e
/// l'app sposta i suoi comandi dallo stesso lato. Lo dice
/// `UITraitCollection.verticalBarEdge`, che vale «nessuno» sugli iPhone normali,
/// sugli iPad e dovunque il sistema non usi la barra verticale.
///
/// Letto per NOME e non col simbolo: così il file compila anche con l'SDK 27.0,
/// e su un iOS che non conosce la proprietà la risposta è «nessuno». Un'app
/// compilata con l'SDK 27.0 gira sul Duo in una finestra di compatibilità, e lì
/// la barra verticale non la riguarda.
///
/// Registrato a mano in `MainViewController.capacitorDidLoad()` (i plugin
/// locali non si auto-registrano); è sempre `MainViewController` a chiamare
/// `refresh()` quando cambiano tratti, dimensioni o safe area.
@objc(VerticalBarPlugin)
public class VerticalBarPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VerticalBarPlugin"
    public let jsName = "VerticalBar"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise)
    ]

    private var lastEdge: String?

    /// get() → { edge: "left" | "right" | "none" }
    @objc func get(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["edge": self.currentEdge()])
        }
    }

    /// Avvisa la pagina solo quando il lato cambia davvero: chiudere o aprire
    /// il Duo, ruotarlo, entrare in Split View.
    func refresh() {
        let edge = currentEdge()
        guard edge != lastEdge else { return }
        lastEdge = edge
        notifyListeners("change", data: ["edge": edge])
    }

    private func currentEdge() -> String {
        guard let traits = bridge?.viewController?.traitCollection else { return "none" }
        return Self.edge(of: traits)
    }

    /// Lato FISICO, non leading/trailing: la pagina lo usa per mettere i
    /// comandi a sinistra o a destra, e deve tener conto della direzione di
    /// scrittura che vede UIKit.
    static func edge(of traits: UITraitCollection) -> String {
        let key = "verticalBarEdge"
        guard traits.responds(to: NSSelectorFromString(key)),
              let raw = traits.value(forKey: key) as? Int else { return "none" }
        let rtl = traits.layoutDirection == .rightToLeft
        // UIVerticalBarEdge: 0 non specificato, 1 leading, 2 trailing.
        switch raw {
        case 1: return rtl ? "right" : "left"
        case 2: return rtl ? "left" : "right"
        default: return "none"
        }
    }
}
