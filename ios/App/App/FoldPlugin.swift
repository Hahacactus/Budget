import Capacitor
import UIKit

/// Plugin LOCALE "Fold" — dice alla pagina se l'iPhone Duo è SEMI-PIEGATO e
/// dove passa la piega: allora le finestre si aprono nella metà destra, invece
/// che a cavallo della piega (deciso il 24 settembre).
///
/// Cerniera (`UIHingeInteraction`) e piega (`reservedRegions(kind: .division)`)
/// esistono solo nell'SDK 27.1. Compilando col 27.0 questo codice non c'è, e non
/// serve: così compilata, sul Duo l'app gira in una finestra di compatibilità.
/// ⚠️ Lo decide `canImport(UIKit.UIHingeInteraction)`, vero solo con l'SDK che
/// ha quell'header: il compilatore Swift dei due Xcode è lo stesso, e
/// `#if compiler` non li distingue.
///
/// Registrato a mano in `MainViewController.capacitorDidLoad()`, che chiama
/// anche `observeHinge` e `refresh()`.
@objc(FoldPlugin)
public class FoldPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "FoldPlugin"
    public let jsName = "Fold"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise)
    ]

    /// Cerniera parzialmente aperta: il Duo tenuto «a libro».
    private var halfOpen = false
    private var last: NSDictionary?

    /// get() → { split: false } oppure { split: true, start, end }: i bordi
    /// della piega in punti, cioè px CSS, dal bordo sinistro del WebView.
    @objc func get(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(self.state())
        }
    }

    /// Segue la cerniera sulla vista che contiene il WebView. L'interazione
    /// risponde subito con lo stato iniziale, poi a ogni movimento.
    func observeHinge(on view: UIView) {
        #if canImport(UIKit.UIHingeInteraction)
        guard #available(iOS 27.1, *) else { return }
        view.addInteraction(UIHingeInteraction { [weak self] _, update in
            self?.halfOpen = update.hinge?.status == .partiallyOpen
            self?.refresh()
        })
        #endif
    }

    /// Avvisa la pagina solo quando qualcosa cambia davvero.
    func refresh() {
        let now = state() as NSDictionary
        guard now != last else { return }
        last = now
        notifyListeners("change", data: state())
    }

    private func state() -> [String: Any] {
        #if canImport(UIKit.UIHingeInteraction)
        if #available(iOS 27.1, *), halfOpen, let web = webView {
            // Dove iOS dice che il contenuto va diviso; se non lo dice, la
            // piega sta a metà dello SCHERMO (non della finestra).
            let fold = web.reservedRegions(kind: .division).first(where: \.isActive)?.frame
                ?? screenMiddle(in: web)
            // La piega deve cadere DENTRO la finestra: in Split View l'app sta
            // su una metà e la piega è il suo bordo, e non c'è niente da evitare.
            if let fold, fold.minX > 24, fold.maxX < web.bounds.width - 24 {
                // In px CSS: col testo di sistema più grande la pagina è
                // ingrandita (MainViewController.publishTextScale) e 1 pt ≠ 1 px.
                let z = web.scrollView.zoomScale
                return ["split": true, "start": Double(fold.minX / z), "end": Double(fold.maxX / z)]
            }
        }
        #endif
        return ["split": false]
    }

    private func screenMiddle(in web: UIView) -> CGRect? {
        guard let screen = web.window?.windowScene?.screen else { return nil }
        let x = web.convert(CGPoint(x: screen.bounds.midX, y: 0), from: screen.coordinateSpace).x
        return CGRect(x: x - 12, y: 0, width: 24, height: web.bounds.height)
    }
}
