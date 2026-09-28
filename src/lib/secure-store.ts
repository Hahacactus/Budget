// =============================================================================
// secure-store.ts — l'archivio protetto del sistema per le chiavi E2EE.
// =============================================================================
// Telefono: Portachiavi (iOS) / Keystore (Android), via NativeBiometric.
// Computer (Windows): Credential Manager, via `src-tauri/src/main.rs`. La
// versione web di NativeBiometric tiene le chiavi in memoria e le perde alla
// chiusura: sul computer si ridigiterebbe la password a ogni avvio.
// =============================================================================

import { NativeBiometric } from "@capgo/capacitor-native-biometric";
import { isDesktop } from "./native";
import { desktopInvoke } from "./desktop";

export const secureStore = {
  async set(server: string, username: string, password: string): Promise<void> {
    if (isDesktop()) {
      await desktopInvoke("secret_set", { server, secret: password });
      return;
    }
    await NativeBiometric.setCredentials({ server, username, password });
  },
  /** La password salvata per `server`, o null. */
  async get(server: string): Promise<string | null> {
    if (isDesktop()) return desktopInvoke<string | null>("secret_get", { server });
    const cred = await NativeBiometric.getCredentials({ server });
    return cred?.password || null;
  },
  async remove(server: string): Promise<void> {
    if (isDesktop()) {
      await desktopInvoke("secret_delete", { server });
      return;
    }
    await NativeBiometric.deleteCredentials({ server });
  },
};
