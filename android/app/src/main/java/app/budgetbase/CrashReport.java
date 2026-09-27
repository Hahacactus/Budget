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
// all'app stessa al riavvio successivo: `getHistoricalProcessExitReasons`.
//
// ⚠️ SERVONO PIÙ VERBALI, NON SOLO L'ULTIMO. Un'app Capacitor occupa due
// processi — il suo e quello isolato che disegna la pagina — e quando uno
// muore l'altro lo segue. Guardando il solo record più recente si legge
// l'effetto e si scambia per la causa: la prima lettura sul telefono mostrava
// «isolated not needed» sul processo del WebView, che è il modo in cui Android
// dice «ho ripulito un processo che non serviva più a nessuno». L'ordine dei
// verbali dice chi è caduto per primo.
//
// ⚠️ Il rapporto si mostra con una finestra NATIVA, non dentro la pagina web.
// Se a morire è proprio il WebView, una schermata scritta in HTML non
// comparirebbe mai — cioè mancherebbe esattamente nel caso per cui esiste.
//
// ⚠️ Non contiene dati dell'utente: motivi, codici e nomi di processo. È fatto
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

    private static final String LAST_SHOWN = "lastShownAt";
    /** Quanti verbali mostrare. Bastano a coprire i due processi della app e a
     *  far vedere l'ordine in cui sono caduti. */
    private static final int RECORDS = 6;
    /** La traccia nativa è lunghissima: ne basta la testa, dove c'è il segnale
     *  e i primi frame. Il resto non si legge su un telefono e non si copia. */
    private static final int TRACE_CHARS = 2000;

    /** Se l'avvio precedente è finito male, lo dice. Da chiamare in onCreate,
     *  dopo super: prima non c'è ancora una finestra a cui attaccare il dialog. */
    public static void showIfCrashed(final Activity activity) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return; // API 30
            ActivityManager am =
                    (ActivityManager) activity.getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) return;

            List<ApplicationExitInfo> history =
                    am.getHistoricalProcessExitReasons(activity.getPackageName(), 0, RECORDS);
            SharedPreferences prefs =
                    activity.getSharedPreferences(RendererGuard.PREFS, Context.MODE_PRIVATE);

            // Il più recente fra i tre orologi: l'ultima uscita ANOMALA registrata
            // dal sistema, l'ultima morte del renderer vista da RendererGuard e
            // l'ultima eccezione vista da CrashCatcher.
            long badExit = 0L;
            if (history != null) {
                for (ApplicationExitInfo e : history) {
                    if (abnormal(e)) { badExit = e.getTimestamp(); break; }
                }
            }
            long newest = Math.max(
                    Math.max(badExit, prefs.getLong(RendererGuard.GONE_AT, 0L)),
                    prefs.getLong(CrashCatcher.LAST_EXCEPTION_AT, 0L));
            if (newest == 0L) return;
            // Già mostrato: ripresentarlo a ogni avvio lo renderebbe rumore che
            // si impara a chiudere senza leggere.
            if (prefs.getLong(LAST_SHOWN, 0L) == newest) return;
            prefs.edit().putLong(LAST_SHOWN, newest).apply();

            final String report = describe(activity, history, prefs);
            activity.runOnUiThread(() -> show(activity, report));
        } catch (Throwable t) {
            // Una diagnosi che fa cadere l'app sarebbe peggio del problema che
            // deve diagnosticare.
        }
    }

    private static String describe(
            Activity activity, List<ApplicationExitInfo> history, SharedPreferences prefs) {
        StringBuilder b = new StringBuilder();
        b.append("BudgetBase — perché si è chiusa\n");
        b.append("Android ").append(Build.VERSION.SDK_INT)
                .append(" · ").append(Build.MANUFACTURER).append(" ").append(Build.MODEL)
                .append("\n");

        // In cima, perché è la risposta: un'uscita per motivo 4 dice soltanto
        // "eccezione Java", e senza questo non si sa quale.
        long excAt = prefs.getLong(CrashCatcher.LAST_EXCEPTION_AT, 0L);
        String exc = prefs.getString(CrashCatcher.LAST_EXCEPTION, null);
        if (excAt > 0L && exc != null) {
            b.append("\n=== ECCEZIONE — ").append(time(excAt)).append(" ===\n")
                    .append(exc);
        }

        long goneAt = prefs.getLong(RendererGuard.GONE_AT, 0L);
        if (goneAt > 0L) {
            b.append("\nMOTORE DELLA PAGINA MORTO — ")
                    .append(prefs.getBoolean(RendererGuard.GONE_CRASHED, false)
                            ? "ANDATO IN ERRORE (didCrash=true)"
                            : "chiuso dal sistema per memoria (didCrash=false)")
                    .append("\n  volte di fila: ").append(prefs.getInt(RendererGuard.GONE_COUNT, 0))
                    .append(" · ").append(time(goneAt)).append("\n");
        }

        if (history == null || history.isEmpty()) {
            b.append("\n(nessun verbale di uscita registrato)\n");
            return b.toString();
        }

        b.append("\n--- uscite, dalla più recente ---\n");
        String trace = null;
        String pkg = activity.getPackageName();
        for (int i = 0; i < history.size(); i++) {
            ApplicationExitInfo e = history.get(i);
            String proc = e.getProcessName();
            b.append("\n").append(i + 1).append(") ").append(time(e.getTimestamp()))
                    .append(" · ").append(reasonName(e.getReason()))
                    .append(pkg.equals(proc) ? "  ◀ QUESTA APP" : "")
                    .append("\n   processo: ").append(proc)
                    .append("\n   stato ").append(e.getStatus())
                    .append(" · importanza ").append(e.getImportance())
                    .append(" · pss ").append(e.getPss() / 1024).append(" MB")
                    .append(" · rss ").append(e.getRss() / 1024).append(" MB\n");
            String desc = e.getDescription();
            if (desc != null && !desc.isEmpty()) b.append("   ").append(desc).append("\n");
            if (trace == null) trace = readTrace(e);
        }
        if (trace != null) b.append("\n--- traccia ---\n").append(trace);
        return b.toString();
    }

    /** Un'uscita che vale un rapporto. Android chiude di continuo le app in
     *  background — app tolta dalle recenti, aggiornamento, riavvio, processi
     *  vuoti da ripulire — e quelle chiusure non sono guasti: il rapporto
     *  compariva a ogni riapertura. Conta un errore vero, o una chiusura
     *  mentre la app era sullo schermo. */
    private static boolean abnormal(ApplicationExitInfo e) {
        switch (e.getReason()) {
            case ApplicationExitInfo.REASON_CRASH:
            case ApplicationExitInfo.REASON_CRASH_NATIVE:
            case ApplicationExitInfo.REASON_ANR:
            case ApplicationExitInfo.REASON_INITIALIZATION_FAILURE:
            case ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE:
                return true;
            case ApplicationExitInfo.REASON_EXIT_SELF:
            case ApplicationExitInfo.REASON_USER_REQUESTED:
            case ApplicationExitInfo.REASON_USER_STOPPED:
            case ApplicationExitInfo.REASON_PACKAGE_STATE_CHANGE:
            case ApplicationExitInfo.REASON_PACKAGE_UPDATED:
                return false;
            default:
                return e.getImportance()
                        <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE;
        }
    }

    private static String time(long ms) {
        return new SimpleDateFormat("dd/MM HH:mm:ss", Locale.ITALY).format(new Date(ms));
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
            case ApplicationExitInfo.REASON_OTHER: return "ALTRO — chiusa dal sistema (13)";
            case ApplicationExitInfo.REASON_FREEZER: return "congelata (14)";
            case ApplicationExitInfo.REASON_PACKAGE_STATE_CHANGE: return "app cambiata (15)";
            case ApplicationExitInfo.REASON_PACKAGE_UPDATED: return "aggiornamento (16)";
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
