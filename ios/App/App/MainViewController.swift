import Capacitor
import UIKit

/// Sottoclasse del bridge Capacitor per registrare i plugin LOCALI dell'app
/// (quelli NON installati da npm, come `VisionOcr`). L'auto-registrazione di
/// Capacitor (`registerPlugins()`) copre solo i plugin-pacchetto elencati in
/// `capacitor.config.json`; i plugin locali vanno registrati esplicitamente qui
/// con `registerPluginInstance` (che, a differenza di `registerPluginType`, NON
/// è un no-op quando l'auto-registrazione è attiva).
class MainViewController: CAPBridgeViewController {
    private let verticalBar = VerticalBarPlugin()
    private let fold = FoldPlugin()

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VisionOcrPlugin())
        bridge?.registerPluginInstance(SharedWebCredentialsPlugin())
        bridge?.registerPluginInstance(FileExporterPlugin())
        bridge?.registerPluginInstance(WidgetBridgePlugin())
        bridge?.registerPluginInstance(verticalBar)
        bridge?.registerPluginInstance(fold)
        bridge?.registerPluginInstance(AgeRangePlugin())
    }

    // La barra verticale del Duo compare, sparisce o cambia lato insieme alla
    // sua safe area, alle dimensioni della finestra (aprire o chiudere il
    // telefono, ruotarlo, Split View) e alle size class: tre ganci, e i
    // plugin avvisano la pagina solo se qualcosa è cambiato davvero. La
    // piega segue anche la cerniera (`fold.observeHinge`).
    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        verticalBar.refresh()
        fold.refresh()
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: nil) { [weak self] _ in
            self?.verticalBar.refresh()
            self?.fold.refresh()
        }
    }

    /// Ogni indirizzo interno riceve la sua pagina, non la dashboard: vedi
    /// `StaticExportRouter`.
    override func router() -> Router {
        StaticExportRouter()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        // Ripristina il rimbalzo elastico iOS ("rubber-band") su tutte le
        // pagine: dà il feedback di fine-contenuto e fa sembrare l'app viva,
        // non bloccata. `alwaysBounceVertical` fa rimbalzare anche le pagine
        // corte, come nelle app native classiche.
        if let scrollView = webView?.scrollView {
            scrollView.bounces = true
            scrollView.alwaysBounceVertical = true
            // Solo verticale: niente rimbalzo orizzontale (lato CSS c'è anche
            // overscroll-behavior-x: none).
            scrollView.alwaysBounceHorizontal = false
        }
        registerForTraitChanges(
            [UITraitHorizontalSizeClass.self, UITraitVerticalSizeClass.self, UITraitLayoutDirection.self]
        ) { (self: Self, _: UITraitCollection) in
            self.verticalBar.refresh()
            self.fold.refresh()
        }
        // …e i tratti da cui dipende il lato della barra, l'aggancio che
        // indica Apple: all'avvio il Duo parte con le barre orizzontali e
        // passa a quella verticale subito dopo, e il cambio arriva da qui.
        #if canImport(UIKit.UIHingeInteraction)
        if #available(iOS 27.1, *) {
            registerForTraitChanges(UITraitCollection.systemTraitsAffectingVerticalBarEdge) {
                (self: Self, _: UITraitCollection) in
                self.verticalBar.refresh()
            }
        }
        #endif
        fold.observeHinge(on: view)
    }
}
