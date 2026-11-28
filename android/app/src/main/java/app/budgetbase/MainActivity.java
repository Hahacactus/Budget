package app.budgetbase;

import android.os.Bundle;

import androidx.activity.EdgeToEdge;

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
        registerPlugin(MlKitOcrPlugin.class);
        // La dimensione dei caratteri del telefono: vedi TextScalePlugin.
        registerPlugin(TextScalePlugin.class);
        // Disegno fino ai bordi (sotto barra di stato e di navigazione) anche
        // prima di Android 15, dove è già obbligatorio: così l'app è uguale
        // ovunque e Google Play non segnala la versione vecchia. I margini li
        // passa alla pagina SystemBars di Capacitor (env(safe-area-inset-*)).
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
        // ⚠️ Senza questo, la morte del processo che disegna la pagina si porta
        // via TUTTA la app: Android termina il processo di chi non dichiara di
        // aver gestito `onRenderProcessGone`, e Capacitor lascia il default che
        // significa "non gestito".
        getBridge().addWebViewListener(new RendererGuard(this));
        // Ogni indirizzo interno riceve la sua pagina, non quella della radice:
        // vedi StaticExportClient.
        getBridge().setWebViewClient(new StaticExportClient(getBridge()));
    }
}
