import type { CapacitorConfig } from "@capacitor/cli";

// =============================================================================
// Capacitor — shell nativa iOS/Android di BudgetBase
// =============================================================================
// webDir "out" = export statico prodotto da `npm run build:native` (vedi
// scripts/build-native.mjs). Flusso tipico:
//   npm run build:native && npx cap sync ios && (apri/buildi ios/App)
// Il progetto Xcode generato vive in ios/ (committato). NB: il bundle id resta
// `app.iVault` (identità già registrata su Apple, NON va cambiata o si rompono
// firma/sync); team D47HTX9XTP. Solo il NOME visibile è "BudgetBase".
// =============================================================================

const config: CapacitorConfig = {
  appId: "app.iVault",
  appName: "BudgetBase",
  webDir: "out",
  ios: {
    // Il WebView gestisce lo scroll; niente bounce dell'intera shell.
    scrollEnabled: true,
    contentInset: "never",
  },
};

export default config;
