"use client";

import { useEffect } from "react";

/**
 * Rete di sicurezza per i link di RECOVERY password: se GoTrue non ha il
 * redirect nella sua allowlist ripiega sul Site URL, e l'utente atterra su
 * "/" o "/scarica" con i token nel fragment (#access_token…&type=recovery).
 * Questo componente (montato nel root layout, quindi ovunque) intercetta quel
 * caso e rimbalza su /login/reset conservando il fragment, dove il flusso di
 * impostazione nuova password sa cosa farne. No-op in tutti gli altri casi.
 */
export function RecoveryRedirect() {
  useEffect(() => {
    if (window.location.pathname.startsWith("/login/reset")) return;
    const h = window.location.hash;
    if (h.includes("access_token") && h.includes("type=recovery")) {
      window.location.replace(`/login/reset${window.location.search}${h}`);
    }
  }, []);
  return null;
}
