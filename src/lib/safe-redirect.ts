/**
 * Valida un path di redirect interno ("next") per prevenire open-redirect.
 *
 * Ritorna il path SOLO se è un percorso interno sicuro; altrimenti "/".
 * Usato sia lato client (login page + hidden field) sia lato server (route
 * handler /api/auth/* che esegue il redirect 303). Vive in un UNICO posto così
 * le copie non divergono reintroducendo bypass (vedi audit giugno 2026).
 *
 * Difese, in ordine:
 *  1. Deve iniziare con "/" (no URL assolute, no schemi http(s)/javascript:).
 *  2. Reject immediato di "//" (protocol-relative → altro host) e "/\"
 *     (alcuni parser URL normalizzano "\" in "/").
 *  3. Risolto contro un origin placeholder: se l'origin risultante cambia →
 *     reject (cattura trick di normalizzazione/escape vari).
 *  4. Ri-controllo DOPO la normalizzazione: il collasso dei dot-segment può
 *     trasformare "/..//evil.com" in pathname "//evil.com" (protocol-relative)
 *     mantenendo l'origin placeholder. Se il path normalizzato inizia con "//"
 *     o "/\", reject — sennò il successivo `new URL(path, origin)` del
 *     chiamante scapperebbe verso un altro origin.
 *
 * Esempi bloccati: "//evil.com", "/\\evil.com", "/..//evil.com",
 * "/x/..//evil.com", "https://evil.com", "/\t/evil.com".
 * Esempi preservati: "/", "/transactions", "/reports/month/2026-01",
 * "/budget?period=monthly".
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/")) return "/";
  if (raw.startsWith("//") || raw.startsWith("/\\")) return "/";
  try {
    const u = new URL(raw, "https://placeholder.invalid");
    if (u.origin !== "https://placeholder.invalid") return "/";
    const path = u.pathname + u.search + u.hash;
    if (path.startsWith("//") || path.startsWith("/\\")) return "/";
    return path;
  } catch {
    return "/";
  }
}
