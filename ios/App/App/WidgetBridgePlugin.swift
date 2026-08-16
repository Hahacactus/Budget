import Foundation
import Capacitor
import WidgetKit

/// Plugin LOCALE "WidgetBridge" — l'unico canale fra il JavaScript dell'app e i
/// widget in home.
///
/// Il widget gira in un processo suo, senza WebView e senza la chiave di
/// cifratura: non può leggere i dati e nemmeno decifrarli. Quindi non li legge —
/// riceve da qui una fotografia già calcolata (vedi `src/lib/widget/snapshot.ts`)
/// e si limita a dipingerla.
///
/// Registrato a mano in `MainViewController.capacitorDidLoad()`: i plugin locali
/// non si auto-registrano (vedi VisionOcrPlugin).
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takePendingExpense", returnType: CAPPluginReturnPromise)
    ]

    /// sync({ json }) → deposita la fotografia e fa ridisegnare i widget.
    @objc func sync(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("json mancante")
            return
        }
        guard let defaults = WidgetShared.defaults() else {
            // Entitlement App Group assente dal profilo: non è un errore
            // dell'utente e non ha una via d'azione. Si risolve senza fingere
            // che sia andata bene? No: risolvere e basta manterrebbe il lato JS
            // all'oscuro. Ma nemmeno reject, perché lì è già tutto in try/catch
            // silenzioso. Meglio dire com'è andata.
            call.reject("App Group non disponibile")
            return
        }
        defaults.set(json, forKey: WidgetShared.snapshotKey)
        reloadWidgets()
        call.resolve()
    }

    /// clear() → svuota tutto. Chiamata all'uscita dall'account.
    ///
    /// ⚠️ Non è cortesia: senza, i numeri di chi esce restano sulla home del
    /// telefono per il prossimo che accede, e — con i widget della schermata di
    /// blocco — perfino senza sbloccarlo. Si porta via anche l'eventuale spesa
    /// dettata a Siri e mai raccolta, che appartiene a chi sta uscendo.
    @objc func clear(_ call: CAPPluginCall) {
        guard let defaults = WidgetShared.defaults() else {
            call.resolve()
            return
        }
        defaults.removeObject(forKey: WidgetShared.snapshotKey)
        defaults.removeObject(forKey: WidgetShared.pendingAmountKey)
        defaults.removeObject(forKey: WidgetShared.pendingVendorKey)
        defaults.removeObject(forKey: WidgetShared.recentPageKey)
        defaults.removeObject(forKey: WidgetShared.accountPageKey)
        reloadWidgets()
        call.resolve()
    }

    /// takePendingExpense() → la spesa lasciata da Siri, UNA volta sola.
    ///
    /// Consumante di proposito: l'app torna in primo piano di continuo, e un
    /// valore che resta lì riaprirebbe il modulo precompilato a ogni ritorno con
    /// un «12 € bar» che l'utente non sa più da dove esca. Si cancella qui,
    /// nello stesso istante in cui si consegna, perché fra il leggere e il
    /// cancellare non ci sia una finestra in cui l'app muore e il valore resta.
    @objc func takePendingExpense(_ call: CAPPluginCall) {
        guard let defaults = WidgetShared.defaults(),
              defaults.object(forKey: WidgetShared.pendingAmountKey) != nil else {
            call.resolve([:])
            return
        }
        let amount = defaults.double(forKey: WidgetShared.pendingAmountKey)
        let vendor = defaults.string(forKey: WidgetShared.pendingVendorKey) ?? ""
        defaults.removeObject(forKey: WidgetShared.pendingAmountKey)
        defaults.removeObject(forKey: WidgetShared.pendingVendorKey)
        call.resolve(["amount": amount, "vendor": vendor])
    }

    /// `reloadAllTimelines` e non `reloadTimelines(ofKind:)`: i widget sono tre
    /// e leggono tutti la stessa fotografia, quindi quando cambia sono tutti da
    /// ridisegnare. Elencarli per nome vorrebbe dire un posto in più da
    /// aggiornare il giorno che se ne aggiunge un quarto — e dimenticarselo
    /// darebbe un widget che non si aggiorna mai, senza nessun errore.
    private func reloadWidgets() {
        WidgetCenter.shared.reloadAllTimelines()
    }
}
