// =============================================================================
// legal-meta.ts — costanti condivise dei documenti legali (privacy/cookie/termini)
// =============================================================================
// Usate sia dalle pagine web (public) sia dal viewer legale IN-APP. Un solo
// punto di verità per contatto, Titolare, data di aggiornamento e titoli.
// =============================================================================

export type LegalDoc = "privacy" | "cookie" | "termini";
export type LegalLocale = "it" | "en";

/** Email di contatto legale (privacy/GDPR + supporto). */
export const LEGAL_EMAIL = "lollofilipetta@gmail.com";

/** Titolare del trattamento (persona fisica residente in Italia). */
export const LEGAL_CONTROLLER = "Lorenzo Filipetta";

/** Data ultimo aggiornamento dei documenti. */
export const LEGAL_UPDATED: Record<LegalLocale, string> = {
  it: "14 luglio 2026",
  en: "July 14, 2026",
};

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
    it: "I presenti Termini regolano l'uso dell'app e del sito BudgetBase. Utilizzando il servizio accetti questi Termini.",
    en: "These Terms govern the use of the BudgetBase app and website. By using the service you accept these Terms.",
  },
};
