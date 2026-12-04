// =============================================================================
// membership-cache.ts — gruppi e membri dell'ultima volta, per partire subito.
// =============================================================================
// Senza, a ogni avvio il selettore delle persone e l'elenco dei gruppi
// aspettavano tre giri di rete in fila (gruppi → membri → profili con le foto
// da decifrare): secondi in cui la home si disegnava senza la striscia, che poi
// compariva spingendo giù tutto. Ora si mostra ciò che c'era all'ultima
// apertura e intanto si aggiorna.
//
// Sul disco in chiaro come il proprio profilo (`use-profile.ts`) e le foto dei
// gruppi: la cifratura difende dal SERVER, non dal telefono di chi lo
// possiede. Si cancella all'uscita dall'account (AuthGate).

import type { Group, GroupMember } from "./client";
import { IS_NATIVE_BUILD } from "@/lib/native";

const KEY = "familyvault.membership";

export interface MembershipSnapshot {
  myUid: string | null;
  groups: Group[];
  activeId: string | null;
  members: GroupMember[];
}

/** Solo nell'app: sul web la pagina è disegnata dal server, dove il disco non
 *  c'è, e una lettura qui darebbe un primo disegno diverso dal suo. */
export function readMembershipCache(): MembershipSnapshot | null {
  if (!IS_NATIVE_BUILD || typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as MembershipSnapshot;
    return Array.isArray(s?.groups) && Array.isArray(s?.members) ? s : null;
  } catch {
    return null;
  }
}

export function writeMembershipCache(s: MembershipSnapshot): void {
  if (!IS_NATIVE_BUILD || typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Spazio esaurito: si perde solo la partenza istantanea.
  }
}

export function clearMembershipCache(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* niente da togliere */
  }
}
