import { LocalRepository } from "./local";
import { SupabaseRepository } from "./supabase";
import { SyncRepository } from "./sync";
import { isNative } from "@/lib/native";
import type { Repository } from "../types";

let _repo: Repository | null = null;

export function getRepository(): Repository {
  if (_repo) return _repo;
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

export type { Repository } from "../types";
export type { SyncStatus } from "./sync";
