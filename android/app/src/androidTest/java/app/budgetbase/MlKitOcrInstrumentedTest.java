package app.budgetbase;

import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.File;
import java.io.FileWriter;
import java.io.InputStream;

/**
 * Misura la QUALITÀ dell'OCR ML Kit sullo scontrino McDonald's reale, lo stesso
 * su cui Apple Vision legge correttamente 9,30 € e la data 19/07/2026 mentre
 * Tesseract perdeva del tutto l'importo.
 *
 * Scrive parole + bounding box in un JSON che viene poi estratto con `adb pull`
 * e dato in pasto al VERO estrattore TypeScript (`extractTotalFromWords`): la
 * stessa tecnica usata per validare il plugin iOS. Così si verifica la catena
 * intera, non il solo riconoscimento.
 */
@RunWith(AndroidJUnit4.class)
public class MlKitOcrInstrumentedTest {

    @Test
    public void riconosceLoScontrinoEScriveIBox() throws Exception {
        // L'immagine sta negli asset del test, non dell'app.
        Context testCtx = InstrumentationRegistry.getInstrumentation().getContext();
        InputStream in = testCtx.getAssets().open("mc.jpg");
        Bitmap bitmap = BitmapFactory.decodeStream(in);
        in.close();
        assertNotNull("immagine di test non caricata", bitmap);

        TextRecognizer rec =
                TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        Text text = Tasks.await(rec.process(InputImage.fromBitmap(bitmap, 0)));
        rec.close();

        float refW = bitmap.getWidth();
        float refH = bitmap.getHeight();

        JSONArray words = new JSONArray();
        StringBuilder full = new StringBuilder();
        for (Text.TextBlock b : text.getTextBlocks()) {
            for (Text.Line line : b.getLines()) {
                full.append(line.getText()).append("\n");
                for (Text.Element el : line.getElements()) {
                    Rect r = el.getBoundingBox();
                    if (r == null) continue;
                    JSONObject o = new JSONObject();
                    o.put("text", el.getText());
                    o.put("x", ((r.left + r.right) / 2f) / refW);
                    o.put("y", r.top / refH);
                    o.put("w", (r.right - r.left) / refW);
                    o.put("h", (r.bottom - r.top) / refH);
                    words.put(o);
                }
            }
        }

        JSONObject out = new JSONObject();
        out.put("text", full.toString());
        out.put("words", words);

        // Si scrive nell'area INTERNA dell'app sotto test: da Android 11 la shell
        // adb non può più leggere Android/data di altre app, mentre su un'app
        // debuggable `adb shell run-as <pkg> cat files/…` funziona sempre.
        Context target = InstrumentationRegistry.getInstrumentation().getTargetContext();
        File dir = target.getFilesDir();
        assertNotNull("nessuna directory dati disponibile", dir);
        File f = new File(dir, "ocr-words.json");
        FileWriter w = new FileWriter(f);
        w.write(out.toString());
        w.close();

        System.out.println("OCR_DUMP_PATH=" + f.getAbsolutePath());
        System.out.println("OCR_WORDS=" + words.length());

        assertTrue("ML Kit non ha riconosciuto alcun testo", words.length() > 0);

        // GATE DI QUALITÀ: sono i valori che Apple Vision legge su questo stesso
        // scontrino. Se ML Kit (o una sua versione futura) smette di riconoscerli,
        // il test deve fallire subito — è la garanzia di parità con iOS, e il
        // motivo per cui la fixture resta a risoluzione PIENA: ridotta a 1600px
        // l'importo veniva letto 30,60 invece di 9,30.
        String all = full.toString();
        assertTrue("importo 9.30 non riconosciuto", all.contains("9.30"));
        assertTrue("data 19/07/2026 non riconosciuta", all.contains("19/07/2026"));
        assertTrue("P.IVA non riconosciuta", all.contains("03444370120"));
        assertTrue(
                "nome esercente non riconosciuto",
                all.toLowerCase().replace("'", "").replace("’", "").contains("mcdonalds"));
    }
}
