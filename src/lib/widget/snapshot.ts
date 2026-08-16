// =============================================================================
// snapshot.ts — COSA sa il widget. Nessun plugin, nessuno stato, niente i18n.
// =============================================================================
// Il widget di iOS è un processo a parte: niente WebView, niente JavaScript,
// niente `localStorage`. E soprattutto **non può decifrare**, perché la chiave
// dei dati nasce dalla password dentro l'app e non esce di lì.
//
// Quindi il widget non legge i dati: legge una FOTOGRAFIA già calcolata che
// l'app gli lascia in un contenitore condiviso a ogni caricamento. Da cui le
// due conseguenze da tenere a mente per sempre:
//
//   1. il widget mostra la situazione all'ULTIMA APERTURA dell'app, non quella
//      di adesso — per questo `updatedAt` viaggia nella fotografia ed è il
//      widget a scriverne l'ora sotto ai numeri: un dato vecchio che si dichiara
//      vecchio è onesto, un dato vecchio muto è una bugia;
//   2. ciò che non è qui dentro, il widget non può inventarselo.
//
// È lo stesso prezzo già pagato dalle notifiche (vedi `notifications/plan.ts`),
// e per lo stesso identico motivo.
//
// ⚠️ QUI SI SCRIVE POCO, DI PROPOSITO.
// Il contenitore condiviso è in chiaro sul disco, e per far funzionare i widget
// della schermata di blocco dev'essere leggibile anche a telefono bloccato:
// protezione più debole del resto. Quindi ci va il MINIMO che serve a dipingere
// dei pixel — numeri già aggregati e qualche nome — e mai gli id, le note, i
// conti per esteso o qualunque cosa permetta di ricostruire lo storico. Se un
// campo nuovo non serve a un pixel, non si aggiunge.
// =============================================================================

import { getBudgetVsActualTree } from "../analytics/budget";
import { getAccountBalance, getMonthSummary } from "../analytics/summaries";
import { isRealized, isInvestmentCash } from "../analytics/pending";
import type { AppState } from "../types";

/** Cambia quando cambia la FORMA del JSON. Il lato Swift lo controlla e, se non
 *  lo riconosce, mostra "apri l'app" invece di numeri sbagliati: l'estensione e
 *  il bundle web si aggiornano insieme, ma un utente può restare con un widget
 *  vecchio in memoria finché iOS non lo ricarica. */
export const WIDGET_SNAPSHOT_VERSION = 1;

/** Quanti conti entrano nella fotografia.
 *
 *  ⚠️ Da 5 a 12: con cinque, chi ne aveva di più non vedeva gli altri **e non
 *  aveva modo di saperlo** — il widget mostrava i più capienti e taceva.
 *  Adesso il widget li sfoglia a pagine, ma può sfogliare solo ciò che è qui
 *  dentro. Dodici copre chiunque senza gonfiare un file che sta **in chiaro**
 *  nell'App Group: sono un nome e un numero per riga. */
const MAX_ACCOUNTS = 12;

/** Quanti movimenti. ⚠️ Da qui in avanti **è** una paginazione: il widget
 *  grande ne mostra 5 per volta e le frecce sfogliano le tre pagine.
 *
 *  🔴 **Non alzarlo a cuor leggero.** Questo file sta IN CHIARO nell'App Group
 *  — è il prezzo di un widget che non sa decifrare — quindi ogni riga in più è
 *  un movimento in più leggibile senza la password. Quindici è il compromesso
 *  scelto: bastano a coprire qualche giorno di spese su tutte e tre le misure,
 *  e restano un file da un paio di kilobyte. */
const MAX_RECENT = 15;

export interface WidgetAccountBalance {
  name: string;
  /** Hex del conto: il widget ci dipinge il pallino, come la dashboard. */
  color: string;
  balance: number;
}

export interface WidgetRecentEntry {
  /** yyyy-mm-dd. Il widget la formatta secondo la lingua del telefono. */
  date: string;
  vendor: string;
  category: string | null;
  /** Sempre positivo: il segno lo decide `income`, come nel resto dell'app. */
  amount: number;
  income: boolean;
}

/** Le parole che il widget scrive accanto ai numeri.
 *
 *  ⚠️ Viaggiano nella fotografia invece di stare nel codice Swift, e non è un
 *  ripiego: l'estensione non ha i18n, e localizzarla vorrebbe dire un secondo
 *  impianto di traduzione — file `.xcstrings`, chiavi da tenere allineate a
 *  mano con `dictionaries.ts`, e una lingua che si sceglie dal TELEFONO mentre
 *  quella dell'app la sceglie l'utente dalle impostazioni. Chi tiene l'app in
 *  italiano su un telefono in inglese vedrebbe il widget in inglese, uno
 *  accanto all'altro nella stessa schermata. Trecento byte in più risolvono
 *  tutto: la lingua è già decisa quando la fotografia si scatta. */
export interface WidgetLabels {
  spent: string;
  budget: string;
  left: string;
  perDay: string;
  balance: string;
  recent: string;
  income: string;
  updated: string;
  noBudget: string;
}

