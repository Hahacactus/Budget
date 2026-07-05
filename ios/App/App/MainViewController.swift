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
    }
}
