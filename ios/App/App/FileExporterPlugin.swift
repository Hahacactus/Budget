import Foundation
import Capacitor
import UIKit

/// Plugin LOCALE "FileExporter" — SALVATAGGIO di un file già scritto nella
/// cache dell'app tramite UIDocumentPickerViewController(forExporting:), cioè
/// il pannello di sistema "Salva in File" (su iPhone/iPad) che su macOS
/// (Designed for iPad) diventa il classico pannello "Salva con nome". È la UX
/// corretta per gli export Excel: lo share sheet faceva percepire l'export
/// come "cosa da condividere", non da salvare.
/// Registrato a mano in MainViewController.capacitorDidLoad() (plugin locale,
/// niente auto-registrazione — vedi VisionOcrPlugin).
@objc(FileExporterPlugin)
public class FileExporterPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "FileExporterPlugin"
    public let jsName = "FileExporter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]

    // Call in corso: il picker è modale, ne vive una sola alla volta.
    private var pendingCall: CAPPluginCall?

    /// save({ path: "file:///…" }) → presenta il pannello di salvataggio.
    /// Risolve { saved: true } se l'utente salva, { saved: false } se annulla.
    @objc func save(_ call: CAPPluginCall) {
        guard
            let path = call.getString("path"),
            let url = URL(string: path),
            url.isFileURL
        else {
            call.reject("path mancante o non valido (atteso un file:// URL)")
            return
        }
        pendingCall = call
        DispatchQueue.main.async { [weak self] in
            guard let self, let viewController = self.bridge?.viewController else {
                self?.pendingCall?.reject("view controller non disponibile")
                self?.pendingCall = nil
                return
            }
            // asCopy: true → il file in cache resta, l'utente sceglie la
            // destinazione della copia (File/iCloud/cartella su Mac).
            let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
            picker.delegate = self
            viewController.present(picker, animated: true)
        }
    }

    public func documentPicker(
        _ controller: UIDocumentPickerViewController,
        didPickDocumentsAt urls: [URL]
    ) {
        pendingCall?.resolve(["saved": true])
        pendingCall = nil
    }

    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pendingCall?.resolve(["saved": false])
        pendingCall = nil
    }
}
