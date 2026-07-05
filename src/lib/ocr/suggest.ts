import type { Category, Vendor } from "../types";

// Motore di SUGGERIMENTO categoria + fornitore per gli scontrini: incrocia il
// testo OCR con i vendor E le categorie DELL'UTENTE (multi-tenant: ognuno ha le
// sue). Tutto è solo un suggerimento pre-compilato, l'utente può cambiarlo.

export interface ReceiptSuggestion {
  /** Id di un fornitore ESISTENTE dell'utente, se riconosciuto. */
  vendorId: string | null;
  /** Nome del fornitore riconosciuto (per display / quick-create). */
  vendorName: string | null;
  /** Id di una categoria di SPESA dell'utente, se inferita. */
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

// --- Concetti merceologici → sinonimi per matchare le categorie utente -------
// Ogni concetto ha: `triggers` (marchi/parole nello scontrino) e `catSynonyms`
// (radici da cercare nei NOMI delle categorie dell'utente). Così "Esselunga" →
// concetto "spesa" → categoria utente che contiene "aliment"/"spesa"/"cibo".
interface Concept {
  id: string;
  triggers: string[];
  catSynonyms: string[];
}

const CONCEPTS: Concept[] = [
  {
    id: "groceries",
    triggers: [
      "esselunga", "coop", "conad", "lidl", "carrefour", "eurospin", "pam",
      "bennet", "ipercoop", "sigma", "famila", "penny", "aldi", "crai",
      "tigros", "todis", "in s", "md ", "dpiu", "supermercato", "market",
      "alimentari", "macelleria", "panetteria", "panificio", "gastronomia",
      "ortofrutta", "salumeria", "discount", "iper ",
    ],
    catSynonyms: ["aliment", "spesa", "supermerc", "grocer", "food", "cibo", "casa spesa"],
  },
  {
    id: "pharmacy",
    triggers: ["farmacia", "parafarmacia", "para farmacia", "sanitaria", "ottica", "ticket sanitario"],
    catSynonyms: ["salute", "farmac", "health", "medic", "benessere", "cura"],
  },
  {
    id: "fuel",
    triggers: [
      "eni station", "eni ", "agip", "q8", "tamoil", "esso", "erg ", "api ",
      "carburante", "gasolio", "benzina", "distributore", "stazione di servizio",
      "self service", "rifornimento",
    ],
    catSynonyms: ["trasport", "carburante", "auto", "benzina", "fuel", "mobilit", "transport"],
  },
  {
    id: "transport",
    triggers: [
      "trenitalia", "italo", "atac", "atm ", "gtt", "amt ", "biglietto",
      "metropolitana", "autobus", "pedaggio", "autostrade", "telepass", "taxi",
      "aeroporto", "ryanair", "ita airways", "easyjet", "flixbus", "parcheggio", "park ",
    ],
    catSynonyms: ["trasport", "transport", "viagg", "mobilit", "auto"],
  },
  {
    id: "restaurant",
    triggers: [
      "ristorante", "trattoria", "osteria", "pizzeria", "hostaria", "locanda",
      "bar ", "caffe", "gelateria", "pasticceria", "mcdonald", "burger king",
      "coperto", "tavola calda", "sushi", "kebab", "braceria", "enoteca",
    ],
    catSynonyms: ["ristorant", "tempo libero", "svago", "uscite", "mangiare fuori", "leisure", "divertiment"],
  },
  {
    id: "utilities",
    triggers: [
      "enel", "servizio elettrico", "acea", "hera", "iren", "a2a", "bolletta",
      "fornitura", "canone", "tim ", "vodafone", "windtre", "wind tre", "fastweb",
      "iliad", "sky ", "netflix", "spotify",
    ],
    catSynonyms: ["bollett", "utenz", "utilit", "luce", "gas", "telefon", "abbonament", "internet"],
  },
  {
    id: "home",
    triggers: ["leroy merlin", "bricoman", "brico", "obi ", "ikea", "ferramenta", "mondo convenienza", "arredo"],
    catSynonyms: ["casa", "manutenz", "home", "arred", "ferrament", "fai da te"],
  },
  {
    id: "children",
    triggers: ["prenatal", "chicco", "giocattoli", "toys", "cartoleria", "libreria", "scuola", "asilo"],
    catSynonyms: ["figli", "istruzione", "bambin", "scuola", "children", "education"],
  },
  {
    id: "shopping",
    triggers: [
      "zara", "h m", "ovs", "kiabi", "primark", "decathlon", "cisalfa",
      "intimissimi", "calzedonia", "abbigliamento", "scarpe", "nike", "adidas",
      "mediaworld", "unieuro", "euronics", "trony", "amazon", "abbigliam",
    ],
    catSynonyms: ["tempo libero", "abbigliam", "shopping", "svago", "leisure", "vestit"],
  },
];

/** Trova il concetto più probabile dal testo normalizzato (marchi/keyword). */
function detectConcept(normText: string): Concept | null {
  let best: { concept: Concept; hits: number } | null = null;
  for (const c of CONCEPTS) {
    let hits = 0;
    for (const trg of c.triggers) {
      if (normText.includes(norm(trg))) hits++;
    }
    if (hits > 0 && (!best || hits > best.hits)) best = { concept: c, hits };
  }
  return best?.concept ?? null;
}

/** Categoria di SPESA dell'utente che matcha i sinonimi del concetto. */
function matchUserCategory(
  concept: Concept,
  categories: Category[]
): string | null {
  const expense = categories.filter((c) => c.kind === "expense");
  for (const syn of concept.catSynonyms) {
    const found = expense.find((c) => norm(c.name).includes(syn));
    if (found) return found.id;
  }
  return null;
}

/** Fornitore ESISTENTE riconosciuto dal testo (match fuzzy, salta il sistema). */
function matchUserVendor(
  normText: string,
  extractedVendorNorm: string,
  vendors: Vendor[]
): { id: string; name: string } | null {
  let best: { id: string; name: string; score: number } | null = null;
  for (const v of vendors) {
    if (v.isSystem) continue;
    const nv = norm(v.name);
    if (nv.length < 3) continue;
    let score = 0;
    if (extractedVendorNorm && extractedVendorNorm === nv) score = 100;
    else if (extractedVendorNorm && (extractedVendorNorm.includes(nv) || nv.includes(extractedVendorNorm)))
      score = 60 + nv.length;
    else if (normText.includes(nv)) score = 30 + nv.length; // marchio nel corpo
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
  const extractedVendorNorm = norm(extractedVendor ?? "");

  const vendorMatch = matchUserVendor(normText, extractedVendorNorm, vendors);
  const concept = detectConcept(normText);
  const categoryId = concept ? matchUserCategory(concept, categories) : null;

  return {
    vendorId: vendorMatch?.id ?? null,
    vendorName: vendorMatch?.name ?? extractedVendor ?? null,
    categoryId,
  };
}
