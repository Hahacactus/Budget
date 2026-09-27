package app.budgetbase;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // I plugin LOCALI (non installati da npm) vanno registrati a mano PRIMA di
        // super.onCreate, altrimenti il bridge parte senza conoscerli — stesso
        // vincolo che su iOS richiede MainViewController.capacitorDidLoad().
        // MlKitOcrPlugin si presenta al JS come "VisionOcr", lo stesso nome del
        // plugin Apple Vision: così src/lib/ocr/native-ocr.ts non distingue le
        // piattaforme e la scansione usa l'OCR nativo su entrambe.
        // Per PRIMO: da qui in avanti ogni eccezione non catturata, su qualunque
        // thread, lascia scritto il proprio nome prima che il processo cada.
        CrashCatcher.install(getApplicationContext());
        registerPlugin(MlKitOcrPlugin.class);
        super.onCreate(savedInstanceState);
        // ⚠️ Senza questo, la morte del processo che disegna la pagina si porta
        // via TUTTA la app: Android termina il processo di chi non dichiara di
        // aver gestito `onRenderProcessGone`, e Capacitor lascia il default che
        // significa "non gestito".
        getBridge().addWebViewListener(new RendererGuard(this));
        // Ogni indirizzo interno riceve la sua pagina, non quella della radice:
        // vedi StaticExportClient.
        getBridge().setWebViewClient(new StaticExportClient(getBridge()));
        // Se l'avvio precedente è finito male, Android sa perché: qui glielo si
        // chiede. Dopo super, perché prima non esiste ancora una finestra su cui
        // aprire il dialog.
        CrashReport.showIfCrashed(this);
    }
}
