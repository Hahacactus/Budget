import type { Account, Category, ScanMemory, Transaction, Vendor } from "../types";

// Motore di SUGGERIMENTO per gli scontrini: fornitore + categoria + CONTO.
// Incrocia il testo OCR con TUTTI i dati dell'utente (multi-tenant), in
// ordine di affidabilità:
//   1. MEMORIA (scan_memory): le scelte fatte dall'utente l'ultima volta che
//      ha salvato uno scontrino di QUESTO esercente (impronta = P.IVA o nome
//      normalizzato). È l'apprendimento: una correzione insegna per sempre.
//   2. STORICO: categoria/conto DOMINANTI tra i movimenti reali di quel
//      fornitore — impara gratis da tutto ciò che è stato inserito a mano.
//   3. REGOLE: dizionario insegne (~80 catene italiane) + tipo di esercente
//      (bar/ristorante/farmacia/…) → categoria di spesa più simile.
//   4. APPLE INTELLIGENCE (iPhone che ce l'hanno): nome del negozio e tipo di
//      esercente, SOLO dove le regole non arrivano. Mai importo né data: sul
//      corpus di prova il modello del telefono sbagliava 4 totali su 24, il
//      parser nessuno.
// Filosofia invariata: suggerire SOLO quando si è ragionevolmente sicuri —
// un suggerimento sbagliato è peggio di nessun suggerimento. Tutto resta
// modificabile nel form.

export interface ReceiptSuggestion {
  /** Id di un fornitore ESISTENTE dell'utente, se riconosciuto. */
  vendorId: string | null;
  /** Nome del fornitore (insegna nota o estratto) per display / quick-create. */
  vendorName: string | null;
  /** Id di una categoria di SPESA dell'utente (sottocategoria in priorità). */
  categoryId: string | null;
  /** Id del conto suggerito (dalla memoria o dallo storico del fornitore). */
  accountId: string | null;
  /** Tipo di esercente riconosciuto (badge "Bar", "Supermercato", …). */
  kind: MerchantKind | null;
  /** Origine del suggerimento più forte (per il badge "imparato"). */
  source: "memory" | "history" | "rules" | null;
  /** true = nome o tipo di esercente vengono da Apple Intelligence. */
  ai: boolean;
  /** Impronte dell'esercente (`piva:…`, `name:…`): la scan page le usa per
   *  SCRIVERE la memoria al salvataggio con le scelte finali dell'utente. */
  fingerprints: string[];
}

export type MerchantKind =
  | "groceries"
  | "bar"
  | "restaurant"
  | "pharmacy"
  | "fuel"
  | "transport"
  | "utilities"
  | "home"
  | "electronics"
  | "clothing"
  | "sport"
  | "children"
  | "beauty"
  | "pets"
  | "books"
  | "entertainment"
  | "tobacco"
  | "parking"
  | "travel"
  | "car";

/** Normalizza: minuscolo, senza accenti, punteggiatura → spazi, spazi singoli. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Suffissi legali/token generici che NON identificano l'esercente.
const LEGAL_TOKENS = new Set([
  "spa", "srl", "srls", "snc", "sas", "sapa", "scarl", "scpa", "societa",
  "soc", "cooperativa", "co", "ss", "sc", "gmbh", "ltd", "inc",
]);

/** Chiave-nome stabile per il fingerprint: normalizzata, senza suffissi
 *  legali né token di 1 lettera ("ESSELUNGA S.P.A." → "esselunga"). */
export function vendorNameKey(name: string): string {
  const toks = norm(name)
    .split(" ")
    .filter((t) => t.length > 1 && !LEGAL_TOKENS.has(t));
  return toks.join(" ") || norm(name);
}

/** Impronte dell'esercente, in ordine di affidabilità: la P.IVA (stampata su
 *  ogni scontrino fiscale, stabile per l'intera catena) poi il nome. */
export function receiptFingerprints(
  piva: string | null,
  canonicalName: string | null
): string[] {
  const out: string[] = [];
  if (piva) out.push(`piva:${piva}`);
  if (canonicalName) {
    const key = vendorNameKey(canonicalName);
    if (key.length >= 3) out.push(`name:${key}`);
  }
  return out;
}

