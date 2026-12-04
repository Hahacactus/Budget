"use client";

// =============================================================================
// Impostazioni — elenco e pagina della sezione.
// =============================================================================
// Sul telefono e sul tablet: l'elenco su `/settings`, ogni sezione al posto
// dell'elenco (scelta del 13 agosto, «né su iPhone né su iPad»).
//
// Sul COMPUTER con lo schermo grande (4 dicembre, richiesta dell'utente) la
// sezione si apre ACCANTO all'elenco. Lo decide solo il CSS (`.settings-split`
// in globals.css): `data-desktop` su <html>, messo prima del primo disegno
// (DESKTOP_INIT_SCRIPT), e una container query sulla larghezza disponibile.
// Niente JavaScript che misura: il primo disegno è già quello giusto, e niente
// scatta. Sotto la soglia si torna a una pagina alla volta, così nessuna delle
// due colonne viene mai stretta sotto la sua misura.
//
// L'elenco vive QUI e non nella pagina: passando da una sezione all'altra
// resta montato e fermo (ricerca compresa), cambia solo la colonna a destra.

import { usePathname } from "next/navigation";
import { SettingsIndex } from "@/components/settings/settings-index";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const elenco = pathname.split("/").filter(Boolean).length < 2;
  return (
    <div className="settings-split">
      <div className="settings-split-grid">
        {/* Su `/settings` l'elenco è la pagina; altrove si vede solo affiancato. */}
        <div className={elenco ? "settings-split-list" : "settings-split-list settings-split-only"}>
          <SettingsIndex />
        </div>
        <div className={elenco ? "settings-split-only" : undefined}>{children}</div>
      </div>
    </div>
  );
}
