// =============================================================================
// app-lock.ts — blocco biometrico (Face ID / Touch ID) dell'app NATIVA
// =============================================================================
// Funzione nativa concreta per un'app di finanza: all'apertura e al ritorno
// dal background l'app resta bloccata finché non si verifica l'identità con
// Face ID/Touch ID. Migliora la privacy E rafforza il caso App Store 4.2
// (l'app non è "solo un sito impacchettato": ha integrazione biometrica nativa).
//
// Solo NATIVO: sul web tutte le funzioni sono no-op/false.
// La preferenza on/off è persistita in Capacitor Preferences (UserDefaults iOS).
// =============================================================================

import { Preferences } from "@capacitor/preferences";
import { NativeBiometric } from "@capgo/capacitor-native-biometric";
import { isNative } from "./native";

const LOCK_PREF_KEY = "fv.applock.enabled";

/** true se il dispositivo ha una biometria utilizzabile (Face ID / Touch ID). */
export async function biometricAvailable(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const res = await NativeBiometric.isAvailable({ useFallback: true });
    return !!res.isAvailable;
  } catch {
    return false;
  }
}

/** L'utente ha attivato il blocco biometrico? (persistito) */
export async function isLockEnabled(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const { value } = await Preferences.get({ key: LOCK_PREF_KEY });
    return value === "1";
  } catch {
    return false;
  }
}

/** Attiva/disattiva il blocco. Attivandolo, richiede subito una verifica
 *  (così non si abilita un lock che poi non funziona). Ritorna lo stato finale. */
export async function setLockEnabled(enabled: boolean): Promise<boolean> {
  if (!isNative()) return false;
  if (enabled) {
    const ok = await verifyBiometric();
    if (!ok) return false; // verifica fallita/annullata → non abilitare
    await Preferences.set({ key: LOCK_PREF_KEY, value: "1" });
    return true;
  }
  // Per DISattivare, chiediamo comunque una verifica (evita che qualcuno che
  // ha in mano il telefono sbloccato tolga il lock a nostra insaputa).
  const ok = await verifyBiometric();
  if (!ok) return true; // resta abilitato
  await Preferences.set({ key: LOCK_PREF_KEY, value: "0" });
  return false;
}

/** Mostra il prompt biometrico. true = identità verificata; false = fallita/annullata. */
export async function verifyBiometric(): Promise<boolean> {
  if (!isNative()) return true;
  try {
    await NativeBiometric.verifyIdentity({
      reason: "Sblocca iVault",
      title: "iVault",
      subtitle: "Verifica la tua identità",
      description: "",
      useFallback: true, // consente il passcode del dispositivo come fallback
    });
    return true;
  } catch {
    return false;
  }
}
