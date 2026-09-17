import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Mac (Designed for iPad): il runtime scala l'app al 77% e il testo del
        // WebView risulta sfocato, specie su display non-Retina. Il runtime
        // legge la preferenza per-app `iOSMacScaleFactor` (la stessa usata dal
        // tool PixelPerfect): 1 = risoluzione nativa. La scriviamo noi al primo
        // avvio su Mac — ha effetto dal lancio SUCCESSIVO. Solo se l'utente non
        // l'ha già personalizzata.
        if ProcessInfo.processInfo.isiOSAppOnMac,
           UserDefaults.standard.object(forKey: "iOSMacScaleFactor") == nil {
            UserDefaults.standard.set(Float(1), forKey: "iOSMacScaleFactor")
            UserDefaults.standard.removeObject(forKey: "UINSLastUsedWindowScaleFactor")
        }
        return true
    }

    // Con il ciclo di vita a scene i link e gli eventi di primo piano non passano
    // più da qui: vedi SceneDelegate.swift.
    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }

}
