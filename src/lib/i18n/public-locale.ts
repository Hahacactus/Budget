import type { Locale } from "./config";

// =============================================================================
// Lingua delle pagine PUBBLICHE (landing + legali).
// =============================================================================
// Le pagine esistono già pronte in due copie, `/it/…` e `/en/…`
// (src/app/(public)/[lang]); l'indirizzo che vede il visitatore resta senza
// lingua (`/privacy`) e chi lo serve sceglie la copia con questa priorità:
//   1. cookie `fv-locale` — impostato dall'interruttore lingua del sito
//   2. Accept-Language del browser — un browser NON italiano vede l'inglese
//   3. default: italiano
// Lo usano il Worker di Cloudflare (worker/index.mjs) e, finché il sito sta
// anche su Vercel, src/middleware.ts. `/en` è sempre inglese: lo decidono loro.
// L'interruttore (language-toggle.tsx) scrive ANCHE `localStorage.fv-locale`,
// così l'app (client, locale-context.tsx) resta sincronizzata con il sito.
// =============================================================================

export const PUBLIC_LANGS = ["it", "en"] as const;

/** I parametri di ogni pagina sotto `(public)/[lang]`. */
export type LangParams = { params: { lang: Locale } };

export function pickPublicLocale(
  cookie: string | undefined,
  acceptLanguage: string | null
): Locale {
  if (cookie === "en" || cookie === "it") return cookie;
  const first = (acceptLanguage ?? "").toLowerCase().split(",")[0]?.trim() ?? "";
  if (first.startsWith("it")) return "it";
  if (first.startsWith("en")) return "en";
  // Qualunque altra lingua → inglese (fallback internazionale); solo IT resta IT.
  return first ? "en" : "it";
}