// --- Insegne note (chain) → nome canonico + tipo merceologico ---------------
// Riconosciute OVUNQUE nel testo NORMALIZZATO (anche se la prima riga è rumore
// OCR). Le voci più SPECIFICHE stanno prima (plenitude prima di eni, ipercoop
// gestita dentro coop, …). kind null = categoria non ovvia → nessun
// suggerimento di categoria (ma il nome canonico resta utile).
interface Merchant {
  re: RegExp;
  name: string;
  kind: MerchantKind | null;
}
const MERCHANTS: Merchant[] = [
  // Supermercati e discount
  { re: /esselunga/, name: "Esselunga", kind: "groceries" },
  { re: /ipercoop|\bcoop\b/, name: "Coop", kind: "groceries" },
  { re: /conad/, name: "Conad", kind: "groceries" },
  { re: /\blidl\b/, name: "Lidl", kind: "groceries" },
  { re: /carrefour/, name: "Carrefour", kind: "groceries" },
  { re: /eurospin/, name: "Eurospin", kind: "groceries" },
  { re: /bennet/, name: "Bennet", kind: "groceries" },
  { re: /famila/, name: "Famila", kind: "groceries" },
  { re: /\bpenny\b/, name: "Penny", kind: "groceries" },
  { re: /tigros/, name: "Tigros", kind: "groceries" },
  { re: /\bpam\b|panorama/, name: "Pam Panorama", kind: "groceries" },
  { re: /\bmd\b\s*discount|\bmd\b/, name: "MD", kind: "groceries" },
  { re: /despar|eurospar|interspar/, name: "Despar", kind: "groceries" },
  { re: /\bcrai\b/, name: "Crai", kind: "groceries" },
  { re: /\bsigma\b/, name: "Sigma", kind: "groceries" },
  { re: /\btodis\b/, name: "Todis", kind: "groceries" },
  { re: /\bin\s?s\s*mercato/, name: "IN'S Mercato", kind: "groceries" },
  { re: /\baldi\b/, name: "Aldi", kind: "groceries" },
  { re: /\bgigante\b/, name: "Il Gigante", kind: "groceries" },
  { re: /\bbasko\b/, name: "Basko", kind: "groceries" },
  { re: /\bunes\b/, name: "Unes", kind: "groceries" },
  { re: /naturasi/, name: "NaturaSì", kind: "groceries" },
  // Elettronica
  { re: /mediaworld|mediamarket|media world/, name: "MediaWorld", kind: "electronics" },
  { re: /unieuro/, name: "Unieuro", kind: "electronics" },
  { re: /euronics/, name: "Euronics", kind: "electronics" },
  { re: /\btrony\b/, name: "Trony", kind: "electronics" },
  { re: /\bexpert\b/, name: "Expert", kind: "electronics" },
  { re: /\bcomet\b/, name: "Comet", kind: "electronics" },
  { re: /apple\s*store/, name: "Apple Store", kind: "electronics" },
  { re: /gamestop/, name: "GameStop", kind: "electronics" },
  // Casa, brico, arredo
  { re: /leroy\s*merlin/, name: "Leroy Merlin", kind: "home" },
  { re: /bricoman|bricocenter|bricofer/, name: "Brico", kind: "home" },
  { re: /tecnomat/, name: "Tecnomat", kind: "home" },
  { re: /\bobi\b/, name: "OBI", kind: "home" },
  { re: /\bikea\b/, name: "IKEA", kind: "home" },
  { re: /mondo\s*convenienza/, name: "Mondo Convenienza", kind: "home" },
  { re: /maisons\s*du\s*monde/, name: "Maisons du Monde", kind: "home" },
  { re: /\bjysk\b/, name: "JYSK", kind: "home" },
  { re: /kasanova/, name: "Kasanova", kind: "home" },
  { re: /\bthun\b/, name: "Thun", kind: "home" },
  // Abbigliamento
  { re: /\bzara\b/, name: "Zara", kind: "clothing" },
  { re: /\bovs\b/, name: "OVS", kind: "clothing" },
  { re: /hennes|mauritz/, name: "H&M", kind: "clothing" },
  { re: /primark/, name: "Primark", kind: "clothing" },
  { re: /uniqlo/, name: "Uniqlo", kind: "clothing" },
  { re: /bershka/, name: "Bershka", kind: "clothing" },
  { re: /pull\s*(?:and|e)?\s*bear/, name: "Pull&Bear", kind: "clothing" },
  { re: /stradivarius/, name: "Stradivarius", kind: "clothing" },
  { re: /calzedonia/, name: "Calzedonia", kind: "clothing" },
  { re: /intimissimi/, name: "Intimissimi", kind: "clothing" },
  { re: /tezenis/, name: "Tezenis", kind: "clothing" },
  { re: /terranova/, name: "Terranova", kind: "clothing" },
  { re: /piazza\s*italia/, name: "Piazza Italia", kind: "clothing" },
  { re: /\bupim\b/, name: "Upim", kind: "clothing" },
  { re: /\bcoin\b/, name: "Coin", kind: "clothing" },
  { re: /rinascente/, name: "Rinascente", kind: "clothing" },
  { re: /\bkiabi\b/, name: "Kiabi", kind: "clothing" },
  { re: /benetton/, name: "Benetton", kind: "clothing" },
  { re: /zalando/, name: "Zalando", kind: "clothing" },
  // Sport
  { re: /decathlon/, name: "Decathlon", kind: "sport" },
  { re: /cisalfa/, name: "Cisalfa Sport", kind: "sport" },
  // Cura personale e farmacie
  { re: /tigota/, name: "Tigotà", kind: "beauty" },
  { re: /acqua\s*(?:e|&)?\s*sapone/, name: "Acqua & Sapone", kind: "beauty" },
  { re: /\bkiko\b/, name: "Kiko", kind: "beauty" },
  { re: /sephora/, name: "Sephora", kind: "beauty" },
  { re: /douglas/, name: "Douglas", kind: "beauty" },
  { re: /lloyds/, name: "Lloyds Farmacia", kind: "pharmacy" },
  { re: /dr\.?\s*max/, name: "Dr. Max", kind: "pharmacy" },
  // Ristorazione e caffè
  { re: /mc\s*donald|mcdonald/, name: "McDonald's", kind: "restaurant" },
  { re: /burger\s*king/, name: "Burger King", kind: "restaurant" },
  { re: /\bkfc\b/, name: "KFC", kind: "restaurant" },
  { re: /old\s*wild\s*west/, name: "Old Wild West", kind: "restaurant" },
  { re: /roadhouse/, name: "Roadhouse", kind: "restaurant" },
  { re: /piadineria/, name: "La Piadineria", kind: "restaurant" },
  { re: /poke\s*house/, name: "Poke House", kind: "restaurant" },
  { re: /rossopomodoro/, name: "Rossopomodoro", kind: "restaurant" },
  { re: /autogrill/, name: "Autogrill", kind: "bar" },
  { re: /chef\s*express/, name: "Chef Express", kind: "bar" },
  { re: /starbucks/, name: "Starbucks", kind: "bar" },
  // Carburante (plenitude PRIMA di eni: è la sua insegna luce&gas)
  { re: /plenitude|eni\s*gas/, name: "Eni Plenitude", kind: "utilities" },
  { re: /\beni\b|agip/, name: "Eni", kind: "fuel" },
  { re: /\bq8\b/, name: "Q8", kind: "fuel" },
  { re: /tamoil/, name: "Tamoil", kind: "fuel" },
  { re: /\besso\b/, name: "Esso", kind: "fuel" },
  { re: /\bshell\b/, name: "Shell", kind: "fuel" },
  { re: /repsol/, name: "Repsol", kind: "fuel" },
  // Utenze e telefonia
  { re: /\benel\b/, name: "Enel", kind: "utilities" },
  { re: /\ba2a\b/, name: "A2A", kind: "utilities" },
  { re: /\biren\b/, name: "Iren", kind: "utilities" },
  { re: /\bhera\b/, name: "Hera", kind: "utilities" },
  { re: /\bacea\b/, name: "Acea", kind: "utilities" },
  { re: /sorgenia/, name: "Sorgenia", kind: "utilities" },
  { re: /\bedison\b/, name: "Edison", kind: "utilities" },
  { re: /vodafone/, name: "Vodafone", kind: "utilities" },
  { re: /wind\s*tre|windtre/, name: "WindTre", kind: "utilities" },
  { re: /\biliad\b/, name: "Iliad", kind: "utilities" },
  { re: /fastweb/, name: "Fastweb", kind: "utilities" },
  { re: /\btim\b/, name: "TIM", kind: "utilities" },
  // Trasporti
  { re: /trenitalia/, name: "Trenitalia", kind: "transport" },
  { re: /\bitalo\b/, name: "Italo", kind: "transport" },
  { re: /trenord/, name: "Trenord", kind: "transport" },
  { re: /flixbus/, name: "FlixBus", kind: "transport" },
  { re: /ryanair/, name: "Ryanair", kind: "transport" },
  { re: /easyjet/, name: "easyJet", kind: "transport" },
  { re: /ita\s*airways/, name: "ITA Airways", kind: "transport" },
  { re: /telepass/, name: "Telepass", kind: "transport" },
  { re: /autostrade/, name: "Autostrade", kind: "transport" },
  { re: /\buber\b/, name: "Uber", kind: "transport" },
  // Libri, cultura, intrattenimento
  { re: /feltrinelli/, name: "Feltrinelli", kind: "books" },
  { re: /mondadori/, name: "Mondadori", kind: "books" },
  { re: /giunti\b/, name: "Giunti al Punto", kind: "books" },
  { re: /\buci\b\s*cinema|\buci\b/, name: "UCI Cinemas", kind: "entertainment" },
  { re: /the\s*space/, name: "The Space Cinema", kind: "entertainment" },
  // Animali
  { re: /arcaplanet/, name: "Arcaplanet", kind: "pets" },
  { re: /maxi\s*zoo/, name: "Maxi Zoo", kind: "pets" },
  { re: /isola\s*dei\s*tesori/, name: "Isola dei Tesori", kind: "pets" },
  // Bambini
  { re: /prenatal/, name: "Prénatal", kind: "children" },
  { re: /toys\s*center/, name: "Toys Center", kind: "children" },
  { re: /bimbostore/, name: "Bimbostore", kind: "children" },
  { re: /\bchicco\b/, name: "Chicco", kind: "children" },
  // Ambigui: nome canonico utile, nessuna categoria ovvia
  { re: /amazon/, name: "Amazon", kind: null },
  { re: /poste\s*italiane/, name: "Poste Italiane", kind: null },
];

