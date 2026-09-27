import Capacitor
import StoreKit
import UIKit
#if canImport(DeclaredAgeRange)
import DeclaredAgeRange
#endif

/// Plugin LOCALE "AgeRange" — il controllo dell'età che alcune leggi degli
/// Stati Uniti (Texas SB2420, poi Utah, Louisiana, California…) chiedono a OGNI
/// app, fatto solo con lo strumento di Apple: la fascia d'età la conosce e la
/// verifica Apple, l'app la chiede e la rispetta. Nessun dato lascia il
/// telefono e niente si salva: la risposta la ricorda il sistema.
///
/// Scatta solo se valgono entrambe: store degli Stati Uniti (scelta
/// dell'utente, 27 settembre) e iOS che dice che per QUESTA persona la legge lo
/// richiede (`declaredAgeRangeRequired`; fra 26.2 e 26.4
/// `isEligibleForAgeFeatures`). Altrove, e su iOS senza queste API, risponde
/// `required: false` e non compare niente.
///
/// Negli USA l'età minima è 18 anni (Termini §1): niente minori, quindi niente
/// consenso dei genitori né revoche da gestire. Resta l'avviso agli ADULTI dei
/// cambi importanti (`acknowledgeUpdate`), che alcune leggi chiedono.
///
/// Registrato a mano in `MainViewController.capacitorDidLoad()`. Vuole
/// l'entitlement `com.apple.developer.declared-age-range` (App.entitlements).
@objc(AgeRangePlugin)
public class AgeRangePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AgeRangePlugin"
    public let jsName = "AgeRange"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "acknowledgeUpdate", returnType: CAPPluginReturnPromise)
    ]

    /// check() → { required: false } | { required: true, adult: Bool } |
    /// { required: true, declined: true } | { required: true, unavailable: true }.
    /// `unavailable` (servizio di Apple giù, niente rete) non blocca: si
    /// riprova al prossimo avvio.
    @objc func check(_ call: CAPPluginCall) {
        Task { @MainActor in
            call.resolve(await self.result())
        }
    }

    /// acknowledgeUpdate({ description }) → { done: Bool }. Mostra l'avviso di
    /// sistema di un cambio importante di Termini o Privacy, solo se per questa
    /// persona la legge lo chiede (`significantAppChangeRequiresAdultNotification`,
    /// iOS 26.4+, store USA). `done: true` anche quando non serve; `false` solo
    /// se l'avviso andava mostrato e non è stato possibile: si riprova.
    @objc func acknowledgeUpdate(_ call: CAPPluginCall) {
        let description = call.getString("description") ?? ""
        Task { @MainActor in
            call.resolve(["done": await self.acknowledge(description)])
        }
    }

    @MainActor private func acknowledge(_ description: String) async -> Bool {
        #if canImport(DeclaredAgeRange)
        guard #available(iOS 26.4, *) else { return true }
        guard await Storefront.current?.countryCode == "USA" else { return true }
        let service = AgeRangeService.shared
        do {
            guard try await service.requiredRegulatoryFeatures
                .contains(.significantAppChangeRequiresAdultNotification) else { return true }
            guard let scene = bridge?.viewController?.view.window?.windowScene else { return false }
            try await service.showSignificantUpdateAcknowledgment(in: scene, updateDescription: description)
            return true
        } catch {
            return false
        }
        #else
        return true
        #endif
    }

    @MainActor private func result() async -> [String: Any] {
        #if canImport(DeclaredAgeRange)
        guard #available(iOS 26.2, *) else { return ["required": false] }
        guard await Storefront.current?.countryCode == "USA" else { return ["required": false] }
        let service = AgeRangeService.shared
        do {
            let required: Bool
            if #available(iOS 26.4, *) {
                required = try await service.requiredRegulatoryFeatures.contains(.declaredAgeRangeRequired)
            } else {
                required = try await service.isEligibleForAgeFeatures
            }
            guard required else { return ["required": false] }
            guard let vc = bridge?.viewController else { return ["required": true, "unavailable": true] }
            switch try await service.requestAgeRange(ageGates: 18, in: vc) {
            case .sharing(let range):
                return ["required": true, "adult": (range.lowerBound ?? 0) >= 18]
            case .declinedSharing:
                return ["required": true, "declined": true]
            @unknown default:
                return ["required": true, "unavailable": true]
            }
        } catch {
            return ["required": true, "unavailable": true]
        }
        #else
        return ["required": false]
        #endif
    }
}
