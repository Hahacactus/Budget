// =============================================================================
// balance-history.ts — com'è cresciuto (o sceso) il saldo di un conto nel tempo.
// =============================================================================
// La pagina Conti dice quanto c'è ADESSO. Questo dice come ci si è arrivati:
// un punto per ogni mese, col saldo a fine mese.
//
// Sembra banale sommare i movimenti e invece ci sono tre modi di sbagliarlo, e
// nessuno dei tre dà errore — danno solo una linea plausibile e falsa. Sono
// scritti sotto, uno accanto al pezzo di codice che li evita.

import type { Transaction } from "../types";
import { monthKey } from "../utils";
import { inScope, prettyPeriodLabel } from "./periods";
import { todayISO } from "./pending";

export interface BalancePoint {
  /** `yyyy-mm` — anche la chiave con cui si naviga a `/reports/month`. */
  monthKey: string;
  /** «Agosto 2026», già nella lingua dell'app. */
  label: string;
  /** Saldo a FINE mese. */
  balance: number;
  /** `true` = punto STIMATO, non ancora accaduto. Lo mette solo
   *  `getBalanceForecast`; nello storico vero non c'è mai. */
  forecast?: boolean;
}

/** Aritmetica sui mesi trattando `yyyy-mm` come stringa.
 *
 *  Niente `Date`: una data ISO passata a `new Date()` è mezzanotte UTC e a
 *  ovest di UTC i getter locali tornano il mese precedente (regola 6 di
 *  CLAUDE.md). Qui di calendario non serve niente — solo contare mesi. */
function addMonths(key: string, n: number): string {
  const [y, m] = key.split("-").map(Number);
  const tot = y * 12 + (m - 1) + n;
  return `${Math.floor(tot / 12)}-${String((tot % 12) + 1).padStart(2, "0")}`;
}

/** Storico del saldo, un punto per mese.
 *
 *  @param months quanti mesi mostrare, contando a ritroso da oggi. `0` = tutto. */
export function getBalanceHistory(
  transactions: Transaction[],
  initialBalances: Map<string, number>,
  accountId?: string | null,
  months = 12,
  today: string = todayISO()
): BalancePoint[] {
  // ⚠️ Esattamente lo stesso insieme di `getAccountBalance`, e non è pignoleria:
  // l'ultimo punto del grafico deve valere quanto il saldo scritto sulla card
  // accanto, sennò la stessa schermata mostra due numeri diversi per la stessa
  // cosa e nessuno dei due sembra più affidabile. Ne segue che la cassa degli
  // investimenti è INCLUSA (quei soldi dal conto escono davvero) e che si
  // esclude **tutto ciò che ha una data futura**, pianificato o no.
  const txs = transactions.filter(
    (t) => t.date <= today && inScope(t, accountId)
  );

  let initial = 0;
  if (accountId) {
    initial = initialBalances.get(accountId) ?? 0;
  } else {
    initialBalances.forEach((v) => {
      initial += v;
    });
  }

  const delta = new Map<string, number>();
  let primo: string | null = null;
  let ultimo: string | null = null;
  for (const t of txs) {
    const k = monthKey(t.date);
    delta.set(
      k,
      (delta.get(k) ?? 0) + (t.kind === "income" ? t.amount : -t.amount)
    );
    if (!primo || k < primo) primo = k;
    if (!ultimo || k > ultimo) ultimo = k;
  }

  // ⚠️ La serie finisce SEMPRE al mese corrente. Prima poteva sporgere oltre,
  // perché un movimento con data futura non pianificato contava nel saldo: ora
  // non conta più (vedi `getAccountBalance`), quindi non c'è niente da
  // disegnare là in fondo. Il futuro lo racconta la previsione tratteggiata,
  // che è una stima e si presenta come tale — una linea piena che prosegue nel
  // domani si legge invece come un fatto.
  const fine = monthKey(today);
  // Si parte dal mese PRIMA del primo movimento: quel punto vale il saldo
  // iniziale, e senza di lui un conto nuovo produce un grafico da un punto solo
  // — cioè niente da vedere.
  const inizio = primo ? addMonths(primo, -1) : fine;

  const out: BalancePoint[] = [];
  let corrente = initial;
  for (let k = inizio; k <= fine; k = addMonths(k, 1)) {
    corrente += delta.get(k) ?? 0;
    out.push({
      monthKey: k,
      label: prettyPeriodLabel("monthly", k),
      balance: corrente,
    });
  }

  // ⚠️ La finestra si taglia ALLA FINE, mai all'inizio. Il saldo di marzo
  // dipende da tutto quello che è successo prima di marzo: filtrare i movimenti
  // per data e poi far ripartire la somma dal saldo iniziale disegna una linea
  // sbagliata di tutti i soldi movimentati prima della finestra, e in una app
  // usata da anni sono quasi tutti.
  return months > 0 ? out.slice(-months) : out;
}

