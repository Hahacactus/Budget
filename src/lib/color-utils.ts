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

/** Restituisce un colore di "foreground" leggibile sopra un primary HSL.
 *  Bianco se il primary è scuro, scuro se è chiaro. */
export function readableForegroundFor(hsl: HSL): HSL {
  return hsl.l < 60 ? { h: hsl.h, s: 20, l: 98 } : { h: hsl.h, s: 30, l: 14 };
}

/** Genera una variante "soft" dello stesso colore (sfondo accent leggero). */
export function softVariant(hsl: HSL): HSL {
  return { h: hsl.h, s: Math.min(85, hsl.s), l: 96 };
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

export function deriveAccountTheme(hex: string): AccountTheme {
  const base = hexToHsl(hex);
  return {
    primary: toHslVar(base),
    primaryForeground: toHslVar(readableForegroundFor(base)),
    ring: toHslVar(ringVariant(base)),
    accent: toHslVar(softVariant(base)),
    accentForeground: toHslVar(base),
  };
}
