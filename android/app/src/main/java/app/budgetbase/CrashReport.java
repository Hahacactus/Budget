package app.budgetbase;

// =============================================================================
// CrashReport.java — chiedere ad ANDROID perché l'app è morta.
// =============================================================================
// Quando il sistema uccide un processo, il JavaScript non può accorgersene: non
// c'è nessun errore da intercettare, la traccia in localStorage si ferma a metà
// e dal telefono si vede solo l'app che si chiude. Tutta la diagnosi lato JS
// (boot-trace.ts) può dire fin DOVE era arrivata, mai PERCHÉ si è fermata.
//
// Il perché ce l'ha il sistema operativo, e da Android 11 lo restituisce
// all'app stessa al riavvio successivo: `getHistoricalProcessExitReasons`
// dice se è stato un crash nativo, un'eccezione Java, la memoria esaurita, un
// ANR o un'uscita normale — con segnale, descrizione e, per i crash nativi,
// la traccia. Nessun permesso, nessun cavo, nessun servizio esterno: è
// l'unico modo di sapere cos'è successo su un telefono che non è qui.
//
// ⚠️ Il rapporto si mostra con una finestra NATIVA, non dentro la pagina web.
// Se a morire è proprio il WebView, una schermata scritta in HTML non
// comparirebbe mai — cioè mancherebbe esattamente nel caso per cui esiste.
//
// ⚠️ Non contiene dati dell'utente: motivo, codici e nomi di processo. È fatto
// per essere copiato e mandato.
// =============================================================================

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.appcompat.app.AlertDialog;

import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public final class CrashReport {
    private CrashReport() {}

    private static final String PREFS = "budgetbase.crash";
    private static final String LAST_SHOWN = "lastShownAt";
    /** La traccia nativa è lunghissima: ne basta la testa, dove c'è il segnale
     *  e i primi frame. Il resto non si legge su un telefono e non si copia. */
    private static final int TRACE_CHARS = 3000;

    /** Se l'avvio precedente è finito male, lo dice. Da chiamare in onCreate,
     *  dopo super: prima non c'è ancora una finestra a cui attaccare il dialog. */
    public static void showIfCrashed(final Activity activity) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return; // API 30
            ActivityManager am =
                    (ActivityManager) activity.getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) return;

            List<ApplicationExitInfo> history =
                    am.getHistoricalProcessExitReasons(activity.getPackageName(), 0, 8);
            if (history == null || history.isEmpty()) return;

            // Il primo è il più recente. Se l'ultima uscita è stata normale non
            // c'è niente da segnalare: mostrare un crash vecchio ogni volta
            // renderebbe questa finestra rumore che si impara a chiudere.
            ApplicationExitInfo last = history.get(0);
            if (isNormalExit(last.getReason())) return;

            SharedPreferences prefs =
                    activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            if (prefs.getLong(LAST_SHOWN, 0L) == last.getTimestamp()) return;
            prefs.edit().putLong(LAST_SHOWN, last.getTimestamp()).apply();

            final String report = describe(last);
            activity.runOnUiThread(() -> show(activity, report));
        } catch (Throwable t) {
            // Una diagnosi che fa cadere l'app sarebbe peggio del problema che
            // deve diagnosticare.
        }
    }

    private static boolean isNormalExit(int reason) {
        return reason == ApplicationExitInfo.REASON_EXIT_SELF
                || reason == ApplicationExitInfo.REASON_USER_REQUESTED
                || reason == ApplicationExitInfo.REASON_USER_STOPPED
                || reason == ApplicationExitInfo.REASON_PACKAGE_UPDATED
                || reason == ApplicationExitInfo.REASON_PACKAGE_STATE_CHANGE;
    }

    private static String describe(ApplicationExitInfo info) {
        StringBuilder b = new StringBuilder();
        b.append("BudgetBase — perché si è chiusa\n\n");
        b.append("MOTIVO: ").append(reasonName(info.getReason())).append("\n");
        String desc = info.getDescription();
        if (desc != null && !desc.isEmpty()) b.append("DETTAGLIO: ").append(desc).append("\n");
        b.append("stato: ").append(info.getStatus()).append("\n");
        b.append("importanza: ").append(info.getImportance()).append("\n");
        b.append("memoria (pss): ").append(info.getPss() / 1024).append(" MB\n");
        b.append("memoria (rss): ").append(info.getRss() / 1024).append(" MB\n");
        b.append("processo: ").append(info.getProcessName()).append("\n");
        b.append("quando: ")
                .append(new SimpleDateFormat("dd/MM HH:mm:ss", Locale.ITALY)
                        .format(new Date(info.getTimestamp())))
                .append("\n");
        b.append("Android ").append(Build.VERSION.SDK_INT)
                .append(" · ").append(Build.MANUFACTURER).append(" ").append(Build.MODEL)
                .append("\n");

        String trace = readTrace(info);
        if (trace != null) b.append("\n--- traccia ---\n").append(trace);
        return b.toString();
    }

    /** Disponibile per i crash nativi e per gli ANR: è lì che c'è il segnale e
     *  la funzione che l'ha causato. Per gli altri motivi torna null, e va bene. */
    private static String readTrace(ApplicationExitInfo info) {
        try (InputStream in = info.getTraceInputStream()) {
            if (in == null) return null;
            byte[] buf = new byte[TRACE_CHARS];
            int n = in.read(buf);
            if (n <= 0) return null;
            return new String(buf, 0, n);
        } catch (Throwable t) {
            return null;
        }
    }

    private static String reasonName(int reason) {
        switch (reason) {
            case ApplicationExitInfo.REASON_EXIT_SELF: return "uscita normale (1)";
            case ApplicationExitInfo.REASON_SIGNALED: return "UCCISA DA UN SEGNALE (2)";
            case ApplicationExitInfo.REASON_LOW_MEMORY: return "MEMORIA ESAURITA (3)";
            case ApplicationExitInfo.REASON_CRASH: return "ECCEZIONE JAVA NON GESTITA (4)";
            case ApplicationExitInfo.REASON_CRASH_NATIVE: return "CRASH NATIVO (5)";
            case ApplicationExitInfo.REASON_ANR: return "BLOCCATA / ANR (6)";
            case ApplicationExitInfo.REASON_INITIALIZATION_FAILURE: return "AVVIO FALLITO (7)";
            case ApplicationExitInfo.REASON_PERMISSION_CHANGE: return "permesso cambiato (8)";
            case ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE: return "TROPPE RISORSE (9)";
            case ApplicationExitInfo.REASON_USER_REQUESTED: return "chiusa dall'utente (10)";
            case ApplicationExitInfo.REASON_USER_STOPPED: return "fermata dall'utente (11)";
            case ApplicationExitInfo.REASON_DEPENDENCY_DIED: return "DIPENDENZA MORTA (12)";
            case ApplicationExitInfo.REASON_OTHER: return "ALTRO — uccisa dal sistema (13)";
            case ApplicationExitInfo.REASON_FREEZER: return "congelata (14)";
            default: return "sconosciuto (" + reason + ")";
        }
    }

    private static void show(Activity activity, String report) {
        if (activity.isFinishing() || activity.isDestroyed()) return;
        new AlertDialog.Builder(activity)
                .setTitle("Rapporto di chiusura")
                .setMessage(report)
                .setPositiveButton("Copia", (d, w) -> {
                    ClipboardManager cm = (ClipboardManager)
                            activity.getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("BudgetBase", report));
                })
                .setNegativeButton("Chiudi", null)
                .show();
    }
}
