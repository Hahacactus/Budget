// =============================================================================
// xlsx-save.ts — salvataggio di un workbook .xlsx, WEB e NATIVO (Capacitor)
// =============================================================================
// Helper CONDIVISO da export.ts (export completo/categorie/fornitori) e da
// import.ts / import-strict.ts (template scaricabili). Va usato SEMPRE al posto
// di `XLSX.writeFile` diretto: quest'ultimo salva via `<a download>`, che NON
// funziona nella WebView Capacitor (il file non viene mai scritto).
//
//  - WEB    : XLSX.writeFile → download del browser.
//  - NATIVO : scriviamo il file nella cache dell'app e apriamo il PANNELLO DI
//             SALVATAGGIO di sistema (plugin locale `FileExporter` →
//             UIDocumentPickerViewController): "Salva in File" su iPhone/iPad,
//             il classico "Salva con nome" su Mac. NIENTE share sheet: l'export
//             è un salvataggio, non una condivisione. Se il plugin manca
//             (binario nativo vecchio) si degrada allo share sheet.
// =============================================================================

import * as XLSX from "xlsx";
import { registerPlugin } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { t } from "./i18n/dictionaries";
import { isDesktop, isNative } from "./native";
import { desktopInvoke } from "./desktop";

interface FileExporterPlugin {
  /** Pannello di salvataggio di sistema per un file già su disco (file://). */
  save(options: { path: string }): Promise<{ saved: boolean }>;
}
const FileExporter = registerPlugin<FileExporterPlugin>("FileExporter");

export async function saveWorkbook(
  wb: XLSX.WorkBook,
  filename: string
): Promise<void> {
  if (!isNative()) {
    XLSX.writeFile(wb, filename);
    return;
  }
  const base64 = XLSX.write(wb, { type: "base64", bookType: "xlsx" });
  // Computer: la finestra «Salva con nome» di Windows (src-tauri/src/main.rs).
  // Annullare non è un errore.
  if (isDesktop()) {
    await desktopInvoke<boolean>("save_file", { name: filename, base64 });
    return;
  }
  // Senza `encoding` Filesystem interpreta `data` come base64 → scrive binario.
  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: base64,
    directory: Directory.Cache,
  });
  try {
    await FileExporter.save({ path: uri });
    return; // salvato o annullato dall'utente: in entrambi i casi, finito.
  } catch {
    // Plugin non registrato (app nativa non ancora ricompilata) → share sheet.
  }
  try {
    await Share.share({
      title: filename,
      url: uri,
      dialogTitle: t("export.shareTitle"),
    });
  } catch (e) {
    // L'utente che CHIUDE lo share sheet fa rigettare Share.share con
    // "Share canceled": NON è un errore da mostrare. Rilancia solo i guasti veri.
    const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
    if (msg.includes("cancel")) return;
    throw e;
  }
}
