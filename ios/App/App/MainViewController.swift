import Capacitor
import UIKit

/// Sottoclasse del bridge Capacitor per registrare i plugin LOCALI dell'app
/// (quelli NON installati da npm, come `VisionOcr`). L'auto-registrazione di
/// Capacitor (`registerPlugins()`) copre solo i plugin-pacchetto elencati in
/// `capacitor.config.json`; i plugin locali vanno registrati esplicitamente qui
/// con `registerPluginInstance` (che, a differenza di `registerPluginType`, NON
/// è un no-op quando l'auto-registrazione è attiva).
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VisionOcrPlugin())
        bridge?.registerPluginInstance(SharedWebCredentialsPlugin())
        bridge?.registerPluginInstance(FileExporterPlugin())
        bridge?.registerPluginInstance(WidgetBridgePlugin())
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
    }
}
