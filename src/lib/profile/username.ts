// =============================================================================
// username.ts — regole del nome utente.
// =============================================================================
// Il nome è LIBERO: spazi, accenti, maiuscole. Si legge bene in un gruppo
// condiviso, che è l'unico posto dove appare. In cambio l'unicità diventa il
// problema difficile — «Lorenzo F», «lorenzo  f» e «Lorènzo F.» sono la stessa
// cosa per un occhio umano e tre righe diverse per un database.
//
// Da qui la separazione fra:
//   - il nome COME L'HA SCRITTO l'utente, che è quello che si mostra;
//   - la sua forma NORMALIZZATA, che è quella su cui il database mette il
//     vincolo di unicità e che nessuno vede mai.
//
// Puro e senza dipendenze: lo usano la UI (per dire subito cosa non va) e la
// migrazione SQL, che ripete gli stessi controlli lato server — perché un
// controllo solo nel client lo salta chiunque sappia fare una POST.

/** Quanto può essere lungo. Misurato dove il nome sta più stretto: la riga del
 *  fornitore nel modulo dei movimenti condivisi, dove compare come «· nome»
 *  accanto a importo e categoria. Oltre i 20 caratteri lì viene tagliato, e un
 *  nome tagliato non serve a farsi riconoscere. */
export const USERNAME_MIN = 2;
export const USERNAME_MAX = 20;

/** Lettere (accentate comprese), cifre, spazio e la punteggiatura che compare
 *  davvero nei nomi. Fuori restano emoji e simboli: in un elenco di membri
 *  sono rumore, e su piattaforme diverse si disegnano in modi diversi. */
const CONSENTITI = /^[\p{L}\p{N} ._'-]+$/u;

/** Nomi che nessuno può prendersi: si spaccerebbero per l'app o per chi la
 *  gestisce. Confrontati sulla forma normalizzata. */
const RISERVATI = new Set([
  "budgetbase", "budget base", "budget", "familyvault", "admin",
  "administrator", "amministratore", "support", "supporto", "assistenza",
  "staff", "moderatore", "moderator", "system", "sistema", "root", "help",
  "info", "noreply", "no reply", "ufficiale", "official",
]);

/** Radici volgari, con i suffissi flessivi che le accompagnano.
 *
 *  ⚠️ Si confrontano come PAROLA INTERA (radice + eventuale suffisso), mai
 *  come sottostringa. È la differenza fra bloccare un insulto e bloccare
 *  «Cazzaniga», che è un cognome vero e di persone che esistono: una lista di
 *  sottostringhe fa più danni di quanti ne eviti, e il danno lo prende sempre
 *  qualcuno che non c'entrava niente. */
const RADICI_VOLGARI = [
  "cazz", "cazzo", "minchi", "stronz", "coglion", "vaffanculo", "figa",
  "puttan", "merd", "inculat", "sborr", "pompin",
  "fanculo", "porcodio", "dioporco", "diocan", "madonnaputtana",
  "fuck", "fucker", "shit", "bitch", "cunt", "asshole", "dick", "pussy",
  "whore", "slut", "nigger", "faggot", "rape", "nazi", "hitler",
];

/** Parole che sono insulti E nomi di posti o di persone vere.
 *
 *  ⚠️ Queste si bloccano SOLO se il nome utente è esattamente quello, mai
 *  quando compaiono dentro un nome più lungo. «Troia» è un comune in provincia
 *  di Foggia ed è un cognome; «Bastardo» è una frazione di Giano dell'Umbria.
 *  Trattarle come le altre significherebbe dire a una persona che il suo
 *  cognome è volgare, e chi si becca quel messaggio non ha nemmeno un modo per
 *  protestare. Con l'uguaglianza esatta, «Troia FG» o «M. Bastardo» passano e
 *  l'insulto secco no. */
const AMBIGUE = new Set([
  "troia", "troie", "bastardo", "bastarda", "bastardi", "bastarde",
]);
const SUFFISSI = "(?:o|a|i|e|one|oni|ona|one|ata|ate|ato|ati|uto|uti|ing|er|ers|s|ed|y)?";

/** Cifre usate al posto di lettere. Serve SOLO al controllo delle volgarità:
 *  «c4zz0» è la stessa parola e va bloccata uguale.
 *
 *  ⚠️ Non si usa per l'unicità. Lì produrrebbe collisioni incomprensibili —
 *  «Anna1» rifiutato perché esiste «Annal» — e nessuno capirebbe perché. */
const LEET: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s",
};

/** La forma su cui il database mette il vincolo di unicità.
 *
 *  Toglie accenti, maiuscole, punteggiatura e spazi ripetuti. Lo spazio singolo
 *  invece RESTA: «Lorenzo F» e «LorenzoF» si distinguono a occhio, e fonderli
 *  rifiuterebbe nomi legittimi senza guadagnarci niente. */
export function normalizeUsername(input: string): string {
  return input
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[._'-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function contieneVolgarita(normalizzato: string): boolean {
  const leet = normalizzato.replace(/[01345 7@$]/g, (c) => LEET[c] ?? c);
  if (AMBIGUE.has(leet)) return true;
  // Anche senza spazi: «vaffan culo» e «vaffanculo» sono la stessa cosa, e
  // spezzare una parola è il primo trucco che prova chiunque.
  const compatto = leet.replace(/\s+/g, "");
  for (const radice of RADICI_VOLGARI) {
    const re = new RegExp(`(?:^|[^\\p{L}])${radice}${SUFFISSI}(?:$|[^\\p{L}])`, "u");
    if (re.test(leet) || re.test(compatto)) return true;
  }
  return false;
}

export type UsernameProblem =
  | "empty"
  | "tooShort"
  | "tooLong"
  | "charset"
  | "noLetter"
  | "reserved"
  | "profanity";

export interface UsernameCheck {
  ok: boolean;
  /** Il nome ripulito da spazi in eccesso: è QUESTO che va salvato. */
  value: string;
  /** La chiave di unicità corrispondente. */
  key: string;
  problem?: UsernameProblem;
}

export function validateUsername(input: string): UsernameCheck {
  // Spazi in testa, in coda e doppi: si correggono in silenzio invece di
  // rifiutare. Nessuno li mette apposta.
  const value = input.replace(/\s+/g, " ").trim();
  const key = normalizeUsername(value);
  const ko = (problem: UsernameProblem): UsernameCheck => ({
    ok: false,
    value,
    key,
    problem,
  });

  if (!value) return ko("empty");
  // Si contano i CARATTERI VISIBILI: `String.length` conta le unità UTF-16, e
  // un nome pieno di lettere fuori dal latino verrebbe rifiutato a metà.
  const lunghezza = Array.from(value).length;
  if (lunghezza < USERNAME_MIN) return ko("tooShort");
  if (lunghezza > USERNAME_MAX) return ko("tooLong");
  if (!CONSENTITI.test(value)) return ko("charset");
  // Almeno una lettera: «...» o «123» non sono nomi, e un nome di sole cifre
  // si confonde con un identificativo.
  if (!/\p{L}/u.test(value)) return ko("noLetter");
  if (!key) return ko("empty");
  if (RISERVATI.has(key)) return ko("reserved");
  if (contieneVolgarita(key)) return ko("profanity");

  return { ok: true, value, key };
}