function detectMerchant(normText: string): Merchant | null {
  return MERCHANTS.find((m) => m.re.test(normText)) ?? null;
}

// --- Tipo di esercente per parole-chiave (quando non è un'insegna nota) ------
const KEYWORD_CONCEPTS: { re: RegExp; kind: MerchantKind }[] = [
  { re: /pasticc|gelateri|caffetteri|\bbar\b|brioche|colazione|yogurteri|creperi/, kind: "bar" },
  { re: /ristorant|trattoria|pizzeri|osteria|hostaria|braceria|tavola calda|agriturismo\s*ristor|kebab|sushi|poke|rosticceri|paninotec|piadineri|asporto|take\s*away|hamburgeri/, kind: "restaurant" },
  { re: /farmaci|parafarmaci|ottic|occhial|sanitaria/, kind: "pharmacy" },
  { re: /distributore|carburant|gasolio|benzina|stazione di servizio|rifornimento/, kind: "fuel" },
  { re: /supermerc|alimentari|discount|\bmarket\b|macelleri|panetteri|panificio|ortofrutta|salumeri|pescheri|enotec/, kind: "groceries" },
  { re: /ferramenta|fai da te|colorifici|idraulic|elettric[ao]\b|lavanderi|tintori|fiorai|fiorist|vivaio|garden/, kind: "home" },
  { re: /bolletta|fornitura|\bcanone\b|ricarica\s*telefonic/, kind: "utilities" },
  { re: /biglietto|pedaggio|autostrada|telepass|metropolitana|autobus|autolinee|traghett|taxi\b|autonolegg|rent\s*a\s*car/, kind: "transport" },
  { re: /parchegg|autosilo|\bsosta\b/, kind: "parking" },
  { re: /officin|gommist|autolavagg|carrozzeri|autoricambi|revision[ei]|pneumatic/, kind: "car" },
  { re: /parrucchier|barbier|estetist|acconciatur|\bnails\b|solarium|profumeri|erboristeri/, kind: "beauty" },
  { re: /veterinari|toelettatur|pet\s*shop/, kind: "pets" },
  { re: /libreri|cartoleri|cartolibreri|edicola|giornalai/, kind: "books" },
  { re: /cinema|multisala|teatro|museo|\bmostra\b|concert[oi]/, kind: "entertainment" },
  { re: /palestra|fitness|piscina|\bgym\b/, kind: "sport" },
  { re: /tabacc(?:h[ei]|heria)|ricevitori/, kind: "tobacco" },
  { re: /\bhotel\b|albergo|\bb\s?&\s?b\b|bed\s*(?:and|&)\s*breakfast|residence|camping|campeggio|ostello/, kind: "travel" },
  { re: /giocattol|toys/, kind: "children" },
  { re: /abbigliament|calzatur|scarpe\b/, kind: "clothing" },
];

