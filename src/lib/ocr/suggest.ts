import type { Category, Vendor } from "../types";

// Motore di SUGGERIMENTO categoria + fornitore per gli scontrini. Incrocia il
// testo OCR con i vendor E le categorie DELL'UTENTE (multi-tenant). Filosofia:
// suggerire SOLO quando si è ragionevolmente sicuri — un suggerimento sbagliato
// è peggio di nessun suggerimento (feedback utente). Tutto resta modificabile.

export interface ReceiptSuggestion {
  /** Id di un fornitore ESISTENTE dell'utente, se riconosciuto. */
  vendorId: string | null;
  /** Nome del fornitore (insegna nota o estratto) per display / quick-create. */
  vendorName: string | null;
  /** Id di una categoria di SPESA dell'utente (sottocategoria in priorità). */
  categoryId: string | null;
}

/** Normalizza: minuscolo, senza accenti, punteggiatura → spazi, spazi singoli. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// --- Insegne note (chain) → nome canonico + concetto merceologico -----------
// Riconosciute OVUNQUE nel testo (anche se la prima riga è rumore OCR): risolve
// il nome giusto per MediaWorld ("Mediamarket"), Esselunga, ecc.
interface Merchant {
  re: RegExp;
  name: string;
  concept: string | null; // null = categoria non ovvia → nessun suggerimento
}
const MERCHANTS: Merchant[] = [
  { re: /esselunga/, name: "Esselunga", concept: "groceries" },
  { re: /ipercoop|\bcoop\b/, name: "Coop", concept: "groceries" },
  { re: /conad/, name: "Conad", concept: "groceries" },
  { re: /\blidl\b/, name: "Lidl", concept: "groceries" },
  { re: /carrefour/, name: "Carrefour", concept: "groceries" },
  { re: /eurospin/, name: "Eurospin", concept: "groceries" },
  { re: /bennet/, name: "Bennet", concept: "groceries" },
  { re: /famila/, name: "Famila", concept: "groceries" },
  { re: /\bpenny\b/, name: "Penny", concept: "groceries" },
  { re: /tigros/, name: "Tigros", concept: "groceries" },
  { re: /\bpam\b|panorama/, name: "Pam Panorama", concept: "groceries" },
  { re: /mediaworld|mediamarket|media world/, name: "MediaWorld", concept: "electronics" },
  { re: /unieuro/, name: "Unieuro", concept: "electronics" },
  { re: /euronics/, name: "Euronics", concept: "electronics" },
  { re: /leroy\s*merlin/, name: "Leroy Merlin", concept: "home" },
  { re: /bricoman|bricocenter/, name: "Bricoman", concept: "home" },
  { re: /\bikea\b/, name: "IKEA", concept: "home" },
  { re: /decathlon/, name: "Decathlon", concept: "sport" },
  { re: /\bzara\b/, name: "Zara", concept: "clothing" },
  { re: /\bovs\b/, name: "OVS", concept: "clothing" },
  { re: /\beni\b|agip/, name: "Eni", concept: "fuel" },
  { re: /\bq8\b/, name: "Q8", concept: "fuel" },
  { re: /tamoil/, name: "Tamoil", concept: "fuel" },
  { re: /\besso\b/, name: "Esso", concept: "fuel" },
  { re: /trenitalia/, name: "Trenitalia", concept: "transport" },
  { re: /\bitalo\b/, name: "Italo", concept: "transport" },
  { re: /amazon/, name: "Amazon", concept: null },
];

function detectMerchant(normText: string): Merchant | null {
  return MERCHANTS.find((m) => m.re.test(normText)) ?? null;
}

// --- Concetto per parole-chiave (quando non è un'insegna nota) ---------------
const KEYWORD_CONCEPTS: { re: RegExp; concept: string }[] = [
  { re: /pasticc|gelateri|caffetteri|\bbar\b|brioche|colazione/, concept: "bar" },
  { re: /ristorant|trattoria|pizzeri|osteria|hostaria|braceria|tavola calda/, concept: "restaurant" },
  { re: /farmaci|parafarmaci/, concept: "pharmacy" },
  { re: /distributore|carburant|gasolio|benzina|stazione di servizio|rifornimento/, concept: "fuel" },
  { re: /supermerc|alimentari|discount|\bmarket\b|macelleri|panetteri|panificio|ortofrutta/, concept: "groceries" },
  { re: /ferramenta|fai da te/, concept: "home" },
  { re: /bolletta|fornitura|\bcanone\b/, concept: "utilities" },
  { re: /biglietto|pedaggio|autostrade|telepass|parcheggio|metropolitana/, concept: "transport" },
];

function detectConcept(normText: string, merchant: Merchant | null): string | null {
  if (merchant) return merchant.concept;
  return KEYWORD_CONCEPTS.find((k) => k.re.test(normText))?.concept ?? null;
}

// Concetto → radici da cercare nei NOMI delle categorie di spesa dell'utente.
// "bar"/"restaurant" hanno un fallback su "tempo libero/svago" (leisure è una
// scelta sicura per il cibo fuori casa); electronics/clothing/sport restano
// SPECIFICI (nessun fallback generico → se l'utente non ha la categoria, niente
// suggerimento, come richiesto).
const CONCEPT_CATSYN: Record<string, string[]> = {
  groceries: ["aliment", "spesa", "supermerc", "cibo", "grocer", "food"],
  pharmacy: ["farmac", "salute", "health", "medic", "benessere"],
  fuel: ["carburant", "benzina", "trasport", "auto", "fuel", "mobilit"],
  transport: ["trasport", "viagg", "mobilit", "transport"],
  bar: ["bar", "caffetteri", "pasticc", "colazione", "tempo libero", "svago", "leisure"],
  restaurant: ["ristorant", "trattoria", "pizzeri", "tempo libero", "svago", "leisure"],
  utilities: ["bollett", "utenz", "luce", "gas", "telefon", "abbonament", "internet"],
  home: ["casa", "manutenz", "arred", "ferrament", "fai da te"],
  electronics: ["elettronic", "tecnolog"],
  clothing: ["abbigliam", "vestit"],
  sport: ["sport", "palestra"],
  children: ["figli", "istruzione", "bambin", "scuola", "children", "education"],
};

/** Categoria di SPESA dell'utente per il concetto — le SOTTOCATEGORIE hanno la
 *  priorità (es. "Spesa alimentare" → sottocategoria "Spesa"). */
