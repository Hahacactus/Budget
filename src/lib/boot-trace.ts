// =============================================================================
// boot-trace.ts — dove è morta l'app, quando non lascia tracce.
// =============================================================================
// Un processo ucciso dal sistema non produce un errore JavaScript: non c'è
// niente da intercettare, niente da mostrare, niente nei log della app. Dal
// telefono si vede solo l'app che si chiude, e senza un cavo non si vede
// nemmeno quello.
//
// Il rimedio è scrivere una briciola PRIMA di ogni passo rischioso. Se l'app
// muore, al riavvio la briciola è ancora lì e dice fin dove era arrivata.
//
// ⚠️ SCRITTURA SINCRONA, di proposito. `localStorage` scrive subito dal punto
// di vista del JavaScript; le Preferences di Capacitor sono asincrone e una
// morte durante l'`await` si porterebbe via proprio l'ultima briciola, che è
// l'unica che conta.
//
// ⚠️ Le briciole non contengono dati dell'utente: solo nomi di passi. Non è un
// dettaglio da poco — questo file esiste per essere letto e riferito.
// =============================================================================

const KEY = "familyvault.boot.trace";
const MAX_STEPS = 40;

export type BootTrace = {
  /** I passi raggiunti, in ordine. */
  steps: string[];
  /** true quando l'avvio è arrivato in fondo: allora non c'è niente da dire. */
  ok: boolean;
  /** Quando è cominciato quell'avvio (ISO), per distinguere il vecchio dal nuovo. */
  startedAt: string;
};

function read(): BootTrace | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as BootTrace;
    return Array.isArray(t?.steps) ? t : null;
  } catch {
    return null;
  }
}

function write(t: BootTrace): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
  } catch {
    /* storage pieno o negato: si perde la diagnosi, non l'app */
  }
}

/** L'avvio precedente si è interrotto? Restituisce la sua traccia, o null se
 *  era andato a buon fine (o se è il primo avvio in assoluto). */
const SAFE_ENDPOINTS = ["login:pronto", "pronto"];

export function takeCrashedTrace(): BootTrace | null {
  const t = read();
  if (!t || t.ok) return null;
  // ⚠️ Restare fermi sul login NON è un crash: chi apre l'app, non accede e la
  // chiude lascia una traccia incompleta identica a quella di una morte. Senza
  // questa distinzione la guardia griderebbe al lupo a ogni avvio.
  if (SAFE_ENDPOINTS.includes(t.steps[t.steps.length - 1] ?? "")) return null;
  if (t.steps.length === 0) return null;
  return t;
}

/** Comincia una traccia nuova. Da chiamare una sola volta per avvio, DOPO aver
 *  letto quella vecchia. */
export function startBootTrace(): void {
  write({ steps: [], ok: false, startedAt: new Date().toISOString() });
}

/** Segna un passo raggiunto. Va messo **prima** dell'operazione rischiosa, non
 *  dopo: se la morte arriva durante, la briciola dev'essere già sul disco. */
export function markBoot(step: string): void {
  const t = read();
  if (!t || t.ok) return;
  if (t.steps.length >= MAX_STEPS) return;
  // Un passo che si ripete (React monta due volte in sviluppo) non si duplica:
  // l'elenco deve restare leggibile a occhio.
  if (t.steps[t.steps.length - 1] === step) return;
  t.steps.push(step);
  write(t);
}

/** L'avvio è arrivato in fondo: da qui in poi non c'è niente da segnalare. */
export function bootSucceeded(): void {
  const t = read();
  if (!t) return;
  t.ok = true;
  write(t);
}

/** Dimentica tutto (dopo che l'utente ha letto il rapporto). */
export function clearBootTrace(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nulla da fare */
  }
}