function detectKind(normText: string, merchant: Merchant | null): MerchantKind | null {
  if (merchant?.kind) return merchant.kind;
  return KEYWORD_CONCEPTS.find((k) => k.re.test(normText))?.kind ?? null;
}

// Tipo esercente → radici da cercare nei NOMI delle categorie di spesa
// dell'utente. bar/restaurant/entertainment/travel hanno un fallback su
// "tempo libero/svago" (scelta sicura); i tipi merceologici SPECIFICI
// (electronics/clothing/beauty/pets/tobacco…) restano senza fallback: se
// l'utente non ha la categoria → nessun suggerimento (conservativo).
const CONCEPT_CATSYN: Record<MerchantKind, string[]> = {
  groceries: ["aliment", "spesa", "supermerc", "cibo", "grocer", "food"],
  pharmacy: ["farmac", "salute", "health", "medic", "benessere"],
  fuel: ["carburant", "benzina", "trasport", "auto", "fuel", "mobilit"],
  transport: ["trasport", "viagg", "mobilit", "transport"],
  bar: ["bar", "caffetteri", "pasticc", "colazione", "tempo libero", "svago", "leisure"],
  restaurant: ["ristorant", "trattoria", "pizzeri", "tempo libero", "svago", "leisure"],
  utilities: ["bollett", "utenz", "luce", "gas", "telefon", "abbonament", "internet"],
  home: ["casa", "manutenz", "arred", "ferrament", "fai da te"],
  electronics: ["elettronic", "tecnolog"],
  clothing: ["abbigliam", "vestit", "scarpe", "moda"],
  sport: ["sport", "palestra", "fitness"],
  children: ["figli", "istruzione", "bambin", "scuola", "children", "education"],
  beauty: ["bellezza", "estetic", "parrucch", "cura", "igiene", "profum", "beauty"],
  pets: ["animal", "pet", "veterinar", "cane", "gatto"],
  books: ["libr", "cartoler", "edicol", "istruzione", "scuola", "cultura", "book", "education"],
  entertainment: ["cinema", "teatro", "spettacol", "intratten", "tempo libero", "svago", "leisure"],
  tobacco: ["tabac", "sigarett"],
  parking: ["parchegg", "sosta", "trasport", "auto", "mobilit"],
  travel: ["viagg", "vacanz", "hotel", "travel", "tempo libero", "svago"],
  car: ["auto", "officin", "manutenz", "trasport", "mobilit"],
};

