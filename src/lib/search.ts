// =============================================================================
// FUZZY SEARCH HELPERS
// =============================================================================
// Utilità riutilizzabili per ricerca smart in tutta l'app.
//  - tokenizeQuery(): divide la query in parole tolleranti a virgole, punti,
//    apostrofi, slashes. Restituisce token lowercased non vuoti.
//  - scoreText(): calcola un punteggio 0..1 di quanto un testo "assomiglia"
//    a un singolo token. Mix di:
//      • match esatto (1.0)
//      • prefix match (0.9)
//      • substring (0.7)
//      • token-based overlap (0..0.85)
//      • Levenshtein ratio per typos (0..0.85)
//    Il massimo dei vari segnali vince → robusto su varie tipologie di errore.
//  - scoreItem(): dato un set di token e una lista di campi (stringhe), calcola
//    lo score complessivo come media dei massimi score per token contro QUALCHE
//    campo. Tutti i token devono matchare (>= MIN_SCORE_PER_TOKEN), sennò 0.
// =============================================================================

const MIN_SCORE_PER_TOKEN = 0.45;

/** Interpreta una stringa di soli digit+separatori (IT/EN) come numero.
 *  "12,50"→12.5 · "12.50"→12.5 · "1.234,56"→1234.56 · "1,234.56"→1234.56 · NaN
 *  se non valida. Compatto: l'input è già ripulito da valuta/spazi/lettere. */
function parseNumericString(s: string): number {
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    // L'ULTIMO separatore è il decimale (IT: 1.234,56 · EN: 1,234.56).
    s =
      s.lastIndexOf(",") > s.lastIndexOf(".")
        ? s.replace(/\./g, "").replace(",", ".")
        : s.replace(/,/g, "");
  } else if (hasComma) {
    s = s.replace(/,/g, ".");
  } else if (hasDot) {
    // Solo punto: gruppo finale di 3 cifre = separatore migliaia (1.234→1234).
    if (s.slice(s.lastIndexOf(".") + 1).length === 3) s = s.replace(/\./g, "");
  }
  return parseFloat(s);
}

/**
 * Se la query di ricerca è un NUMERO PURO (un prezzo — es. "12,50", "€12",
 * "1.234,56") ritorna quel valore, così i movimenti si possono filtrare per
 * importo ESATTO invece che per somiglianza fuzzy (prima "25" pescava anche
 * 250 / 2,50). Ritorna null per qualunque query con lettere/date/slash →
 * ricerca testuale normale. Un intero puro tra 2000 e 2099 è trattato come
 * ANNO (non prezzo): per un prezzo intero ambiguo basta scriverlo coi decimali.
 */
export function parsePriceQuery(raw: string): number | null {
  const cleaned = raw.trim().replace(/[€$£¥\s]/g, "");
  if (!cleaned || !/^[\d.,]+$/.test(cleaned)) return null;
  const n = parseNumericString(cleaned);
  if (!Number.isFinite(n)) return null;
  const hasDecimalSep = /[.,]/.test(cleaned);
  if (Number.isInteger(n) && n >= 2000 && n <= 2099 && !hasDecimalSep) return null;
  return n;
}

/** Confronto importi al centesimo (evita i falsi negativi dei float). */
export function sameAmount(a: number, b: number): boolean {
  return Math.round(a * 100) === Math.round(b * 100);
}

/** Normalizza una stringa per il matching:
 *  - lowercase
 *  - rimuove accenti
 *  - sostituisce virgole/punti/apostrofi/slash/backslash con spazi
 *  - colpse spazi multipli
 *  - trim */
export function normalize(input: string): string {
  if (!input) return "";
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[,.;:!?'"`/\\(){}\[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Spezza la query in token. Se l'utente scrive "ale, esselunga" otteniamo
 *  ["ale", "esselunga"] (la virgola viene assorbita da `normalize`). */
export function tokenizeQuery(query: string): string[] {
  const n = normalize(query);
  if (!n) return [];
  return n.split(" ").filter((t) => t.length > 0);
}

/** Levenshtein distance — DP O(m·n). */
function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

/** Score 0..1 di quanto `text` matcha `token`. Robust agli errori di
 *  battitura grazie a Levenshtein. */
export function scoreText(text: string, token: string): number {
  if (!token || !text) return 0;
  const T = normalize(text);
  const Q = token; // già normalizzato dal chiamante
  if (!T) return 0;
  if (T === Q) return 1;
  if (T.startsWith(Q)) return 0.92;
  if (T.includes(Q)) return 0.78;

  // Token-based: dividi text in parole e prendi il miglior match per parola
  const words = T.split(" ").filter(Boolean);
  let best = 0;
  for (const w of words) {
    if (w === Q) {
      best = Math.max(best, 0.95);
      continue;
    }
    if (w.startsWith(Q)) {
      best = Math.max(best, 0.85);
      continue;
    }
    if (w.includes(Q)) {
      best = Math.max(best, 0.7);
      continue;
    }
    // Levenshtein ratio: 1 = identico, 0 = completamente diverso
    const lev = levenshtein(w, Q);
    const maxLen = Math.max(w.length, Q.length);
    const ratio = maxLen === 0 ? 0 : 1 - lev / maxLen;
    // Solo se entrambe le stringhe sono almeno 3 caratteri, altrimenti
    // tipicamente il ratio è alto solo per chance.
    if (Q.length >= 3 && w.length >= 3 && ratio >= 0.7) {
      best = Math.max(best, ratio * 0.8);
    }
  }
  return best;
}

/** Calcola lo score di un "item" composto da più campi testuali contro una
 *  lista di token. TUTTI i token devono trovare almeno un campo che matcha
 *  con score >= MIN_SCORE_PER_TOKEN, sennò ritorniamo 0 (nessun match).
 *
 *  Lo score finale è la MEDIA dei migliori per ogni token, così:
 *  - una query a 1 token premia chi matcha ESATTAMENTE
 *  - una query a 2 token premia chi matcha entrambi bene
 *  - i campi possono essere weighted: più alto il peso, più conta il match
 *    su quel campo. Default = 1 ovunque. */
export interface FieldEntry {
  text: string;
  /** Default 1. Per dare priorità (es. vendor > note), aumentare a 1.5. */
  weight?: number;
}

export function scoreItem(
  fields: FieldEntry[],
  tokens: string[]
): number {
  if (tokens.length === 0) return 1; // no query → tutti ammessi
  let totalScore = 0;
  for (const t of tokens) {
    let bestForToken = 0;
    for (const f of fields) {
      const s = scoreText(f.text, t) * (f.weight ?? 1);
      if (s > bestForToken) bestForToken = s;
    }
    if (bestForToken < MIN_SCORE_PER_TOKEN) return 0; // token non matchato
    totalScore += bestForToken;
  }
  return totalScore / tokens.length;
}
