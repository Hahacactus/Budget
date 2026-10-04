package app.budgetbase;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.media.ExifInterface;
import android.text.TextUtils;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.common.MlKit;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * OCR nativo on-device per Android tramite ML Kit Text Recognition v2 (Google):
 * gratuito, offline (modello incluso nell'APK) e di qualità paragonabile ad
 * Apple Vision — Tesseract su una foto reale di scontrino perdeva l'importo.
 *
 * Espone al JS lo STESSO nome del plugin iOS ("VisionOcr") con lo stesso
 * contratto `recognize({ image }) -> { text, lines: [{t,x,y,w,h}] }`: così
 * `src/lib/ocr/native-ocr.ts` funziona su entrambe le piattaforme senza
 * differenze, e l'estrazione del totale "dalla riga fisica"
 * (`extractTotalFromWords`) riceve i box anche qui.
 *
 * Convenzione delle coordinate (identica a VisionOcrPlugin.swift):
 *   x = centro orizzontale, y = bordo superiore misurato dall'ALTO,
 *   w/h = larghezza e altezza, tutto normalizzato 0..1.
 * ML Kit fornisce Rect in PIXEL con origine in alto a sinistra, quindi basta
 * dividere per le dimensioni del bitmap (Vision invece ha l'origine in basso e
 * lato Swift richiede `1 - maxY`).
 */
@CapacitorPlugin(name = "VisionOcr")
public class MlKitOcrPlugin extends Plugin {

    @PluginMethod
    public void recognize(PluginCall call) {
        String raw = call.getString("image");
        if (raw == null || raw.isEmpty()) {
            call.reject("missing image");
            return;
        }
        // Accetta sia il data URL ("data:image/...;base64,XXXX") sia il base64 nudo.
        int comma = raw.indexOf(',');
        String base64 = comma >= 0 ? raw.substring(comma + 1) : raw;

        final byte[] bytes;
        try {
            bytes = Base64.decode(base64, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("invalid base64");
            return;
        }

        Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        if (bitmap == null) {
            call.reject("invalid image");
            return;
        }

        // BitmapFactory IGNORA l'orientamento EXIF: una foto scattata in verticale
        // arriverebbe coricata e il riconoscimento crollerebbe. ML Kit accetta la
        // rotazione come parametro, quindi la leggiamo dall'EXIF.
        // ExifInterface(InputStream) esiste da API 24 = il nostro minSdk: nessuna
        // dipendenza aggiuntiva.
        int rotation = 0;
        try {
            ExifInterface exif = new ExifInterface(new ByteArrayInputStream(bytes));
            int orientation = exif.getAttributeInt(
                    ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            switch (orientation) {
                case ExifInterface.ORIENTATION_ROTATE_90:
                    rotation = 90;
                    break;
                case ExifInterface.ORIENTATION_ROTATE_180:
                    rotation = 180;
                    break;
                case ExifInterface.ORIENTATION_ROTATE_270:
                    rotation = 270;
                    break;
                default:
                    rotation = 0;
            }
        } catch (Exception e) {
            rotation = 0; // senza EXIF si assume già orientata
        }

        // Con rotazione di 90/270 il riferimento del testo riconosciuto è l'immagine
        // RUOTATA: le coordinate vanno normalizzate su lati scambiati.
        final boolean swapped = rotation == 90 || rotation == 270;
        final float refW = swapped ? bitmap.getHeight() : bitmap.getWidth();
        final float refH = swapped ? bitmap.getWidth() : bitmap.getHeight();
        if (refW <= 0 || refH <= 0) {
            call.reject("invalid image size");
            return;
        }

        // Il provider che avviava ML Kit all'apertura è tolto dal manifest: si
        // avvia qui, e il JS ci arriva solo col consenso dell'utente. Chiamarlo
        // più volte è innocuo (restituisce l'istanza già creata).
        MlKit.initialize(getContext());
        InputImage input = InputImage.fromBitmap(bitmap, rotation);
        TextRecognizer recognizer =
                TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);

        recognizer
                .process(input)
                .addOnSuccessListener(text -> {
                    try {
                        call.resolve(buildResult(text, refW, refH));
                    } catch (Exception e) {
                        call.reject("ocr result error");
                    } finally {
                        recognizer.close();
                    }
                })
                .addOnFailureListener(e -> {
                    recognizer.close();
                    call.reject(e.getMessage() != null ? e.getMessage() : "ocr failed");
                });
    }

    /**
     * Costruisce la risposta: `text` con una riga per Line (lettura naturale, usata
     * dal parser testuale come rete di sicurezza) e `lines` con i box a livello di
     * ELEMENTO (parola). La granularità fine è voluta: `layout.ts` ricostruisce le
     * righe raggruppando per Y, ed è così che l'estrattore riesce ad agganciare
     * l'importo alla riga della parola "TOTALE" anche nei layout a colonne.
     */
    private JSObject buildResult(Text text, float refW, float refH) {
        List<String> lineTexts = new ArrayList<>();
        JSArray boxes = new JSArray();

        for (Text.TextBlock block : text.getTextBlocks()) {
            for (Text.Line line : block.getLines()) {
                String lineText = line.getText();
                if (lineText != null && !lineText.trim().isEmpty()) {
                    lineTexts.add(lineText);
                }
                List<Text.Element> elements = line.getElements();
                if (elements != null && !elements.isEmpty()) {
                    for (Text.Element el : elements) {
                        JSObject box = toBox(el.getText(), el.getBoundingBox(), refW, refH);
                        if (box != null) boxes.put(box);
                    }
                } else {
                    // Riga senza elementi: si usa il box della riga stessa.
                    JSObject box = toBox(lineText, line.getBoundingBox(), refW, refH);
                    if (box != null) boxes.put(box);
                }
            }
        }

        JSObject result = new JSObject();
        // NON usare String.join: su Android esiste solo da API 26, mentre il
        // minSdk di questa app è 24 → crash su Android 7. TextUtils.join c'è da
        // sempre.
        result.put("text", TextUtils.join("\n", lineTexts));
        result.put("lines", boxes);
        // Segnala che `text` è GIÀ raggruppato per riga: ML Kit fa da sé una
        // segmentazione affidabile, mentre Apple Vision restituisce frammenti e
        // lato JS va ricostruito. Ricostruire anche qui peggiorerebbe: sul Mc
        // reale il nome esercente passava da "McDonald's Lipomo" a un accozzaglia
        // di frammenti di colonne diverse. I box restano per il totale.
        result.put("lineGrouped", true);
        return result;
    }

    /** Un frammento con il suo box normalizzato, o null se non utilizzabile. */
    private JSObject toBox(String value, Rect r, float refW, float refH) {
        if (value == null || value.trim().isEmpty() || r == null) return null;
        float w = (r.right - r.left) / refW;
        float h = (r.bottom - r.top) / refH;
        if (!(w > 0) || !(h > 0)) return null;
        JSObject o = new JSObject();
        o.put("t", value.trim());
        o.put("x", ((r.left + r.right) / 2f) / refW);
        o.put("y", r.top / refH);
        o.put("w", w);
        o.put("h", h);
        return o;
    }
}