// =============================================================================
// Previsione
// =============================================================================
// 🔴 NON si estrapola la LINEA DEL SALDO, e questa è la decisione centrale.
//
// Chi non compila il saldo iniziale parte da zero e in un anno arriva a 10.000:
// tirare avanti quella retta direbbe «l'anno prossimo 20.000», che è falso —
// quei 10.000 non sono soldi messi da parte, sono i soldi che c'erano già e
// che il conto non sapeva. Lo stesso vale per chi importa un estratto conto:
// la prima riga può essere un giroconto d'apertura da mezzo stipendio.
//
// Si estrapola invece il FLUSSO MENSILE — quanto entra meno quanto esce in un
// mese — che è una quantità osservata direttamente e **non dipende in alcun
// modo dal saldo iniziale**. Il livello di partenza resta quello vero (l'ultimo
// punto dello storico); a quello si sommano i mesi futuri.
//
// E si usa la MEDIANA, non la media: un'auto comprata o una tredicesima
// sposterebbero la media di centinaia di euro **su ogni mese futuro**, mentre
// la mediana li ignora. È lo stesso motivo per cui non si guarda il primo anno
// di un conto: là dentro c'è quasi sempre un movimento che non si ripeterà.

/** Mesi completi guardati all'indietro per stimare il flusso tipico. */
const FORECAST_WINDOW = 12;
/** Quanti di quei mesi devono avere movimenti perché la stima abbia senso.
 *  Sotto i sei la mediana è rumore: bastano due mesi storti su quattro e la
 *  linea punta dove le pare. */
const FORECAST_MIN_MONTHS = 6;
/** Quanto lontano si proietta. Oltre il semestre la stima dice più di quanto
 *  sappia: sei mesi bastano a rispondere «sto andando verso lo zero?». */
const FORECAST_AHEAD = 6;

export interface BalanceForecast {
  /** I punti stimati, già flaggati `forecast`. Vuoto = dati insufficienti,
   *  e in quel caso non si disegna niente invece di disegnare un'ipotesi. */
  points: BalancePoint[];
  /** Il flusso mensile usato (mediana). Serve a spiegarlo nella UI. */
  monthlyNet: number;
  /** Su quanti mesi con movimenti è stata calcolata. */
  basedOnMonths: number;
}

export function getBalanceForecast(
  transactions: Transaction[],
  history: BalancePoint[],
  accountId?: string | null,
  today: string = todayISO()
): BalanceForecast {
  const niente: BalanceForecast = { points: [], monthlyNet: 0, basedOnMonths: 0 };
  if (history.length < 2) return niente;

  // ⚠️ Il mese in corso è mezzo vuoto per definizione: contarlo fra i mesi
  // tipici tirerebbe la mediana verso il basso ogni volta che si apre l'app il
  // giorno 3.
  const mesecorrente = monthKey(today);
  const completi = history.filter((p) => p.monthKey < mesecorrente);
  if (completi.length < FORECAST_MIN_MONTHS) return niente;

  const finestra = new Set(
    completi.slice(-FORECAST_WINDOW).map((p) => p.monthKey)
  );

  // ⚠️ Solo i mesi che hanno DAVVERO dei movimenti. Un mese vuoto non è un mese
  // a flusso zero: quasi sempre è un mese in cui l'utente non ha registrato
  // niente, e contarlo come zero schiaccerebbe la mediana verso lo zero
  // facendo sembrare piatto un conto che piatto non è.
  const flusso = new Map<string, number>();
  for (const t of transactions) {
    // Stesso insieme dello storico: cio' che ha una data futura non e'
    // successo, e non puo' entrare nella mediana del flusso passato.
    if (t.date > today || !inScope(t, accountId)) continue;
    const k = monthKey(t.date);
    if (!finestra.has(k)) continue;
    flusso.set(
      k,
      (flusso.get(k) ?? 0) + (t.kind === "income" ? t.amount : -t.amount)
    );
  }
  if (flusso.size < FORECAST_MIN_MONTHS) return niente;

  const ordinati = [...flusso.values()].sort((a, b) => a - b);
  const mezzo = Math.floor(ordinati.length / 2);
  const mediana =
    ordinati.length % 2 === 1
      ? ordinati[mezzo]
      : (ordinati[mezzo - 1] + ordinati[mezzo]) / 2;

  // Si riparte dall'ULTIMO punto vero, non dall'ultimo mese completo: il saldo
  // che interessa è quello di adesso.
  const ultimo = history[history.length - 1];
  const points: BalancePoint[] = [];
  let saldo = ultimo.balance;
  for (let i = 1; i <= FORECAST_AHEAD; i++) {
    const k = addMonths(ultimo.monthKey, i);
    saldo += mediana;
    points.push({
      monthKey: k,
      label: prettyPeriodLabel("monthly", k),
      balance: saldo,
      forecast: true,
    });
  }

  return { points, monthlyNet: mediana, basedOnMonths: flusso.size };
}
