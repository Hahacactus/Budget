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
        registerPlugin(MlKitOcrPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
