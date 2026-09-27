"use client";

// =============================================================================
// avatar.tsx — il cerchio con la faccia, o con l'omino.
// =============================================================================
// Lo usano l'intestazione delle Impostazioni, il profilo e l'elenco dei membri
// del gruppo. Un componente solo perché il ripiego dev'essere identico ovunque.
// Senza foto, l'omino grigio stilizzato come su WhatsApp (scelto dall'utente):
// niente iniziali e niente «?».

import * as React from "react";

export function Avatar({
  photo,
  size = 40,
  className = "",
}: {
  photo?: string | null;
  size?: number;
  className?: string;
}) {
  const stile: React.CSSProperties = { width: size, height: size };

  if (photo) {
    // La sorgente è un data URL già decifrato in memoria: non c'è nessuna
    // immagine remota da ottimizzare, e `next/image` non accetta sorgenti
    // `data:` senza configurarci un loader apposta.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt=""
        style={stile}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }
  return (
    <span
      style={stile}
      className={`block shrink-0 overflow-hidden rounded-full bg-[#DFE5E7] text-white dark:bg-[#3B4A54] dark:text-[#8696A0] ${className}`}
      aria-hidden
    >
      {/* Testa e spalle; il cerchio taglia le spalle in basso. */}
      <svg viewBox="0 0 100 100" className="h-full w-full" fill="currentColor">
        <circle cx="50" cy="39" r="18" />
        <ellipse cx="50" cy="97" rx="35" ry="31" />
      </svg>
    </span>
  );
}
