import Capacitor
import UIKit
import WebKit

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
        publishTextScale()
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
        if ProcessInfo.processInfo.isiOSAppOnMac, let web = webView {
            hideKeyboardBarOnMac(web)
        }
        NotificationCenter.default.addObserver(
            forName: UIContentSizeCategory.didChangeNotification, object: nil, queue: .main
        ) { [weak self] _ in
            self?.publishTextScale()
        }
    }

    /// Sul Mac (app per iPad) un campo col cursore faceva comparire in fondo
    /// la barra della tastiera (frecce e «Fine»): la pagina si alzava, e il
    /// clic successivo, che toglieva il cursore e quindi la barra, cadeva su
    /// una pagina appena tornata giù e andava perso (4 novembre: la ✕ andava
    /// premuta due volte). Con la tastiera vera la barra non serve: al
    /// contenuto del WebView si toglie la barra e le scorciatoie.
    /// Sull'iPhone resta com'è. Il metodo è quello del plugin Keyboard di
    /// Capacitor: una sottoclasse al volo della vista interna di WebKit.
    private func hideKeyboardBarOnMac(_ web: WKWebView) {
        guard let content = web.scrollView.subviews.first(where: {
            String(describing: type(of: $0)).hasPrefix("WKContent")
        }) else { return }
        content.inputAssistantItem.leadingBarButtonGroups = []
        content.inputAssistantItem.trailingBarButtonGroups = []
        let base: AnyClass = type(of: content)
        let name = "\(NSStringFromClass(base))_BBNoBar"
        var sub: AnyClass? = NSClassFromString(name)
        if sub == nil, let made = objc_allocateClassPair(base, name, 0) {
            let none: @convention(block) (AnyObject) -> UIView? = { _ in nil }
            class_addMethod(
                made, #selector(getter: UIResponder.inputAccessoryView),
                imp_implementationWithBlock(none), "@@:"
            )
            objc_registerClassPair(made)
            sub = made
        }
        if let sub { object_setClass(content, sub) }
    }

    /// Il testo segue la dimensione scelta in Impostazioni › Schermo e
    /// luminosità › Dimensioni testo (Dynamic Type). Qui si calcola solo il
    /// fattore; lo applica la pagina (`lib/text-scale.ts`) ingrandendo il
    /// viewport, così testo, spazi e bottoni crescono insieme e l'impaginazione
    /// si ridispone. ⚠️ Non `WKWebView.pageZoom`: su iOS ingrandisce senza
    /// ridisporre, e la pagina esce dallo schermo a destra (provato).
    /// Arriva prima di ogni script della pagina (user script a inizio
    /// documento), così il primo disegno è già della misura giusta; a un
    /// cambio con l'app aperta si aggiunge uno script nuovo (l'ultimo vince
    /// ai ricaricamenti) e si avvisa la pagina.
    private var textScale: CGFloat = 0

    private func publishTextScale() {
        let traits = UITraitCollection(preferredContentSizeCategory: UIApplication.shared.preferredContentSizeCategory)
        let body = UIFontMetrics(forTextStyle: .body).scaledValue(for: 17, compatibleWith: traits)
        // ⚠️ Tetto a 1,35, la più grande prima delle dimensioni «accessibilità»:
        // su un iPhone da 375 pt la pagina resta larga 278 px. Minimo 0,88
        // («piccolo»).
        let scale = (min(max(body / 17, 0.88), 1.35) * 100).rounded() / 100
        guard scale != textScale, let web = webView else { return }
        let first = textScale == 0
        textScale = scale
        let js = "window.__bbTextScale=\(scale);window.__bbApplyTextScale&&window.__bbApplyTextScale();"
        web.configuration.userContentController.addUserScript(
            WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
        if !first { web.evaluateJavaScript(js) }
    }
}
