import Foundation
import Capacitor
import AuthenticationServices
import Security

/// Credenziali del GESTORE PASSWORD DI SISTEMA (app Password / iCloud Keychain),
/// associate al dominio web via l'entitlement Associated Domains
/// (webcredentials:budget-sooty-theta.vercel.app + AASA sul sito). Così la
/// password di BudgetBase vive dove vivono tutte le altre: suggerita al login,
/// visibile nell'app Password, condivisa con Safari/Mac.
///
/// Metodi esposti al JS come plugin "SharedWebCredentials":
///  - request()                  → foglio di sistema "scegli una password
///                                 salvata" (ASAuthorizationPasswordRequest);
///                                 risolve { username, password } o rifiuta
///                                 con code "noCredentials"/"canceled".
///  - save({ domain, username, password })   → salva/aggiorna nel Portachiavi
///                                 iCloud associato al dominio.
///  - remove({ domain, username })           → elimina la credenziale.
///
/// NB: SecAddSharedWebCredential è deprecata da iOS 14 ma resta l'UNICA API
/// per scrivere una shared web credential da un'app (l'alternativa moderna,
/// il salvataggio automatico dei campi .newPassword, non esiste per i form
/// dentro un WKWebView con scheme custom). Funziona regolarmente.
@objc(SharedWebCredentialsPlugin)
public class SharedWebCredentialsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SharedWebCredentialsPlugin"
    public let jsName = "SharedWebCredentials"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
    ]

    // Il controller e la call vanno tenuti VIVI per tutta la durata del foglio
    // di sistema (ASAuthorizationController non li retiene).
    private var authDelegate: PasswordSheetDelegate?

    @objc func request(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let provider = ASAuthorizationPasswordProvider()
            let request = provider.createRequest()
            let controller = ASAuthorizationController(authorizationRequests: [request])
            let delegate = PasswordSheetDelegate(
                call: call,
                anchor: self.bridge?.viewController?.view.window
            ) { [weak self] in
                self?.authDelegate = nil
            }
            self.authDelegate = delegate
            controller.delegate = delegate
            controller.presentationContextProvider = delegate
            controller.performRequests()
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let domain = call.getString("domain"),
              let username = call.getString("username"),
              let password = call.getString("password") else {
            call.reject("missing domain/username/password")
            return
        }
        SecAddSharedWebCredential(domain as CFString, username as CFString, password as CFString) { error in
            if let error = error {
                call.reject(CFErrorCopyDescription(error) as String? ?? "save failed")
            } else {
                call.resolve()
            }
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        guard let domain = call.getString("domain"),
              let username = call.getString("username") else {
            call.reject("missing domain/username")
            return
        }
        // Password nil = eliminazione della credenziale (API documentata).
        SecAddSharedWebCredential(domain as CFString, username as CFString, nil) { error in
            if let error = error {
                call.reject(CFErrorCopyDescription(error) as String? ?? "remove failed")
            } else {
                call.resolve()
            }
        }
    }
}

/// Delegate del foglio "password salvate". Classe separata (non il plugin)
/// così ogni richiesta ha il suo ciclo di vita pulito.
private class PasswordSheetDelegate: NSObject, ASAuthorizationControllerDelegate,
    ASAuthorizationControllerPresentationContextProviding {
    private let call: CAPPluginCall
    private let anchor: UIWindow?
    private let onDone: () -> Void

    init(call: CAPPluginCall, anchor: UIWindow?, onDone: @escaping () -> Void) {
        self.call = call
        self.anchor = anchor
        self.onDone = onDone
    }

    func authorizationController(
        controller: ASAuthorizationController,
        didCompleteWithAuthorization authorization: ASAuthorization
    ) {
        defer { onDone() }
        guard let credential = authorization.credential as? ASPasswordCredential else {
            call.reject("unexpected credential type")
            return
        }
        call.resolve([
            "username": credential.user,
            "password": credential.password,
        ])
    }

    func authorizationController(
        controller: ASAuthorizationController,
        didCompleteWithError error: Error
    ) {
        defer { onDone() }
        let ns = error as NSError
        // 1001 = canceled dall'utente; 1004/altro con nessuna credenziale
        // salvata per il dominio → il JS ripiega sul form manuale in silenzio.
        if ns.code == ASAuthorizationError.canceled.rawValue {
            call.reject("canceled", "canceled")
        } else {
            call.reject(ns.localizedDescription, "noCredentials")
        }
    }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        return anchor ?? ASPresentationAnchor()
    }
}
