import Capacitor
import Foundation

/// Serve a ogni indirizzo interno la SUA pagina dell'export statico.
///
/// Next scrive una pagina per rotta (`categories/index.html`), ma il router di
/// Capacitor risponde a ogni percorso senza estensione con la `index.html`
/// della radice, cioè la dashboard. Finché l'app parte da `/` non si vede; si
/// vede quando il WebView ricarica l'indirizzo in cui si trova — iOS chiude il
/// suo processo per liberare memoria mentre l'app sta in background, e
/// Capacitor ricarica — o quando il codice fa `location.assign("/login/")`.
/// Next idrata allora la dashboard sotto `/categories/` e la tiene in cache per
/// quell'indirizzo: la pagina resta la dashboard finché l'app non si riavvia.
///
/// Un percorso che l'export non conosce riceve ancora la radice, come prima.
struct StaticExportRouter: Router {
    var basePath: String = ""

    func route(for path: String) -> String {
        guard URL(fileURLWithPath: path).pathExtension.isEmpty else {
            return basePath + path
        }
        let root = basePath + "/index.html"
        // Per costruzione il percorso non risale, ma resta dentro `public/`
        // anche se un giorno arrivasse un `..`.
        if path.split(separator: "/").contains("..") { return root }
        let page = URL(fileURLWithPath: basePath + path)
            .appendingPathComponent("index.html").path
        return FileManager.default.fileExists(atPath: page) ? page : root
    }
}
