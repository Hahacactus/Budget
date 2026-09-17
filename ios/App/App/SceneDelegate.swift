import UIKit
import Capacitor

// Ciclo di vita a scene: obbligatorio dall'SDK di iOS 27. Senza, una build fatta
// con Xcode 27 si chiude all'avvio («UIScene life cycle is required»).
// ⚠️ I link (schema budgetbase://, link universali della mail, widget) arrivano
// QUI e non più in AppDelegate: i due metodi `application(_:open:)` e
// `application(_:continue:)` non vengono più chiamati da iOS.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        // MainViewController, non il CAPBridgeViewController del template:
        // è lui che registra i plugin locali (OCR, export, widget, password).
        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        // Ad app chiusa il link sta in connectionOptions: il proxy lo consegna
        // quando i plugin sono pronti e lo tiene per App.getLaunchUrl().
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