/** Categoria di SPESA dell'utente per il tipo esercente — le SOTTOCATEGORIE
 *  hanno la priorità (es. "Spesa alimentare" → sottocategoria "Spesa"). */
function matchUserCategory(kind: MerchantKind, categories: Category[]): string | null {
  const syns = CONCEPT_CATSYN[kind];
  if (!syns) return null;
  const expense = categories.filter((c) => c.kind === "expense");
  const matches: Category[] = [];
  for (const syn of syns) {
    for (const c of expense) {
      // A INIZIO parola: dentro la parola «sport» stava in «Trasporti», e
      // Decathlon finiva fra i trasporti.
      if (` ${norm(c.name)}`.includes(` ${syn}`) && !matches.some((m) => m.id === c.id)) {
        matches.push(c);
      }
    }
  }
  if (!matches.length) return null;
  const sub = matches.find((c) => c.parentId); // sottocategoria = priorità
  return (sub ?? matches[0]).id;
}

// Token commerciali generici: da soli non identificano un fornitore.
const GENERIC_TOKENS = new Set([
  "supermercato", "supermercati", "market", "minimarket", "store", "shop",
  "italia", "italiane", "italiano", "gruppo", "punto", "vendita", "negozio",
  "centro", "commerciale", "self", "service", "station",
]);

function nameTokens(s: string): string[] {
  return s
    .split(" ")
    .filter((t) => t.length >= 4 && !GENERIC_TOKENS.has(t) && !LEGAL_TOKENS.has(t));
}

/** Forma compattata (senza spazi) della stringa normalizzata: "mc donald" →
 *  "mcdonald". Fa combaciare "Mc donald" con "McDonald's" (norm "mcdonald s"),
 *  che il match per token esatto mancava ("donald" ≠ "mcdonald"). */
function squash(s: string): string {
  return s.replace(/\s+/g, "");
}

/** Radice "commerciale" di un token, IT + EN: toglie i suffissi derivativi
 *  tipici di mestieri/luoghi/prodotti così che le parole DERIVATE si equivalgano
 *  — l'utente vuole che "Gelato" agganci "gelateria" perché una è il derivato
 *  dell'altra (non per somiglianza di caratteri). Vale anche in inglese
 *  (book/bookshop/bookstore→"book"). Es. IT: gelato/gelateria→"gelat",
 *  pizza/pizzeria→"pizz", macelleria/macellaio→"macell", libro/libreria→"libr".
 *  Conservativo: uno strip per gruppo e solo se la radice resta ≥4 lettere. */
function wordStem(tok: string): string {
  let s = tok;
  const strip = (suf: string): boolean => {
    if (s.endsWith(suf) && s.length - suf.length >= 4) {
      s = s.slice(0, -suf.length);
      return true;
    }
    return false;
  };
  // Suffisso di MESTIERE/LUOGO/PRODOTTO (i più lunghi/specifici prima).
  [
    // Italiano
    "tteria", "sseria", "eria", "erie", "ificio", "aiuolo", "aiolo",
    "ista", "isti", "teca", "iere", "iera", "ieri", "aio", "aia",
    // Inglese (composti + derivativi)
    "shop", "store", "house", "ery", "ary", "ist", "ing",
  ].some(strip);
  // Desinenza finale di genere/numero (una sola): IT o/a/e/i, EN s/es/ers/y.
  strip("ers") || strip("es") || strip("i") || strip("e") ||
    strip("o") || strip("a") || strip("y") || strip("s");
  return s;
}

