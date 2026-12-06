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
            detachWebKitFromKeyboard(web)
        } else if let web = webView {
            takeOverKeyboard(web)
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
        guard let content = contentView(of: web) else { return }
        content.inputAssistantItem.leadingBarButtonGroups = []
        content.inputAssistantItem.trailingBarButtonGroups = []
        let none: @convention(block) (AnyObject) -> UIView? = { _ in nil }
        override(content, suffix: "BBNoBar", #selector(getter: UIResponder.inputAccessoryView), none, "@@:")
    }

    private func contentView(of web: WKWebView) -> UIView? {
        web.scrollView.subviews.first { String(describing: type(of: $0)).hasPrefix("WKContent") }
    }

    /// Sostituisce un metodo della vista interna di WebKit con una
    /// sottoclasse fatta al volo (il metodo del plugin Keyboard di Capacitor).
    private func override(_ content: UIView, suffix: String, _ selector: Selector, _ block: Any, _ types: String) {
        let base: AnyClass = type(of: content)
        let name = "\(NSStringFromClass(base))_\(suffix)"
        var sub: AnyClass? = NSClassFromString(name)
        if sub == nil, let made = objc_allocateClassPair(base, name, 0) {
            class_addMethod(made, selector, imp_implementationWithBlock(block), types)
            objc_registerClassPair(made)
            sub = made
        }
        if let sub { object_setClass(content, sub) }
    }

    /// La tastiera la gestisce la pagina, non WebKit. Da solo il WebView, a
    /// tastiera che sale, spostava tutto per mostrare il campo e poi
    /// restringeva la parte visibile: la finestra del movimento faceva uno
    /// scatto con un lampo e finiva tagliata sopra la tastiera, che è
    /// trasparente e lasciava vedere la pagina sotto (iPhone, 13 novembre).
    /// Si tolgono a WebKit gli avvisi della tastiera (come fa il plugin
    /// Keyboard di Capacitor) e la pagina riceve altezza e durata PRIMA
    /// dell'animazione: `KeyboardSync` le dà alle finestre, che si muovono
    /// insieme alla tastiera. Sul Mac solo `detachWebKitFromKeyboard`.
    private func takeOverKeyboard(_ web: WKWebView) {
        detachWebKitFromKeyboard(web)
        // 🔴 E niente «mostra il campo» di WebKit: appena il campo prendeva il
        // fuoco, `_zoomToRevealFocusedElement` (non la tastiera: il suo primo
        // aggiornamento dell'editor) spostava tutta la vista di ~200 punti per
        // la Nota, anche oltre la fine della pagina, e la finestra fissa
        // restava indietro di un istante: il lampo (lldb sul simulatore, 13
        // novembre). Il campo lo porta in vista `KeyboardSync`.
        if let content = contentView(of: web) {
            let none: @convention(block) (AnyObject) -> Void = { _ in }
            override(content, suffix: "BBNoReveal", NSSelectorFromString("_zoomToRevealFocusedElement"), none, "v@:")
        }
        NotificationCenter.default.addObserver(
            self, selector: #selector(keyboardWillChangeFrame(_:)),
            name: UIResponder.keyboardWillChangeFrameNotification, object: nil
        )
    }

    /// WebKit smette di ascoltare la tastiera e la pagina smette di dedurla
    /// da `visualViewport` (`__bbNativeKeyboard`, `KeyboardSync`): da qui in
    /// poi l'altezza della tastiera la dà solo `keyboardWillChangeFrame`.
    /// 🔴 Anche sul Mac, dove non si iscrive niente e la tastiera vale sempre
    /// zero: lì una tastiera sullo schermo non c'è, ma WebKit riceveva
    /// comunque gli avvisi della tastiera dell'iPad e restringeva la parte
    /// visibile a metà schermo; la finestra del movimento finiva schiacciata
    /// in alto, tagliata sopra e sotto, spesso dopo la lente (utente con la
    /// 1.1, 6 dicembre).
    private func detachWebKitFromKeyboard(_ web: WKWebView) {
        for name in [
            UIResponder.keyboardWillShowNotification, UIResponder.keyboardWillHideNotification,
            UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardDidChangeFrameNotification,
        ] {
            NotificationCenter.default.removeObserver(web, name: name, object: nil)
        }
        web.configuration.userContentController.addUserScript(
            WKUserScript(source: "window.__bbNativeKeyboard=true;", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
    }

    @objc private func keyboardWillChangeFrame(_ note: Notification) {
        guard let web = webView,
              let end = (note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue,
              let screen = web.window?.windowScene?.screen
        else { return }
        let frame = web.convert(end, from: screen.coordinateSpace)
        // Agganciata in fondo copre da `minY` in giù; staccata (iPad, tastiera
        // mobile) o fuori schermo non copre niente.
        let docked = frame.maxY >= web.bounds.maxY - 1 && frame.height > 0
        let covered = docked ? max(0, web.bounds.maxY - frame.minY) : 0
        let seconds = note.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double ?? 0.25
        // In punti, con l'altezza del WebView: la pagina li porta in pixel CSS
        // (col testo grande non coincidono).
        web.evaluateJavaScript(
            "window.__bbKeyboard&&window.__bbKeyboard(\(covered),\(web.bounds.height),\(Int(seconds * 1000)))"
        )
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
