import { LocalRepository } from "./local";
import { SupabaseRepository } from "./supabase";
import { SyncRepository } from "./sync";
import { isNative } from "@/lib/native";
import { isLocalOnly } from "./mode";
import type { Repository } from "../types";

let _repo: Repository | null = null;

export function getRepository(): Repository {
  if (_repo) return _repo;
  // Modalità "solo questo dispositivo": si ferma qui, PRIMA di toccare
  // SupabaseRepository. Nessun client creato, nessuna chiamata di rete, nessun
  // dato che esce — che è esattamente ciò che la modalità promette.
  if (isLocalOnly()) {
    _repo = new LocalRepository();
    return _repo;
  }
  if (SupabaseRepository.available()) {
    // Build NATIVA (Capacitor): local-first — LocalRepository è la verità
    // per l'UI (istantaneo, offline), SupabaseRepository il backend di sync.
    // Web: comportamento storico (Supabase diretto).
    _repo = isNative()
      ? new SyncRepository(new LocalRepository(), new SupabaseRepository())
      : new SupabaseRepository();
  } else {
    _repo = new LocalRepository();
  }
  return _repo;
}

/** Il SyncRepository attivo, se la sessione gira in modalità local-first
 *  (solo build nativa). Per l'UI di stato sync (badge offline, Impostazioni). */
export function getSyncRepository(): SyncRepository | null {
  const repo = getRepository();
  return repo instanceof SyncRepository ? repo : null;
}

/** Butta via il repository memoizzato. Serve DOPO `setStorageMode()`: senza,
 *  la pagina continuerebbe a usare il backend scelto al primo `getRepository()`
 *  fino al reload. Chi cambia modalità ricarica comunque, ma non si può
 *  contare su un side effect di navigazione per una scelta di questo peso. */
export function resetRepository(): void {
  _repo = null;
}

export type { Repository } from "../types";
export type { SyncStatus } from "./sync";
export { getStorageMode, setStorageMode, isLocalOnly } from "./mode";
export type { StorageMode } from "./mode";