/** Distanza di Levenshtein ≤ max (early-exit): tollera 1 refuso OCR nel token. */
function withinEdit(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      cur.push(val);
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

/** Punteggio di match PRIMARIO (esatto/substring/squash/token/1-refuso) tra le
 *  candidate e un vendor. Nessuna radice/derivazione: quella è un fallback. */
function primaryVendorScore(
  cands: string[],
  candSquash: string[],
  nv: string,
  nvSquash: string,
  vtoks: string[]
): number {
  let score = 0;
  for (let ci = 0; ci < cands.length; ci++) {
    const c = cands[ci];
    const cs = candSquash[ci];
    if (c === nv) { score = Math.max(score, 100); continue; }
    if (c.includes(nv) || nv.includes(c)) { score = Math.max(score, 60 + nv.length); continue; }
    // Forme compattate (senza spazi): "mcdonalds" ⊃ "mcdonald".
    if (
      cs.length >= 5 && nvSquash.length >= 5 &&
      (cs.includes(nvSquash) || nvSquash.includes(cs))
    ) {
      score = Math.max(score, 55 + Math.min(cs.length, nvSquash.length));
      continue;
    }
    // Token: uguale (≥4), uno contiene l'altro (contenuto ≥5), o 1 refuso (≥5).
    if (vtoks.length) {
      const ctoks = nameTokens(c);
      for (const t of vtoks) {
        for (const ct of ctoks) {
          if (ct === t) score = Math.max(score, 45 + t.length);
          else if (t.length >= 5 && ct.includes(t)) score = Math.max(score, 40 + t.length);
          else if (ct.length >= 5 && t.includes(ct)) score = Math.max(score, 40 + ct.length);
          else if (Math.min(t.length, ct.length) >= 5 && withinEdit(t, ct, 1)) score = Math.max(score, 38);
        }
      }
    }
  }
  return score;
}

/** Match per RADICE/DERIVAZIONE (IT+EN): "gelato" ~ "gelateria", book ~ bookshop.
 *  true se un token del vendor e uno della candidata hanno la stessa radice. */
function stemVendorMatch(cands: string[], vtoks: string[]): boolean {
  if (!vtoks.length) return false;
  const stems = vtoks.map(wordStem).filter((s) => s.length >= 4);
  if (!stems.length) return false;
  for (const c of cands) {
    for (const ct of nameTokens(c)) {
      const sct = wordStem(ct);
      if (sct.length >= 4 && stems.includes(sct)) return true;
    }
  }
  return false;
}

/** Fornitore ESISTENTE riconosciuto. TOLLERANTE come il match delle categorie
 *  (l'utente lamentava "Sconosciuto" troppo facile): esatto, substring, forme
 *  SENZA spazi, TOKEN per contenimento o 1 refuso (Levenshtein ≤1). Così
 *  "Mc donald" aggancia "McDonald's", "Esse lunga" ↔ "Esselunga". Se NIENTE
 *  aggancia, e SOLO allora (fallback esplicito), si prova la RADICE/DERIVAZIONE
 *  ("Gelato" ↔ "gelateria", IT+EN). I token generici/legali restano esclusi. */
function matchUserVendor(
  candidates: string[],
  vendors: Vendor[]
): { id: string; name: string } | null {
  const cands = candidates.map(norm).filter((c) => c.length >= 3);
  const candSquash = cands.map(squash);
  const usable = vendors
    .filter((v) => !v.isSystem)
    .map((v) => ({ v, nv: norm(v.name) }))
    .filter(({ nv }) => nv.length >= 3)
    .map(({ v, nv }) => ({ v, nv, nvSquash: squash(nv), vtoks: nameTokens(nv) }));

  // Passata 1 — metodi PRIMARI.
  let best: { id: string; name: string; score: number } | null = null;
  for (const { v, nv, nvSquash, vtoks } of usable) {
    const score = primaryVendorScore(cands, candSquash, nv, nvSquash, vtoks);
    if (score > 0 && (!best || score > best.score)) {
      best = { id: v.id, name: v.name, score };
    }
  }
  if (best) return { id: best.id, name: best.name };

  // Passata 2 — FALLBACK per radice/derivazione, solo se niente ha agganciato.
  for (const { v, vtoks } of usable) {
    if (stemVendorMatch(cands, vtoks)) return { id: v.id, name: v.name };
  }
  return null;
}

// --- Storico: categoria/conto dominanti di un fornitore ----------------------

/** Moda con soglia minima 2; a parità vince il valore visto più di recente
 *  (l'array arriva in ordine date desc, com'è lo state). */
function modeOf(values: string[]): string | null {
  if (values.length < 2) return null;
  const count = new Map<string, number>();
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1);
  let bestVal: string | null = null;
  let bestN = 0;
  for (const v of values) {
    const n = count.get(v) ?? 0;
    if (n > bestN) {
      bestVal = v;
      bestN = n;
    }
  }
  return bestN >= 2 ? bestVal : null;
}

/** Categoria e conto DOMINANTI tra le spese reali di questo fornitore. */
function vendorDominant(
  vendorId: string,
  transactions: Transaction[]
): { categoryId: string | null; accountId: string | null } {
  const cats: string[] = [];
  const accs: string[] = [];
  let seen = 0;
  for (const t of transactions) {
    if (t.vendorId !== vendorId || t.kind !== "expense") continue;
    if (t.investmentTxId) continue;
    if (t.categoryId) cats.push(t.categoryId);
    accs.push(t.accountId);
    if (++seen >= 80) break; // le più recenti bastano (state = date desc)
  }
  return { categoryId: modeOf(cats), accountId: modeOf(accs) };
}

