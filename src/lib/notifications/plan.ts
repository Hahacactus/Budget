// =============================================================================
// plan.ts — QUANDO e SU COSA notificare. Nessun plugin, nessuno stato, niente i18n.
// =============================================================================
// Il modulo decide, `notify.ts` esegue. La separazione non è cerimonia: la
// pianificazione è tutta aritmetica di calendario — il tipo di codice che
// sbaglia di un giorno o di un fuso e nessuno se ne accorge finché una notifica
// non arriva il 31 invece che il 1° — e qui si può provare con un orologio
// finto, senza telefono e senza permessi.
//
// ⚠️ IL TESTO DI UNA NOTIFICA È CONGELATO QUANDO LA SI PROGRAMMA.
// Quando scatta l'app è chiusa e non può ricalcolare niente, e con la cifratura
// end-to-end **nemmeno il server può**: gli importi non sa leggerli. Quindi:
//
//   - ciò che si sa in anticipo (una ricorrente ha data e importo già scritti)
//     può portare i numeri veri;
//   - ciò che dipende da quel che succederà (quanto avrai speso il 1°) resta
//     generico, e i numeri si vedono aprendo.
//
// Non è un limite da aggirare: è il prezzo della cifratura, ed è quello giusto.
// =============================================================================

import { nextOccurrence } from "../recurring-rules";
import type { RecurringRule } from "../types";

/** Il primo di ogni mese, a quest'ora. Deciso col committente il 10 agosto. */
export const MONTHLY_HOUR = 9;
/** La sera, per non arrivare mentre l'utente sta già guardando l'app. */
export const BUDGET_HOUR = 20;
/** Il giorno prima della scadenza, la mattina: c'è ancora tempo per agire. */
export const RECURRING_HOUR = 9;

/** Quanti mesi di riepiloghi programmare in anticipo.
 *
 *  ⚠️ Non è "per sempre": iOS tiene al massimo **64 notifiche in attesa** per
 *  app e scarta le eccedenti in silenzio. Si riprogramma tutto a ogni apertura,
 *  quindi dodici mesi sono un margine abbondante anche per chi apre l'app due
 *  volte l'anno. */
export const MONTHLY_HORIZON = 12;
const MAX_RECURRING = 30;
const MAX_BUDGET = 10;

/** Oltre questa quota di budget consumata, si avvisa. */
export const BUDGET_THRESHOLD = 0.8;

export interface NotificationSettings {
  /** L'interruttore generale: spento, non si programma niente. */
  enabled: boolean;
  monthlyReport: boolean;
  recurringDue: boolean;
  budgetThreshold: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  monthlyReport: true,
  recurringDue: true,
  budgetThreshold: true,
};

/** Una categoria che ha superato la soglia, già calcolata da chi ha lo stato in
 *  mano: qui non si sa niente di movimenti e budget, si sa solo decidere QUANDO
 *  dirlo. */
export interface BudgetUsage {
  categoryId: string;
  categoryName: string;
  /** speso / budget. 0,87 = 87%. */
  ratio: number;
}

export type Planned =
  | { id: number; kind: "monthly"; at: Date; monthKey: string }
  | {
      id: number;
      kind: "recurring";
      at: Date;
      ruleId: string;
      vendor: string;
      amount: number;
      /** Giorno in cui il movimento nascerà davvero. */
      date: string;
    }
  | {
      id: number;
      kind: "budget";
      at: Date;
      categoryId: string;
      categoryName: string;
      /** Percentuale intera, già arrotondata: 87 e non 0,8712. */
      percent: number;
    };

export interface PlanInput {
  now: Date;
  settings: NotificationSettings;
  rules: readonly RecurringRule[];
  budgetUsage: readonly BudgetUsage[];
}

// -----------------------------------------------------------------------------
// Identificativi
// -----------------------------------------------------------------------------
// Android pretende un `int` a 32 bit, e lo stesso id riprogrammato SOSTITUISCE
// la notifica invece di aggiungerne una seconda. È esattamente quello che
// serve: riaprendo l'app dieci volte al giorno non si accumulano dieci avvisi
// dello stesso budget. Da qui l'id deve essere una funzione **stabile** di ciò
// che la notifica rappresenta, mai un contatore o un caso.

const KIND_OFFSET = { monthly: 100_000, recurring: 200_000, budget: 300_000 };

/** djb2, troncato. Serve solo a distribuire: non è un hash crittografico e non
 *  deve esserlo — una collisione qui fa sovrascrivere una notifica, non apre
 *  niente a nessuno. */
function hashId(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) | 0;
  return Math.abs(h) % 90_000;
}

// -----------------------------------------------------------------------------

/** Il primo del mese `offset` mesi dopo quello corrente, all'ora stabilita.
 *  Costruita coi getter LOCALI: `new Date("2026-09-01")` sarebbe mezzanotte
 *  UTC e a ovest di Greenwich cadrebbe il 31 agosto. */
