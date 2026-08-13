// Utility per convertire colori dei conti (hex) nel formato CSS variable
// Tailwind, che si aspetta una stringa HSL "h s% l%" (no wrapper "hsl()").

export interface HSL {
  h: number;
  s: number;
  l: number;
}

/** Converte "#RRGGBB" o "#RGB" o "RRGGBB" in oggetto HSL.
 *  Ritorna {h:0,s:0,l:0} se l'input non è valido. */
export function hexToHsl(input: string): HSL {
  if (!input) return { h: 0, s: 0, l: 0 };
  let hex = input.trim().replace(/^#/, "");
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (hex.length !== 6 || /[^0-9a-f]/i.test(hex)) {
    return { h: 0, s: 0, l: 0 };
  }
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

/** Formatta un HSL nel formato CSS variable Tailwind: "222 47% 32%". */
export function toHslVar(hsl: HSL): string {
  return `${hsl.h} ${hsl.s}% ${hsl.l}%`;
}

// =============================================================================
// Contrasto: si MISURA, non si indovina
// =============================================================================
// ⚠️ La luminosità HSL non dice quanto un colore è luminoso davvero: il giallo
// puro e il blu puro stanno entrambi a `l 50%`, ma il primo è quasi bianco agli
// occhi e il secondo quasi nero. Decidere il testo con una soglia su `l` — com'era
// prima, `l < 60 ? bianco : scuro` — dà bianco su verde (2,6:1) e bianco su
// giallo (1,5:1): scritte che si vedono a malapena dentro i bottoni.
// La luminanza relativa WCAG tiene conto di tutte e tre le componenti, ed è
// l'unica misura che corrisponde a quello che si vede.

function hslToRgb01(hsl: HSL): [number, number, number] {
  const S = hsl.s / 100;
  const L = hsl.l / 100;
  const c = (1 - Math.abs(2 * L - 1)) * S;
  const x = c * (1 - Math.abs(((hsl.h / 60) % 2) - 1));
  const m = L - c / 2;
  const h = ((hsl.h % 360) + 360) % 360;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
    : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}

/** Luminanza relativa WCAG (0 = nero, 1 = bianco). */
export function relativeLuminance(hsl: HSL): number {
  const [r, g, b] = hslToRgb01(hsl).map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapporto di contrasto WCAG fra due colori (1 = identici, 21 = nero/bianco). */
export function contrastRatio(a: HSL, b: HSL): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Restituisce un colore di "foreground" leggibile sopra `hsl`.
 *  Prova il chiaro e lo scuro e tiene quello che contrasta di più: per i colori
 *  saturi le due scelte non si equivalgono affatto. */
export function readableForegroundFor(hsl: HSL): HSL {
  const chiaro: HSL = { h: hsl.h, s: 20, l: 98 };
  const scuro: HSL = { h: hsl.h, s: 30, l: 14 };
  const versoChiaro = contrastRatio(hsl, chiaro) >= contrastRatio(hsl, scuro);
  const scelto = versoChiaro ? chiaro : scuro;
  if (contrastRatio(hsl, scelto) >= 4.5) return scelto;
  // ⚠️ Non basta scegliere il migliore fra due: su un colore a luminosità
  // media (il rosso, il blu acceso) nessuno dei due arriva a 4,5 e restano
  // scritte al limite del leggibile. Si spinge fino al bianco o al nero pieni,
  // che sono comunque colori del tema, non un ripiego.
  return ensureContrast(scelto, hsl, 4.5, versoChiaro ? "chiaro" : "scuro",
                        versoChiaro ? 100 : 0);
}

/** Sposta la luminosità di `colore` finché non contrasta almeno `target` con
 *  `fondo`, restando dentro [min, max]. Tinta e saturazione non si toccano: il
 *  conto dev'essere ancora riconoscibile. */
function ensureContrast(
  colore: HSL,
  fondo: HSL,
  target: number,
  verso: "scuro" | "chiaro",
  limite: number
): HSL {
  let out = { ...colore };
  const passo = verso === "scuro" ? -2 : 2;
  // Al massimo 50 passi da 2 punti: copre l'intero intervallo 0-100.
  for (let i = 0; i < 50 && contrastRatio(out, fondo) < target; i++) {
    const prossima = out.l + passo;
    if (verso === "scuro" ? prossima < limite : prossima > limite) break;
    out = { ...out, l: prossima };
  }
  return out;
}

/** Limita un valore fra due estremi. */
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Genera variante più scura/saturata per il ring/focus. */
export function ringVariant(hsl: HSL): HSL {
  return {
    h: hsl.h,
    s: Math.min(80, hsl.s + 10),
    l: Math.max(40, Math.min(60, hsl.l + 10)),
  };
}

/** Tutte le CSS vars derivate da un singolo hex (per l'AccountContext). */
export interface AccountTheme {
  primary: string; // "222 47% 32%"
  primaryForeground: string;
  ring: string;
  accent: string;
  accentForeground: string;
}

// =============================================================================
// 🔴 DAL CONTO SI PRENDE LA TINTA, NON LA LUMINOSITÀ.
// =============================================================================
// Queste variabili sovrascrivono quelle di `globals.css`, che sono definite DUE
// volte — una per il tema chiaro e una per lo scuro — con rapporti di contrasto
// già tarati:
//
//     chiaro:  --accent 222 80% 96%   --accent-foreground 222 47% 32%
//     scuro:   --accent 222 60% 22%   --accent-foreground 222 90% 92%
//
// La versione precedente ne produceva UNA SOLA, buona solo per il chiaro:
// sfondo `l 96%` sempre, e come testo il colore del conto **grezzo**. Da lì i
// due difetti segnalati il 13 agosto:
//
//   - in tema SCURO le schede-suggerimento diventavano un blocco quasi bianco
//     dentro una pagina scura, con sopra il testo chiaro del tema → illeggibile;
//   - in tema CHIARO un colore chiaro (l'azzurro `#06b6d4` sta a l 50%) come
//     TESTO su uno sfondo a l 96% dà circa 2,6:1, sotto qualunque soglia. È il
//     «le scritte diventano troppo trasparenti».
//
// La cura è tenere del conto solo la TINTA (e in parte la saturazione) e
// riusare le luminosità già collaudate del tema. Stesso colore riconoscibile,
// stesso contrasto di prima che i conti esistessero.
/** Sposta il colore finché LUI e il suo testo contrastano abbastanza.
 *  Un bottone è una coppia: non serve a niente uno sfondo perfetto sul quale
 *  non si legge l'etichetta. */
function conCoppiaLeggibile(
  colore: HSL,
  verso: "scuro" | "chiaro",
  limite: number
): HSL {
  let out = { ...colore };
  const passo = verso === "scuro" ? -2 : 2;
  for (let i = 0; i < 50; i++) {
    if (contrastRatio(out, readableForegroundFor(out)) >= 4.5) return out;
    const prossima = out.l + passo;
    if (verso === "scuro" ? prossima < limite : prossima > limite) break;
    out = { ...out, l: prossima };
  }
  return out;
}

/** I fondi pagina di `globals.css`: il primario si misura contro questi. */
const FONDO_CHIARO: HSL = { h: 0, s: 0, l: 100 };
const FONDO_SCURO: HSL = { h: 222, s: 25, l: 9 };

export function deriveAccountTheme(hex: string, dark = false): AccountTheme {
  const base = hexToHsl(hex);
  const h = base.h;

  const accentChiaro: HSL = { h, s: Math.min(80, base.s), l: 96 };
  const accentScuro: HSL = { h, s: Math.min(60, base.s), l: 22 };

  if (dark) {
    // `l` alzata a forza: un conto blu notte come testo su fondo scuro non si
    // vedrebbe affatto.
    const primary = ensureContrast(
      { h, s: clamp(base.s, 40, 85), l: clamp(base.l, 45, 72) },
      FONDO_SCURO,
      4.5,
      "chiaro",
      92
    );
    const primarioLeggibile = conCoppiaLeggibile(primary, "chiaro", 92);
    return {
      primary: toHslVar(primarioLeggibile),
      primaryForeground: toHslVar(readableForegroundFor(primarioLeggibile)),
      ring: toHslVar({ h, s: clamp(base.s + 10, 40, 85), l: clamp(base.l + 10, 45, 70) }),
      accent: toHslVar(accentScuro),
      accentForeground: toHslVar(
        ensureContrast({ h, s: Math.min(90, base.s), l: 92 }, accentScuro, 4.5, "chiaro", 98)
      ),
    };
  }

  // `l` abbassata a forza: sotto il 52% un colore regge come testo su bianco.
  const primary = ensureContrast(
    { h, s: clamp(base.s, 35, 80), l: clamp(base.l, 28, 52) },
    FONDO_CHIARO,
    4.5,
    "scuro",
    12
  );
  const primarioLeggibile = conCoppiaLeggibile(primary, "scuro", 12);
  return {
    primary: toHslVar(primarioLeggibile),
    primaryForeground: toHslVar(readableForegroundFor(primarioLeggibile)),
    ring: toHslVar(ringVariant(base)),
    accent: toHslVar(accentChiaro),
    accentForeground: toHslVar(
      ensureContrast({ h, s: clamp(base.s, 30, 55), l: 32 }, accentChiaro, 4.5, "scuro", 10)
    ),
  };
}
