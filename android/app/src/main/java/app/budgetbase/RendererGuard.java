package app.budgetbase;

// =============================================================================
// RendererGuard.java — quando muore il motore della pagina, l'app NON muore.
// =============================================================================
// Un'app Capacitor è una pagina web dentro un contenitore nativo, e la pagina
// gira in un processo SUO — separato, isolato, che Android può chiudere per
// conto proprio (memoria, o un errore dentro Chromium). Quando succede, il
// JavaScript non può accorgersene di niente: a morire è il motore che lo
// esegue.
//
// ⚠️ E LÌ ANDROID UCCIDE ANCHE L'APP. La regola è: se `onRenderProcessGone`
// restituisce `false`, il sistema **termina il processo dell'app**. Capacitor
// lascia il valore di default, che è `false`. Da qui il sintomo osservato sul
// telefono: l'app si chiude di colpo, senza un errore, senza niente nei log —
// perché non è stata la app a fallire, è stata terminata dal sistema come
// conseguenza.
//
// Restituendo `true` ci si prende la responsabilità del caso, e Android non
// tocca più il processo. Il WebView morto però è inutilizzabile: si riparte
// dall'Activity, che ne costruisce uno nuovo. L'utente vede l'app ricaricarsi,
// non chiudersi.
//
// ⚠️ CON UN FRENO. Se il renderer muore di continuo, ripartire ogni volta
// sarebbe un ciclo infinito peggiore del problema: dopo qualche tentativo
// ravvicinato si smette e si lascia l'app aperta, così il rapporto di
// CrashReport si può leggere.
// =============================================================================

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import com.getcapacitor.WebViewListener;

public class RendererGuard extends WebViewListener {

    static final String PREFS = "budgetbase.crash";
    static final String GONE_AT = "rendererGoneAt";
    static final String GONE_CRASHED = "rendererCrashed";
    static final String GONE_COUNT = "rendererGoneCount";

    /** Oltre questi riavvii ravvicinati si smette di riprovare. */
    private static final int MAX_RESTARTS = 3;
    private static final long WINDOW_MS = 60_000L;

    private final Activity activity;

    public RendererGuard(Activity activity) {
        this.activity = activity;
    }

    @Override
    public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
        // `didCrash()` è la domanda che vale: true = Chromium è andato in
        // errore, false = il sistema ha chiuso il processo per fare spazio.
        // Sono due cause opposte e portano a due cure opposte.
        boolean crashed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && detail.didCrash();

        long now = System.currentTimeMillis();
        SharedPreferences prefs = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long previous = prefs.getLong(GONE_AT, 0L);
        int count = (now - previous) < WINDOW_MS ? prefs.getInt(GONE_COUNT, 0) + 1 : 1;
        prefs.edit()
                .putLong(GONE_AT, now)
                .putBoolean(GONE_CRASHED, crashed)
                .putInt(GONE_COUNT, count)
                .apply();

        // Il WebView morto va tolto di mezzo: tenerlo attaccato alla finestra
        // fa cadere l'Activity al primo tentativo di disegnarlo.
        try {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.destroy();
        } catch (Throwable ignored) {
            // Già smontato: non cambia niente.
        }

        if (count <= MAX_RESTARTS) {
            try {
                activity.recreate();
            } catch (Throwable ignored) {
                // Non si è potuto ripartire: l'app resta aperta e vuota, che è
                // comunque meglio del sistema che la chiude.
            }
        }

        // ⚠️ Questo `true` è tutto il punto del file: dice ad Android che il
        // caso è gestito. Con `false` il processo dell'app viene terminato.
        return true;
    }
}
