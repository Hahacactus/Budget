// =============================================================================
// app-lock.ts — blocco biometrico (Face ID / Touch ID) dell'app NATIVA
// =============================================================================
// Funzione nativa per un'app di finanza: all'apertura e al ritorno dal
// background l'app resta bloccata finché non si verifica l'identità con
// Face ID/Touch ID.
//
// Solo NATIVO: sul web tutte le funzioni sono no-op/false.
//
// La preferenza on/off è PER-UTENTE (`fv.applock.enabled.<uid>`): un altro
// account che accede sullo stesso dispositivo NON eredita il blocco di un
// altro. (Bug storico: la vecchia chiave globale `fv.applock.enabled`
// bloccava chiunque; la rimuoviamo — vedi LEGACY_GLOBAL_KEY.)
// =============================================================================

import { Preferences } from "@capacitor/preferences";
import {
  NativeBiometric,
  BiometryType,
} from "@capgo/capacitor-native-biometric";
import { isNative } from "./native";
import { createClient } from "./supabase/client";

// Vecchia chiave device-level: causava il blocco per QUALUNQUE account e non
// veniva mai pulita. La rimuoviamo a ogni check per sbloccare i dispositivi
// rimasti incastrati.
const LEGACY_GLOBAL_KEY = "fv.applock.enabled";

/** Chiave preferenza per l'utente corrente, o null se non c'è sessione. */
async function prefKey(): Promise<string | null> {
  try {
    const {
      data: { session },
    } = await createClient().auth.getSession();
    const uid = session?.user?.id;
    return uid ? `fv.applock.enabled.${uid}` : null;
  } catch {
    return null;
  }
}

async function clearLegacyGlobal(): Promise<void> {
  try {
    await Preferences.remove({ key: LEGACY_GLOBAL_KEY });
  } catch {
    /* best-effort */
  }
}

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

export type BiometricKind = "face" | "touch" | "generic";

/** Che TIPO di verifica è disponibile (per le etichette in UI), o null se
 *  nessuna. "generic" = niente sensore biometrico ma fallback col codice/
 *  password del dispositivo (es. l'app iPad su un Mac mini senza Touch ID). */
export async function biometricKindAvailable(): Promise<BiometricKind | null> {
  if (!isNative()) return null;
  try {
    const res = await NativeBiometric.isAvailable({ useFallback: true });
    if (!res.isAvailable) return null;
    if (
      res.biometryType === BiometryType.FACE_ID ||
      res.biometryType === BiometryType.FACE_AUTHENTICATION
    ) {
      return "face";
    }
    if (
      res.biometryType === BiometryType.TOUCH_ID ||
      res.biometryType === BiometryType.FINGERPRINT
    ) {
      return "touch";
    }
    return "generic";
  } catch {
    return null;
  }
}

/** L'utente CORRENTE ha attivato il blocco biometrico? (persistito per-utente) */
export async function isLockEnabled(): Promise<boolean> {
  if (!isNative()) return false;
  // Sblocca i dispositivi rimasti incastrati con la vecchia chiave globale.
  await clearLegacyGlobal();
  const key = await prefKey();
  if (!key) return false;
  try {
    const { value } = await Preferences.get({ key });
    return value === "1";
  } catch {
    return false;
  }
}

/** Attiva/disattiva il blocco per l'utente corrente. Richiede una verifica
 *  biometrica (così non si abilita/disabilita un lock che non funziona).
 *  Ritorna lo stato finale. */
export async function setLockEnabled(enabled: boolean): Promise<boolean> {
  if (!isNative()) return false;
  const key = await prefKey();
  if (!key) return false;
  if (enabled) {
    const ok = await verifyBiometric();
    if (!ok) return false; // verifica fallita/annullata → non abilitare
    await Preferences.set({ key, value: "1" });
    return true;
  }
  // Per DISattivare chiediamo comunque una verifica (evita che qualcuno che ha
  // in mano il telefono sbloccato tolga il lock a nostra insaputa).
  const ok = await verifyBiometric();
  if (!ok) return true; // resta abilitato
  await Preferences.set({ key, value: "0" });
  return false;
}

/** Mostra il prompt biometrico. true = identità verificata; false = fallita/annullata. */
export async function verifyBiometric(): Promise<boolean> {
  if (!isNative()) return true;
  try {
    await NativeBiometric.verifyIdentity({
      reason: "Sblocca BudgetBase",
      title: "BudgetBase",
      subtitle: "Verifica la tua identità",
      description: "",
      useFallback: true, // consente il passcode del dispositivo come fallback
    });
    return true;
  } catch {
    return false;
  }
}
