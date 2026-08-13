"use client";

// =============================================================================
// avatar.tsx — il cerchio con la faccia, o con le iniziali.
// =============================================================================
// Lo usano l'intestazione delle Impostazioni e l'elenco dei membri del gruppo.
// Un componente solo perché il ripiego dev'essere identico ovunque: se in un
// posto le iniziali sono grigie e in un altro colorate, sembrano due persone
// diverse.

import * as React from "react";
import { pickColor } from "@/components/charts/colors";

/** Iniziali da un nome: «Maria Chiara» → «MC», «anna» → «A».
 *  Su un'email si ferma prima della chiocciola, sennò tutti quelli con Gmail
 *  avrebbero la stessa seconda lettera. */
export function initials(label: string | null | undefined): string {
  if (!label) return "?";
  const base = label.includes("@") ? label.split("@")[0]! : label;
  const parole = base.trim().split(/[\s._-]+/).filter(Boolean);
  if (parole.length === 0) return "?";
  const prime = parole.slice(0, 2).map((p) => Array.from(p)[0] ?? "");
  return prime.join("").toUpperCase() || "?";
}

export function Avatar({
  photo,
  label,
  size = 40,
  className = "",
}: {
  photo?: string | null;
  label?: string | null;
  size?: number;
  className?: string;
}) {
  const sigla = initials(label);
  // Colore derivato dal nome: due membri diversi non finiscono mai con lo
  // stesso cerchio, e il colore non cambia da un caricamento all'altro.
  const tinta = pickColor(label ?? "?");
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
      style={{ ...stile, background: `${tinta}22`, color: tinta }}
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}
      aria-hidden
    >
      <span style={{ fontSize: Math.round(size * 0.38) }}>{sigla}</span>
    </span>
  );
}
