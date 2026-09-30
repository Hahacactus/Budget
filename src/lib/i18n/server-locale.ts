import { cookies, headers } from "next/headers";
import type { Locale } from "./config";

// =============================================================================
// Locale per le pagine PUBLIC server-rendered (landing /scarica + legali).
// =============================================================================
// Le pagine pubbliche NON montano il LocaleProvider (sono server components, no
// Store/Supabase). La lingua si sceglie lato server con questa priorità:
//   1. cookie `fv-locale` — impostato dall'interruttore lingua del sito
//   2. Accept-Language del browser — un browser NON italiano vede l'inglese
//   3. default: italiano
// L'interruttore (language-toggle.tsx) scrive ANCHE `localStorage.fv-locale`,
// così l'app (client, locale-context.tsx) resta sincronizzata con il sito.
// =============================================================================

export function getPublicLocale(): Locale {
  if (headers().get("x-fv-locale") === "en") return "en";
  const cookie = cookies().get("fv-locale")?.value;
  if (cookie === "en" || cookie === "it") return cookie;
  const al = (headers().get("accept-language") ?? "").toLowerCase();
  const first = al.split(",")[0]?.trim() ?? "";
  if (first.startsWith("it")) return "it";
  if (first.startsWith("en")) return "en";
  // Qualunque altra lingua → inglese (fallback internazionale); solo IT resta IT.
  return first ? "en" : "it";
}
