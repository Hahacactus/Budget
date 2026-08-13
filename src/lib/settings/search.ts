// =============================================================================
// search.ts — la lente delle Impostazioni.
// =============================================================================
// Deve trovare la voce giusta anche quando chi cerca non sa come l'abbiamo
// chiamata. Le tre cose che rendono inutile una ricerca in un menu:
//
//   1. pretende la parola esatta — chi cerca «euro» non trova «Valuta»;
//   2. si arrende su un accento o su una lettera storta — «lingua» contro
//      «língua», «notifche» contro «notifiche»;
//   3. cerca solo nei titoli — metà delle impostazioni si chiama con parole che
//      l'utente non ha mai letto («Zona pericolosa» per «elimina account»).
//
// Da qui: sinonimi espliciti su ogni voce (in ITALIANO E INGLESE, perché chi
// tiene l'app in italiano può benissimo digitare «dark»), confronto su testo
// normalizzato, e tolleranza di UNA lettera sulle parole abbastanza lunghe.
//
// Puro e senza dipendenze: la UI passa le voci già tradotte.

export interface SearchableEntry {
  /** Sezione da aprire quando si tocca il risultato. */
  sectionId: string;
  /** Titolo della voce, già tradotto. */
  title: string;
  /** Nome della sezione che la contiene, già tradotto (si mostra sotto). */
  sectionTitle: string;
  /** Sinonimi e parole che l'utente potrebbe digitare, IT + EN. */
  keywords?: string[];
  /** Testo descrittivo, cercato ma con punteggio basso. */
  description?: string;
}

export interface SearchHit extends SearchableEntry {
  score: number;
}

/** Minuscolo, senza accenti, senza punteggiatura, spazi normalizzati.
 *  ⚠️ `NFD` + rimozione dei segni combinanti: è ciò che fa incontrare
 *  «però» e «pero», e senza di esso mezza ricerca in italiano fallisce. */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Distanza di edit fermata a `max`, con lo SCAMBIO di due lettere adiacenti
 *  contato come un errore solo (Damerau, variante OSA).
 *
 *  ⚠️ Lo scambio non è un caso esotico, è il refuso più comune che esista:
 *  «lingau» per «lingua», «passwrod» per «password». Levenshtein liscio lo
 *  conta DUE — una lettera sbagliata e una fuori posto — quindi con la
 *  tolleranza a uno non lo perdona, ed era esattamente il caso che sfuggiva.
 *  Costa una riga di DP e una riga in più di memoria. */
function withinDistance(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  if (a === b) return true;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let minRiga = i;
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur.push(v);
      if (v < minRiga) minRiga = v;
    }
    // Tutta la riga è già oltre il limite: nessun percorso può rientrare.
    if (minRiga > max) return false;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length] <= max;
}

/** Quanto vale un token dentro un campo. 0 = non trovato. */
function punteggioCampo(token: string, campo: string): number {
  if (!campo) return 0;
  if (campo === token) return 100;
  if (campo.startsWith(token)) return 70;

  const parole = campo.split(" ");
  for (const p of parole) {
    if (p === token) return 80;
    if (p.startsWith(token)) return 60;
  }
  if (campo.includes(token)) return 40;

  // ⚠️ Il refuso si perdona solo da CINQUE lettere in su. Sotto, una lettera di
  // differenza cambia proprio la parola — «dati» / «dato» / «date», «casa» /
  // «cosa» — e perdonarla riempirebbe i risultati di voci che non c'entrano.
  // Le parole su cui si sbaglia davvero a digitare sono comunque più lunghe.
  if (token.length >= 5) {
    for (const p of parole) {
      if (p.length >= 5 && withinDistance(token, p, token.length >= 8 ? 2 : 1)) {
        return 30;
      }
    }
  }
  return 0;
}

/** Cerca fra le voci. Ordina per pertinenza; a parità, ordine di registro.
 *
 *  ⚠️ TUTTI i token devono trovare qualcosa: «codice recupero» non deve
 *  restituire ogni voce che contiene «codice». Il punteggio della voce è la
 *  somma dei migliori punteggi di ciascun token. */
export function searchSettings(
  entries: readonly SearchableEntry[],
  query: string
): SearchHit[] {
  const q = normalize(query);
  if (!q) return [];
  const tokens = q.split(" ").filter(Boolean);

  const out: SearchHit[] = [];
  entries.forEach((e, i) => {
    const titolo = normalize(e.title);
    const sezione = normalize(e.sectionTitle);
    const chiavi = (e.keywords ?? []).map(normalize);
    const descrizione = normalize(e.description ?? "");

    let totale = 0;
    for (const tk of tokens) {
      const migliore = Math.max(
        punteggioCampo(tk, titolo),
        // I sinonimi valgono quasi quanto il titolo: sono lì apposta per le
        // parole che l'utente usa davvero.
        ...chiavi.map((k) => punteggioCampo(tk, k) * 0.9),
        punteggioCampo(tk, sezione) * 0.5,
        punteggioCampo(tk, descrizione) * 0.35
      );
      if (migliore === 0) return; // un token a vuoto = voce scartata
      totale += migliore;
    }
    // Spareggio stabile sull'ordine del registro, così i risultati non
    // ballano fra una digitazione e l'altra.
    out.push({ ...e, score: totale - i * 0.001 });
  });

  return out.sort((a, b) => b.score - a.score);
}
