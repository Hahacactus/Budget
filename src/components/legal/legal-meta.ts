// =============================================================================
// legal-meta.ts — costanti condivise dei documenti legali (privacy/cookie/termini)
// =============================================================================
// Usate sia dalle pagine web (public) sia dal viewer legale IN-APP. Un solo
// punto di verità per contatto, Titolare, data di aggiornamento e titoli.
// =============================================================================

export type LegalDoc = "privacy" | "cookie" | "termini";
export type LegalLocale = "it" | "en";

/** Email di contatto legale (privacy/GDPR + supporto).
 *
 *  ⚠️ NON si puo' togliere: l'art. 13 GDPR impone i dati di contatto del
 *  Titolare, e i diritti degli artt. 15-22 devono essere esercitabili da
 *  qualche parte. Dal 3 ottobre 2026 e' un indirizzo del dominio (inoltro OVH
 *  verso la casella del Titolare, risposte da Gmail via SMTP di Resend), non
 *  piu' la casella personale. Cambiando questa costante cambiano tutti e tre i
 *  documenti in una volta; la pagina di eliminazione ha la sua copia. */
export const LEGAL_EMAIL = "support@budgetbase.it";

/** Titolare del trattamento (persona fisica residente in Italia).
 *  E' un ruolo di FATTO, non una scelta redazionale: e' Titolare chi decide
 *  finalita' e mezzi del trattamento (art. 4 n. 7 GDPR). Chi ha scritto e
 *  gestisce il Servizio e' Titolare anche se la scheda dello store e'
 *  intestata ad altri. */
export const LEGAL_CONTROLLER = "Lorenzo Filipetta";

/** Intestatario dell'account sviluppatore, se DIVERSO dal Titolare.
 *
 *  ⚠️ Il nome mostrato sulla scheda App Store / Google Play e' cio' che
 *  l'utente vede come fornitore dell'app. Se non coincide con il Titolare, la
 *  discrepanza va DICHIARATA: taciuta e' un difetto di trasparenza (art. 12
 *  GDPR) e, per Apple, un problema di identita' dello sviluppatore
 *  (Developer Code of Conduct — la stessa famiglia della Guideline 5.6).
 *  Mettere `null` quando l'account e' intestato al Titolare: la frase sparisce
 *  da sola dai documenti. */
export const LEGAL_PUBLISHER: string | null = "Alessio Filipetta";

/** Data ultimo aggiornamento dei documenti. */
export const LEGAL_UPDATED: Record<LegalLocale, string> = {
  it: "5 ottobre 2026",
  en: "October 5, 2026",
};

/** Versione dei Termini che chi ha un account deve aver ACCETTATO, registrata
 *  sul server (`terms_acceptances`): alla registrazione col modulo, dopo con
 *  `TermsGate`. Si cambia SOLO per un cambio sostanziale dei Termini (diritti,
 *  obblighi, responsabilità, età): ogni account se li vede riproporre una
 *  volta, con le due caselle. Una correzione di forma non la tocca. */
export const TERMS_VERSION = "2026-10-03";

/** Ultimo cambio IMPORTANTE di Termini o Privacy dopo la pubblicazione: dati
 *  raccolti o loro uso, classificazione per età, funzioni nuove, pubblicità o
 *  pagamenti (Texas SB2420 §121.053(b)). Cambiando `id` e le due frasi, dove una
 *  legge degli USA lo chiede (Utah, Louisiana…) l'app mostra UNA volta l'avviso
 *  di sistema di Apple (`AgeGate` → `AgeRangePlugin.acknowledgeUpdate`); chi
 *  installa dopo non lo vede. Una correzione di forma non è un cambio
 *  importante: basta `LEGAL_UPDATED`. `null` = nessuno dal lancio. */
export const SIGNIFICANT_UPDATE: { id: string; it: string; en: string } | null =
  null;

export const LEGAL_TITLES: Record<LegalDoc, Record<LegalLocale, string>> = {
  privacy: { it: "Privacy Policy", en: "Privacy Policy" },
  cookie: { it: "Cookie Policy", en: "Cookie Policy" },
  termini: { it: "Termini e Condizioni", en: "Terms & Conditions" },
};

/** Etichette CORTE per le linguette del viewer in-app: i titoli completi
 *  ("Termini e Condizioni") non entrano nella larghezza di un telefono e
 *  sembravano tagliati. Il titolo esteso resta nell'intestazione. */
export const LEGAL_TAB_LABELS: Record<LegalDoc, Record<LegalLocale, string>> = {
  privacy: { it: "Privacy", en: "Privacy" },
  cookie: { it: "Cookie", en: "Cookie" },
  termini: { it: "Termini", en: "Terms" },
};

export const LEGAL_INTRO: Record<LegalDoc, Record<LegalLocale, string>> = {
  privacy: {
    it: "La presente informativa descrive come BudgetBase tratta i tuoi dati personali, ai sensi degli artt. 13 e 14 del Regolamento (UE) 2016/679 (GDPR).",
    en: "This policy explains how BudgetBase processes your personal data, pursuant to Articles 13 and 14 of Regulation (EU) 2016/679 (GDPR).",
  },
  cookie: {
    it: "Questa Cookie Policy spiega quali cookie e tecnologie di archiviazione locale utilizza BudgetBase e perché.",
    en: "This Cookie Policy explains which cookies and local-storage technologies BudgetBase uses and why.",
  },
  termini: {
    it: "I presenti Termini regolano l'uso dell'app BudgetBase e del servizio collegato. Come si accettano è spiegato al § 1.",
    en: "These Terms govern the use of the BudgetBase app and the related service. How they are accepted is explained in § 1.",
  },
};