function matchUserCategory(concept: string, categories: Category[]): string | null {
  const syns = CONCEPT_CATSYN[concept];
  if (!syns) return null;
  const expense = categories.filter((c) => c.kind === "expense");
  const matches: Category[] = [];
  for (const syn of syns) {
    for (const c of expense) {
      if (norm(c.name).includes(syn) && !matches.some((m) => m.id === c.id)) {
        matches.push(c);
      }
    }
  }
  if (!matches.length) return null;
  const sub = matches.find((c) => c.parentId); // sottocategoria = priorità
  return (sub ?? matches[0]).id;
}

/** Fornitore ESISTENTE riconosciuto (match fuzzy sul nome, salta il sistema). */
function matchUserVendor(
  candidates: string[],
  vendors: Vendor[]
): { id: string; name: string } | null {
  const cands = candidates.map(norm).filter((c) => c.length >= 3);
  let best: { id: string; name: string; score: number } | null = null;
  for (const v of vendors) {
    if (v.isSystem) continue;
    const nv = norm(v.name);
    if (nv.length < 3) continue;
    let score = 0;
    for (const c of cands) {
      if (c === nv) score = Math.max(score, 100);
      else if (c.includes(nv) || nv.includes(c)) score = Math.max(score, 60 + nv.length);
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { id: v.id, name: v.name, score };
    }
  }
  return best ? { id: best.id, name: best.name } : null;
}

/** Suggerisce fornitore + categoria dello scontrino incrociando i dati utente. */
export function suggestFromReceipt(
  rawText: string,
  extractedVendor: string | null,
  vendors: Vendor[],
  categories: Category[]
): ReceiptSuggestion {
  const normText = norm(`${extractedVendor ?? ""} ${rawText}`);

  const merchant = detectMerchant(normText);
  const vendorName = merchant?.name ?? extractedVendor ?? null;

  // Match sul fornitore esistente: prova col nome canonico E con l'estratto.
  const vendorMatch = matchUserVendor(
    [merchant?.name, extractedVendor].filter((s): s is string => !!s),
    vendors
  );

  const concept = detectConcept(normText, merchant);
  const categoryId = concept ? matchUserCategory(concept, categories) : null;

  return {
    vendorId: vendorMatch?.id ?? null,
    vendorName: vendorMatch?.name ?? vendorName,
    categoryId,
  };
}
