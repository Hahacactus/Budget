// =============================================================================
// cookie-options.ts — irrobustimento dei cookie di sessione
// =============================================================================
// I default di @supabase/ssr sono `path:"/"`, `sameSite:"lax"`, `httpOnly:false`
// e NESSUN flag `secure`. Qui aggiungiamo `secure` in produzione: senza, il
// cookie di sessione può essere inviato anche su una connessione in chiaro.
// In pratica l'HSTS (max-age 2 anni, preload) impedisce già che il browser
// parli http con il dominio, ma il flag è la difesa che non dipende da altro.
// In sviluppo NON va messo, sennò il login su http://localhost non funziona.
//
// Perché `httpOnly` resta false (scelta obbligata, non una dimenticanza):
// con @supabase/ssr il client nel BROWSER rilegge la sessione da
// `document.cookie`; se il cookie fosse httpOnly non potrebbe vederla e
// l'autenticazione lato client smetterebbe di funzionare. Il rischio associato
// (furto del token via JavaScript) è quindi mitigato a monte, impedendo l'XSS:
// React esegue l'escape di tutto il contenuto dinamico, non esistono sink
// `dangerouslySetInnerHTML` con dati utente (solo tre script statici in
// layout.tsx) e la CSP limita le origini degli script.
// =============================================================================

/** Aggiunge `secure: true` alle opzioni del cookie quando siamo in produzione. */
export function withSecureFlag<T extends object | undefined>(options: T): T {
  if (process.env.NODE_ENV !== "production") return options;
  return { ...(options ?? {}), secure: true } as T;
}