// --- Apple Intelligence: cosa si accetta -------------------------------------

// Un prezzo («3,45», «1.247,00»): la testata dello scontrino finisce lì. Qui e
// non `amountsOnLine` di parse.ts perché le fixture girano in Node senza
// bundler, e un import a runtime senza estensione non si risolve.
const PRICE_RE = /\d[.,]\d{2}(?!\d)/;

/** Il nome proposto dal modello vale solo se è STAMPATO in testa allo
 *  scontrino: ogni sua parola di 3+ caratteri deve stare nelle righe che
 *  precedono il primo importo (un refuso ammesso dalle 5 lettere in su). Il
 *  modello del telefono è piccolo, e nelle prove prendeva un articolo per il
 *  nome («Flat White») o storpiava una parola («Veterinaire»). */
export function groundedAiName(
  name: string | null | undefined,
  rawText: string
): string | null {
  const clean = name?.replace(/\s+/g, " ").trim().slice(0, 60);
  if (!clean) return null;
  const header: string[] = [];
  for (const line of rawText.split(/\r?\n/)) {
    if (header.length >= 12 || PRICE_RE.test(line)) break;
    header.push(line);
  }
  const headerNorm = norm(header.join(" "));
  const headerToks = headerNorm.split(" ");
  const toks = norm(clean).split(" ").filter((t) => t.length >= 3);
  const printed =
    toks.length > 0 &&
    toks.every(
      (t) =>
        squash(headerNorm).includes(t) ||
        (t.length >= 5 && headerToks.some((h) => withinEdit(t, h, 1)))
    );
  return printed ? clean : null;
}

/** Il tipo proposto dal modello, se è uno dei nostri ("other" non lo è). */
function aiMerchantKind(kind: string | null | undefined): MerchantKind | null {
  return kind && Object.prototype.hasOwnProperty.call(CONCEPT_CATSYN, kind)
    ? (kind as MerchantKind)
    : null;
}

// --- Suggerimento completo ----------------------------------------------------

export interface SuggestInput {
  rawText: string;
  /** Nome esercente estratto dal parser (extractVendor). */
  vendor: string | null;
  /** P.IVA estratta e validata dal parser (extractPiva). */
  piva: string | null;
  /** Lettura di Apple Intelligence, grezza: la si filtra qui. */
  ai?: { vendor: string | null; kind: string | null } | null;
}

export interface SuggestState {
  vendors: Vendor[];
  categories: Category[];
  accounts: Account[];
  transactions: Transaction[];
  scanMemory: ScanMemory[];
}

/** Suggerisce fornitore + categoria + conto incrociando TUTTI i dati utente:
 *  memoria delle correzioni → storico del fornitore → regole merceologiche. */
