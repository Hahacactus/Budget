import Foundation
import Capacitor
import Vision
import UIKit
import AVFoundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// OCR nativo on-device tramite Apple Vision (VNRecognizeTextRequest): molto più
/// preciso di Tesseract, offline e gratuito. Esposto al JS come plugin "VisionOcr"
/// con `recognize({ image }) -> { text }`. Il lato web usa Tesseract. In più i
/// tre metodi `ai*` di Apple Intelligence (vedi ReceiptReader.swift).
@objc(VisionOcrPlugin)
public class VisionOcrPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VisionOcrPlugin"
    public let jsName = "VisionOcr"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "recognize", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cameraAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "aiStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "aiPrewarm", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "aiRead", returnType: CAPPluginReturnPromise)
    ]

    /// Con la fotocamera negata `<input capture>` apre una fotocamera tutta nera,
    /// senza spiegazioni: la pagina di scansione lo chiede prima e avvisa.
    /// "prompt" = iOS non l'ha ancora chiesto e lo farà all'apertura.
    @objc func cameraAccess(_ call: CAPPluginCall) {
        let status: String
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: status = "granted"
        case .notDetermined: status = "prompt"
        default: status = "denied" // negata, o bloccata da Tempo di utilizzo
        }
        call.resolve(["status": status])
    }

    /// Apre la pagina dell'app nelle Impostazioni di iOS.
    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(url)
            }
            call.resolve()
        }
    }

    @objc func recognize(_ call: CAPPluginCall) {
        guard let raw = call.getString("image") else {
            call.reject("missing image")
            return
        }
        // Accetta sia il data URL ("data:image/...;base64,XXXX") sia il base64 nudo.
        var base64 = raw
        if let comma = base64.range(of: ",") {
            base64 = String(base64[comma.upperBound...])
        }
        guard let data = Data(base64Encoded: base64, options: .ignoreUnknownCharacters),
              let uiImage = UIImage(data: data),
              let cgImage = uiImage.cgImage else {
            call.reject("invalid image")
            return
        }

        let request = VNRecognizeTextRequest { (req, err) in
            if let err = err {
                call.reject(err.localizedDescription)
                return
            }
            let observations = (req.results as? [VNRecognizedTextObservation]) ?? []
            var texts: [String] = []
            var boxes: [[String: Any]] = []
            for o in observations {
                guard let s = o.topCandidates(1).first?.string else { continue }
                texts.append(s)
                // boundingBox: normalizzato [0,1], origine in basso-sinistra.
                // Lo mandiamo al JS come (x=centro, y=top-dal-top, w, h) così
                // layout.ts può ricostruire le righe (cluster per Y, ordina X).
                let b = o.boundingBox
                boxes.append([
                    "t": s,
                    "x": b.midX,
                    "y": 1 - b.maxY,
                    "w": b.width,
                    "h": b.height,
                ])
            }
            call.resolve([
                "text": texts.joined(separator: "\n"),
                "lines": boxes,
            ])
        }
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = true
        request.recognitionLanguages = ["it-IT", "en-US"]

        let orientation = Self.cgOrientation(from: uiImage.imageOrientation)
        let handler = VNImageRequestHandler(cgImage: cgImage, orientation: orientation, options: [:])
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                try handler.perform([request])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    // MARK: - Apple Intelligence

    /// Sessione già calda per il prossimo scontrino: `aiPrewarm` la prepara
    /// mentre gira l'OCR, `aiRead` la consuma. `Any` perché
    /// LanguageModelSession esiste solo da iOS 26. Solo dal main thread.
    private var aiSession: Any?

    /// "available", o perché no: "notEligible" (iPhone senza Apple Intelligence,
    /// iOS prima del 26), "notEnabled" (spenta nelle Impostazioni di iOS),
    /// "notReady" (il modello si sta ancora scaricando).
    @objc func aiStatus(_ call: CAPPluginCall) {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            let status: String
            switch SystemLanguageModel.default.availability {
            case .available: status = "available"
            case .unavailable(.appleIntelligenceNotEnabled): status = "notEnabled"
            case .unavailable(.modelNotReady): status = "notReady"
            default: status = "notEligible"
            }
            call.resolve(["status": status])
            return
        }
        #endif
        call.resolve(["status": "notEligible"])
    }

    @objc func aiPrewarm(_ call: CAPPluginCall) {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *), SystemLanguageModel.default.isAvailable {
            DispatchQueue.main.async {
                let session = ReceiptReader.makeSession()
                session.prewarm()
                self.aiSession = session
                call.resolve()
            }
            return
        }
        #endif
        call.resolve()
    }

    /// `{ text }` → `{ merchant, type }`. Qualunque errore diventa un reject, e
    /// il JS prosegue con la lettura di sempre.
    @objc func aiRead(_ call: CAPPluginCall) {
        guard let text = call.getString("text"), !text.isEmpty else {
            call.reject("missing text")
            return
        }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            Task { @MainActor in
                let session = (self.aiSession as? LanguageModelSession) ?? ReceiptReader.makeSession()
                self.aiSession = nil
                do {
                    let reading = try await ReceiptReader.read(text, with: session)
                    call.resolve(["merchant": reading.merchant, "type": reading.type.rawValue])
                } catch {
                    call.reject(String(describing: error))
                }
            }
            return
        }
        #endif
        call.reject("unavailable")
    }

    private static func cgOrientation(from ui: UIImage.Orientation) -> CGImagePropertyOrientation {
        switch ui {
        case .up: return .up
        case .down: return .down
        case .left: return .left
        case .right: return .right
        case .upMirrored: return .upMirrored
        case .downMirrored: return .downMirrored
        case .leftMirrored: return .leftMirrored
        case .rightMirrored: return .rightMirrored
        @unknown default: return .up
        }
    }
}