function firstOfMonth(now: Date, offset: number, hour: number): Date {
  return new Date(now.getFullYear(), now.getMonth() + offset, 1, hour, 0, 0, 0);
}

function monthKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Il mese CHIUSO quando scatta la notifica del primo: quello precedente.
 *  È il report che l'utente vuole vedere — non il mese appena cominciato, che
 *  è vuoto. */
function closedMonthFor(firstOfNext: Date): string {
  return monthKeyOf(new Date(firstOfNext.getFullYear(), firstOfNext.getMonth() - 1, 1));
}

/** Le notifiche del riepilogo mensile.
 *
 *  Una per mese invece di UNA ripetuta all'infinito, perché una ripetuta
 *  avrebbe il testo congelato per sempre e non potrebbe dire «il tuo riepilogo
 *  di **luglio**» — che è tutta la differenza fra un avviso e una cosa che
 *  viene voglia di aprire. */
function planMonthly(now: Date): Planned[] {
  const out: Planned[] = [];
  for (let i = 0; out.length < MONTHLY_HORIZON; i++) {
    const at = firstOfMonth(now, i, MONTHLY_HOUR);
    // Il primo del mese corrente è quasi sempre già passato: si salta.
    if (at.getTime() <= now.getTime()) continue;
    const monthKey = closedMonthFor(at);
    out.push({ id: KIND_OFFSET.monthly + hashId(monthKey), kind: "monthly", at, monthKey });
  }
  return out;
}

/** Le ricorrenti in scadenza: avviso il giorno PRIMA, la mattina.
 *
 *  È l'unica famiglia che può portare numeri esatti — data e importo sono già
 *  scritti nella regola — e l'unica il cui valore sta tutto nell'arrivare
 *  prima, non dopo: a scadenza avvenuta l'informazione non serve più. */
function planRecurring(now: Date, rules: readonly RecurringRule[]): Planned[] {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const out: Planned[] = [];
  for (const rule of rules) {
    const date = nextOccurrence(rule, today);
    if (!date) continue;
    // Il giorno prima, costruito coi componenti: `new Date("2026-08-15")` è
    // mezzanotte UTC e a ovest di Greenwich cadrebbe il 14. Passando y/m/d ai
    // getter locali il giorno resta quello scritto, e il `-1` sul giorno gestisce
    // da sé l'inizio mese (giorno 0 = ultimo del mese precedente).
    const [y, m, d] = date.split("-").map(Number);
    const at = new Date(y, m - 1, d - 1, RECURRING_HOUR, 0, 0, 0);
    // Scadenza domani e sono già le 10: l'avviso di stamattina è perso, e
    // programmarlo nel passato significa che il sistema lo consegna subito o
    // lo scarta — entrambe sbagliate.
    if (at.getTime() <= now.getTime()) continue;
    out.push({
      id: KIND_OFFSET.recurring + hashId(rule.id),
      kind: "recurring",
      at,
      ruleId: rule.id,
      vendor: rule.vendor,
      amount: rule.amount,
      date,
    });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_RECURRING);
}

/** I budget quasi sfondati: stasera, o domani sera se stasera è già passata.
 *
 *  L'app se ne accorge solo da aperta — ed è sufficiente, perché la soglia la
 *  si supera proprio aggiungendo un movimento. */
function planBudget(now: Date, usage: readonly BudgetUsage[]): Planned[] {
  const tonight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    BUDGET_HOUR,
    0,
    0,
    0
  );
  const at =
    tonight.getTime() > now.getTime()
      ? tonight
      : new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + 1,
          BUDGET_HOUR,
          0,
          0,
          0
        );
  return usage
    .filter((u) => u.ratio >= BUDGET_THRESHOLD)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, MAX_BUDGET)
    .map((u) => ({
      id: KIND_OFFSET.budget + hashId(u.categoryId),
      kind: "budget" as const,
      at,
      categoryId: u.categoryId,
      categoryName: u.categoryName,
      percent: Math.round(u.ratio * 100),
    }));
}

/** Tutto ciò che va programmato adesso, in ordine di arrivo.
 *
 *  Si ricalcola per intero a ogni apertura dell'app e si riprogramma: gli id
 *  sono stabili, quindi riprogrammare SOSTITUISCE invece di accumulare. */
export function planNotifications(input: PlanInput): Planned[] {
  const { now, settings, rules, budgetUsage } = input;
  if (!settings.enabled) return [];
  const out: Planned[] = [
    ...(settings.monthlyReport ? planMonthly(now) : []),
    ...(settings.recurringDue ? planRecurring(now, rules) : []),
    ...(settings.budgetThreshold ? planBudget(now, budgetUsage) : []),
  ];
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Dove atterra il tocco. Il riepilogo porta sul mese CHIUSO, che è quello che
 *  l'utente si aspetta di vedere. */
export function routeFor(n: Planned): string {
  switch (n.kind) {
    case "monthly":
      return `/reports/month?key=${n.monthKey}`;
    case "recurring":
      return "/transactions?filter=planned";
    case "budget":
      return "/budget";
  }
}