export interface WidgetSnapshot {
  v: number;
  /** ISO. Quando l'app ha scattato questa fotografia — vedi il punto 1 sopra. */
  updatedAt: string;
  /** Es. "it-IT": basta al widget per `NumberFormatter` e date. */
  locale: string;
  /** Es. "EUR". Separato dal locale perché l'app permette di cambiarla. */
  currency: string;
  month: {
    /** yyyy-mm. */
    key: string;
    /** TUTTE le uscite del mese, anche quelle senza categoria. È il numero
     *  grande: "quanto ho speso" non ammette asterischi. */
    spent: number;
    income: number;
    /** Somma dei budget del mese. 0 = nessun budget impostato, e il widget
     *  mostra un invito invece di una barra vuota che sembra rotta. */
    budget: number;
    /** La parte di `spent` che cade sotto una categoria con budget: è il
     *  numeratore della barra.
     *
     *  ⚠️ Non è un doppione di `spent`, ed è il motivo per cui ce ne sono due.
     *  Il rapporto DEVE essere lo stesso che si legge nella pagina Budget,
     *  sennò l'utente vede 92% sul telefono e 78% nell'app e non sa a chi
     *  credere. Ma la spesa non categorizzata è comunque spesa e nel numero
     *  grande ci deve stare. Due numeri diversi perché rispondono a due
     *  domande diverse, ognuno etichettato con la sua. */
    budgetSpent: number;
  };
  balance: {
    total: number;
    accounts: WidgetAccountBalance[];
  };
  recent: WidgetRecentEntry[];
  labels: WidgetLabels;
}

export interface SnapshotOptions {
  /** "it-IT" / "en-US" — da `getIntlLocale()`, che qui non si importa per
   *  restare puri e provabili senza un LocaleProvider intorno. */
  locale: string;
  /** "EUR" / "USD" — da `getCurrency()`. */
  currency: string;
  /** Già tradotte da chi chiama, che ha `t()` sotto mano. */
  labels: WidgetLabels;
}

function monthKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Speso e budget del mese, presi dalla STESSA funzione che alimenta la pagina
 *  Budget. Riscrivere qui il calcolo avrebbe voluto dire due verità che scivolano
 *  l'una sull'altra al primo cambio di regola (i budget derivati dal trimestre o
 *  dall'anno, per dirne una, non sono un dettaglio ricostruibile a occhio).
 *
 *  Scope `null` = complessivo, su tutti i conti: è la vista in cui si ragiona
 *  guardando un widget, e spezzarlo per conto vorrebbe dire chiedere all'utente
 *  quale conto prima ancora di mostrargli qualcosa. */
function budgetOfMonth(
  state: AppState,
  key: string
): { budget: number; budgetSpent: number } {
  try {
    const tree = getBudgetVsActualTree(
      state.transactions,
      state.categories,
      state.budgets,
      key,
      null,
      "monthly",
      "expense"
    );
    let budget = 0;
    let budgetSpent = 0;
    for (const p of tree) {
      if (p.effectiveBudget <= 0) continue;
      budget += p.effectiveBudget;
      // Solo la spesa delle categorie che UN budget ce l'hanno: sommare anche
      // le altre gonfierebbe la barra rispetto alla pagina Budget.
      budgetSpent += p.totalActual;
    }
    return { budget, budgetSpent };
  } catch {
    // Un errore di calcolo non deve svuotare tutta la fotografia: si perde la
    // barra, restano il totale speso e i saldi.
    return { budget: 0, budgetSpent: 0 };
  }
}

/** Gli ultimi movimenti REALI, dal più recente.
 *
 *  Fuori i pianificati (non sono ancora successi) e fuori il contante degli
 *  investimenti (`isInvestmentCash`), esattamente come in dashboard: un giro
 *  in borsa che comparisse fra le spese del bar sarebbe solo rumore. */
function recentOf(state: AppState): WidgetRecentEntry[] {
  const names = new Map(state.categories.map((c) => [c.id, c.name]));
  return state.transactions
    .filter((t) => isRealized(t) && !isInvestmentCash(t))
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, MAX_RECENT)
    .map((t) => ({
      date: t.date,
      vendor: t.vendor,
      category: t.categoryId ? names.get(t.categoryId) ?? null : null,
      amount: t.amount,
      income: t.kind === "income",
    }));
}

/** I saldi: il totale e i conti più capienti.
 *
 *  Ordinati per saldo decrescente e tagliati a `MAX_ACCOUNTS`: chi ha otto
 *  conti in un widget piccolo non li legge comunque, e il totale — che è il
 *  numero che conta — resta su TUTTI, non solo su quelli mostrati. */
function balancesOf(state: AppState): WidgetSnapshot["balance"] {
  const initial = new Map(state.accounts.map((a) => [a.id, a.initialBalance]));
  const accounts = state.accounts
    .map((a) => ({
      name: a.name,
      color: a.color,
      balance: getAccountBalance(state.transactions, initial, a.id),
    }))
    .sort((x, y) => y.balance - x.balance)
    .slice(0, MAX_ACCOUNTS);
  return {
    total: getAccountBalance(state.transactions, initial, null),
    accounts,
  };
}

/** La fotografia completa. Puro: stesso stato e stesso `now` ⇒ stesso JSON. */
export function buildWidgetSnapshot(
  state: AppState,
  now: Date,
  opts: SnapshotOptions
): WidgetSnapshot {
  const key = monthKeyOf(now);
  const summary = getMonthSummary(state.transactions, key, null);
  const { budget, budgetSpent } = budgetOfMonth(state, key);
  return {
    v: WIDGET_SNAPSHOT_VERSION,
    updatedAt: now.toISOString(),
    locale: opts.locale,
    currency: opts.currency,
    month: {
      key,
      spent: summary.expense,
      income: summary.income,
      budget,
      budgetSpent,
    },
    balance: balancesOf(state),
    recent: recentOf(state),
    labels: opts.labels,
  };
}
