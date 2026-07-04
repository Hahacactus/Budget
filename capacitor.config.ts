import type { CapacitorConfig } from "@capacitor/cli";

// =============================================================================
// Capacitor — shell nativa iOS/Android di iVault
// =============================================================================
// webDir "out" = export statico prodotto da `npm run build:native` (vedi
// scripts/build-native.mjs). Flusso tipico:
//   npm run build:native && npx cap sync ios && (apri/buildi ios/App)
// Il progetto Xcode generato vive in ios/ (committato). Bundle id e team
// riusano quelli già registrati: app.iVault / D47HTX9XTP.
// =============================================================================

const config: CapacitorConfig = {
  appId: "app.iVault",
  appName: "iVault",
  webDir: "out",
  ios: {
    // Il WebView gestisce lo scroll; niente bounce dell'intera shell.
    scrollEnabled: true,
    contentInset: "never",
  },
};

export default config;
