package app.budgetbase;

import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * L'app segue la dimensione dei caratteri scelta nelle impostazioni del
 * telefono, come su iOS: si ingrandisce la PAGINA (scala del viewport, in
 * `src/lib/text-scale.ts`), non il solo testo. Di suo la WebView ingrandisce
 * solo le scritte (`textZoom` = scala dei caratteri), che così uscivano da
 * bottoni e righe di altezza fissa: qui si spegne e si passa il fattore alla
 * pagina, che lo legge prima del primo disegno da `window.BBTextScale`.
 *
 * ⚠️ Tutto in `load()`: i plugin si caricano PRIMA che la WebView apra la
 * pagina, e un'interfaccia JavaScript aggiunta dopo esisterebbe solo dal
 * ricaricamento successivo. Cambiando la dimensione dei caratteri Android
 * ricrea l'Activity (`fontScale` non è in `configChanges`), quindi il valore
 * nuovo arriva da sé.
 *
 * Tetto 1,35 e minimo 0,88, come su iOS (MainViewController.publishTextScale).
 */
@CapacitorPlugin(name = "TextScale")
public class TextScalePlugin extends Plugin {
    @Override
    public void load() {
        float font = getContext().getResources().getConfiguration().fontScale;
        final float scale = Math.round(Math.min(Math.max(font, 0.88f), 1.35f) * 100f) / 100f;
        WebView web = getBridge().getWebView();
        WebSettings settings = web.getSettings();
        settings.setTextZoom(100);
        // Senza, la WebView ignora la scala scritta nel meta viewport.
        settings.setUseWideViewPort(true);
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public float get() {
                return scale;
            }
        }, "BBTextScale");
    }
}
