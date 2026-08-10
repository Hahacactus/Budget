package app.budgetbase;

// =============================================================================
// CrashCatcher.java — il nome e la riga dell'eccezione che chiude la app.
// =============================================================================
// `getHistoricalProcessExitReasons` sa DIRE che il processo è morto per
// un'eccezione Java non gestita (motivo 4), ma non dice QUALE: la traccia che
// espone è riempita solo per i crash nativi e per gli ANR. Per un'eccezione
// Java resta la parola "crash" e nient'altro.
//
// L'unico che può raccontarla è il processo stesso, nell'istante prima di
// morire. Java lo permette: un gestore per le eccezioni non catturate viene
// chiamato su qualunque thread, subito prima che il processo cada. Qui la si
// scrive su disco e poi si lascia proseguire la morte come sarebbe avvenuta —
// non si "salva" niente, si prende nota.
//
// ⚠️ `commit()` e non `apply()`. `apply()` scrive in differita, e qui il
// differito non arriva mai: il processo muore subito dopo. È lo stesso motivo
// per cui la traccia in localStorage si perdeva.
//
// ⚠️ Si conserva un RIASSUNTO, non il dump intero. La catena delle cause (dove
// sta la spiegazione vera) è in fondo a una stampa completa, e su un telefono
// verrebbe tagliata proprio lì. Qui la catena viene prima, i frame dopo.
// =============================================================================

import android.content.Context;
import android.content.SharedPreferences;

public final class CrashCatcher {
    private CrashCatcher() {}

    static final String LAST_EXCEPTION = "lastException";
    static final String LAST_EXCEPTION_AT = "lastExceptionAt";

    /** Quanti frame tenere. I primi sono quelli che nominano il colpevole; il
     *  resto è la risalita fino a `main` e non serve a nessuno. */
    private static final int FRAMES = 18;

    public static void install(final Context context) {
        final Thread.UncaughtExceptionHandler previous =
                Thread.getDefaultUncaughtExceptionHandler();

        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            try {
                SharedPreferences prefs =
                        context.getSharedPreferences(RendererGuard.PREFS, Context.MODE_PRIVATE);
                prefs.edit()
                        .putString(LAST_EXCEPTION, summarize(thread, error))
                        .putLong(LAST_EXCEPTION_AT, System.currentTimeMillis())
                        .commit();
            } catch (Throwable ignored) {
                // Prendere nota non deve cambiare il modo in cui l'app muore.
            }
            // Si lascia fare al gestore di sistema: l'app cade come sarebbe
            // caduta comunque. Sostituirlo nasconderebbe il problema invece di
            // spiegarlo, e lascerebbe la app in uno stato che non regge.
            if (previous != null) previous.uncaughtException(thread, error);
        });
    }

    private static String summarize(Thread thread, Throwable error) {
        StringBuilder b = new StringBuilder();
        b.append("thread: ").append(thread.getName()).append("\n");

        // Prima la catena delle cause: l'ultima riga è la spiegazione vera.
        Throwable t = error;
        int depth = 0;
        while (t != null && depth++ < 6) {
            b.append(depth == 1 ? "" : "causato da: ")
                    .append(t.getClass().getName());
            if (t.getMessage() != null) b.append(": ").append(t.getMessage());
            b.append("\n");
            Throwable next = t.getCause();
            t = next == t ? null : next;
        }

        // Poi i primi frame di dove è nata.
        Throwable root = error;
        while (root.getCause() != null && root.getCause() != root) root = root.getCause();
        StackTraceElement[] frames = root.getStackTrace();
        for (int i = 0; i < frames.length && i < FRAMES; i++) {
            b.append("  at ").append(frames[i]).append("\n");
        }
        return b.toString();
    }
}
