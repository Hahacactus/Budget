import type { CapacitorConfig } from "@capacitor/cli";

// =============================================================================
// Capacitor — shell nativa iOS/Android di BudgetBase
// =============================================================================
// webDir "out" = export statico prodotto da `npm run build:native` (vedi
// scripts/build-native.mjs). Flusso tipico:
//   npm run sync:ios       → build + sync iOS   (poi si apre ios/App in Xcode)
//   npm run sync:android   → build + sync Android (poi android/ in Android Studio)
//   npm run sync:native    → entrambe
// I progetti generati vivono in ios/ e android/ (entrambi committati).
//
// NB: `appId` è il bundle id iOS `app.iVault` — identità già registrata su
// Apple, NON va cambiata o si rompono firma e sync. Su Android diventa
// l'applicationId: è ancora modificabile FINCHÉ non si pubblica su Play (dopo
// è definitivo), e se lo si cambia va aggiornato anche in
// android/app/build.gradle. Solo il NOME visibile è "BudgetBase".
// =============================================================================

const config: CapacitorConfig = {
  appId: "app.iVault",
  appName: "BudgetBase",
  webDir: "out",
  // Lo sfondo del WebView prima che la pagina disegni: nero come l'immagine
  // d'avvio (e la schermata d'attesa di AuthGate), così non c'è nessun lampo
  // di un altro colore fra l'una e l'altra.
  backgroundColor: "#000000",
  ios: {
    // Il WebView gestisce lo scroll; niente bounce dell'intera shell.
    scrollEnabled: true,
    contentInset: "never",
  },
};

export default config;