export function suggestFromReceipt(
  parsed: SuggestInput,
  state: SuggestState
): ReceiptSuggestion {
  const normText = norm(`${parsed.vendor ?? ""} ${parsed.rawText}`);

  const merchant = detectMerchant(normText);
  const ruleKind = detectKind(normText, merchant);
  // 4) Apple Intelligence riempie i buchi delle regole, non le scavalca:
  //    un'insegna del dizionario resta più affidabile del modello.
  const aiName = merchant ? null : groundedAiName(parsed.ai?.vendor, parsed.rawText);
  const aiKind = ruleKind ? null : aiMerchantKind(parsed.ai?.kind);
  const kind = ruleKind ?? aiKind;
  const canonicalName = merchant?.name ?? aiName ?? parsed.vendor ?? null;
  const fingerprints = receiptFingerprints(parsed.piva, canonicalName);
  // Ciò che è stato imparato prima di Apple Intelligence sta sotto il nome
  // letto dal parser: si cerca anche quello, o la memoria andrebbe persa.
  const lookup = aiName
    ? [...fingerprints, ...receiptFingerprints(null, parsed.vendor)]
    : fingerprints;

  // 1) MEMORIA per impronta: fra tutte quelle che colpiscono vince la più
  //    RECENTE, non la prima.
  //
  //    ⚠️ Prima si scorreva `fingerprints` in ordine di affidabilità (P.IVA,
  //    poi nome) e ci si fermava al primo colpo. Sembra ragionevole ed è il
  //    difetto: un esercente lascia PIÙ righe di memoria — una per la P.IVA,
  //    una per il nome letto, una per il nome del fornitore scelto — e l'OCR
  //    non legge sempre le stesse cose. La P.IVA è la riga più piccola e
  //    sbiadita di uno scontrino termico: capita spesso di leggerla e altrettanto
  //    spesso di perderla. Basta che una correzione cada su uno scontrino in cui
  //    la P.IVA non si è letta, e resta imparata solo sul nome: la riga della
  //    P.IVA conserva la scelta sbagliata e, avendo la precedenza, continua a
  //    vincere a ogni scansione successiva. Da fuori si vede questo, ed è la
  //    forma esatta in cui è stato segnalato: «non aggiorna ciò che impara, fa
  //    fede al primo scontrino di ogni tipo».
  //
  //    L'ordine di affidabilità serve a decidere CHI è l'esercente, non QUANDO
  //    è stata fatta la scelta: a parità di esercente conta l'ultima volta che
  //    l'utente si è espresso. Stessa regola del ripiego per fornitore qui
  //    sotto, che già ordinava per `updatedAt`.
  let memory: ScanMemory | null =
    lookup
      .map((f) => state.scanMemory.find((m) => m.fingerprint === f))
      .filter((m): m is ScanMemory => !!m)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0] ?? null;

  // 1a) …e fra le righe dello STESSO FORNITORE vince comunque la più recente.
  //
  //     Serve perché un esercente può lasciare righe che non si incontrano mai.
  //     Chi chiama il proprio fornitore «Farmacia» mentre l'intestazione dice
  //     «PARAFARMACIA DEL CORSO» non ha NESSUNA impronta in comune fra ciò che
  //     si legge sullo scontrino e ciò che si è scelto: le impronte dello
  //     scontrino restano ferme alla prima scelta e nulla le aggiorna mai.
  //     Le impronte dicono CHI è l'esercente; il fornitore risolto dice che è
  //     lo stesso anche quando le impronte non si somigliano, ed è l'unico filo
  //     che tiene insieme le sue righe.
  //     ⚠️ Circoscritto al medesimo `vendorId`, mai oltre: due esercenti
  //     diversi non devono contaminarsi (lo sorveglia l'asserzione 5).
  const learnedVendor = memory?.vendorId;
  if (learnedVendor) {
    const piuRecente = state.scanMemory
      .filter((m) => m.vendorId === learnedVendor)
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
    if (piuRecente && piuRecente.updatedAt > memory!.updatedAt) memory = piuRecente;
  }

  // 2) Fornitore: memoria → match fuzzy sui vendor esistenti. Il fuzzy serve
  //    anche quando il vendor imparato non esiste più (eliminato).
  const memoryVendorAlive = memory?.vendorId
    ? state.vendors.some((v) => v.id === memory?.vendorId && !v.isSystem)
    : false;
  const fuzzy = memoryVendorAlive
    ? null
    : matchUserVendor(
        [merchant?.name, aiName, parsed.vendor].filter((s): s is string => !!s),
        state.vendors
      );

  // 1b) MEMORIA per FORNITORE risolto: la memoria deve valere per la
  //     TIPOLOGIA di esercente, non per lo scontrino identico. Se l'impronta
  //     di questo scontrino non è mai stata vista (P.IVA/nome letti diversi
  //     dall'OCR) ma il fuzzy match riconosce comunque il fornitore, riusa la
  //     scelta più recente imparata per QUEL fornitore.
  if (!memory && fuzzy) {
    memory =
      state.scanMemory
        .filter((m) => m.vendorId === fuzzy.id)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0] ?? null;
  }

  // I riferimenti appresi valgono solo se le entità esistono ancora.
  const memVendor = memory?.vendorId
    ? state.vendors.find((v) => v.id === memory?.vendorId && !v.isSystem) ?? null
    : null;
  const memCategory = memory?.categoryId
    ? state.categories.find((c) => c.id === memory?.categoryId && c.kind === "expense") ?? null
    : null;
  const memAccount = memory?.accountId
    ? state.accounts.find((a) => a.id === memory?.accountId) ?? null
    : null;
  const vendorId = memVendor?.id ?? fuzzy?.id ?? null;
  const vendorName = memVendor?.name ?? fuzzy?.name ?? canonicalName;

  // 3) Categoria/conto: memoria → storico del fornitore → regole.
  const hist = vendorId
    ? vendorDominant(vendorId, state.transactions)
    : { categoryId: null, accountId: null };
  const histCategory =
    hist.categoryId && state.categories.some((c) => c.id === hist.categoryId)
      ? hist.categoryId
      : null;
  const histAccount =
    hist.accountId && state.accounts.some((a) => a.id === hist.accountId)
      ? hist.accountId
      : null;
  const rulesCategory = kind ? matchUserCategory(kind, state.categories) : null;

  const categoryId = memCategory?.id ?? histCategory ?? rulesCategory;
  const accountId = memAccount?.id ?? histAccount;

  const source: ReceiptSuggestion["source"] =
    memVendor || memCategory || memAccount
      ? "memory"
      : histCategory || histAccount
        ? "history"
        : rulesCategory
          ? "rules"
          : null;

  return {
    vendorId,
    vendorName,
    categoryId,
    accountId: accountId ?? null,
    kind,
    source,
    ai: !!(aiName || aiKind),
    fingerprints,
  };
}
