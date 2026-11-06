// =============================================================================
// notify.ts — il lato nativo: permesso, programmazione, tocco.
// =============================================================================
// `plan.ts` decide COSA e QUANDO; qui si parla col sistema. La divisione tiene
// tutta l'aritmetica di calendario in un posto provabile senza telefono.
//
// ⚠️ SOLO NATIVO. Sul web le notifiche di sistema richiederebbero un service
// worker e un permesso del browser, e la web app è destinata a sparire: ogni
// funzione qui è un no-op silenzioso fuori da Capacitor.
//
// ⚠️ SI RIPROGRAMMA TUTTO A OGNI APERTURA. Non è spreco: gli id sono una
// funzione stabile di ciò che la notifica rappresenta (vedi `plan.ts`), quindi
// riprogrammare **sostituisce** invece di accumulare. È anche l'unico modo di
// tenere il conto aggiornato — un budget sfondato stamattina e rientrato nel
// pomeriggio non deve avvisare stasera.
// =============================================================================

import { isDesktop, isNative } from "../native";
import { t } from "../i18n/dictionaries";
import { formatMoney, monthName } from "../utils";
import { itArticle } from "../i18n/article";
import {
  planNotifications,
  routeFor,
  DEFAULT_NOTIFICATION_SETTINGS,
  BUDGET_THRESHOLD,
  type NotificationSettings,
  type Planned,
  type BudgetUsage,
} from "./plan";
import { getBudgetVsActualTree } from "../analytics/budget";
import type { AppState } from "../types";

const SETTINGS_KEY = "familyvault.notifications";

// -----------------------------------------------------------------------------
// Impostazioni
// -----------------------------------------------------------------------------

export function getNotificationSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_SETTINGS;
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

export function saveNotificationSettings(s: NotificationSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage negato: le notifiche resteranno spente, non è un errore fatale */
  }
}

// -----------------------------------------------------------------------------
// Permesso
// -----------------------------------------------------------------------------

/** Chiede il permesso, se non c'è già. Ritorna `true` se si può notificare.
 *
 *  ⚠️ Va chiesto quando l'utente ACCENDE le notifiche, mai al primo avvio: un
 *  permesso chiesto prima che si capisca a cosa serve viene negato, e su iOS
 *  negato significa che non si può più richiedere — resta solo il giro dalle
 *  impostazioni di sistema, che nessuno fa. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!isNative() || isDesktop()) return false;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const current = await LocalNotifications.checkPermissions();
    if (current.display === "granted") return true;
    if (current.display === "denied") return false;
    const asked = await LocalNotifications.requestPermissions();
    return asked.display === "granted";
  } catch {
    return false;
  }
}

// -----------------------------------------------------------------------------
// Testi
// -----------------------------------------------------------------------------

/** Il testo si compone QUI e non in `plan.ts`: là non deve entrare né la lingua
 *  né la valuta, sennò non si potrebbe più provare con un orologio finto. */
function render(n: Planned): { title: string; body: string } {
  switch (n.kind) {
    case "monthly": {
      const mese = monthName(Number(n.monthKey.slice(5, 7)) - 1);
      return {
        title: t("notif.monthly.title", { month: mese }),
        body: t("notif.monthly.body", { month: mese }),
      };
    }
    case "recurring":
      return {
        title: t("notif.recurring.title"),
        body: t("notif.recurring.body", {
          vendor: n.vendor,
          amount: formatMoney(n.amount),
        }),
      };
    case "budget":
      return {
        title: t("notif.budget.title", { category: n.categoryName }),
        body: t("notif.budget.body", {
          category: n.categoryName,
          percent: n.percent,
          // Solo l'italiano ha il segnaposto: «l'80%», «il 100%».
          art: itArticle(n.percent),
        }),
      };
  }
}

// -----------------------------------------------------------------------------
// Quali budget sono quasi sfondati
// -----------------------------------------------------------------------------

/** Si guarda il mese CORRENTE e le sole uscite: un budget si sfonda spendendo.
 *  Solo i budget complessivi (`accountId: null`), perché è la vista in cui
 *  l'utente ragiona — spezzarlo per conto darebbe tre avvisi per la stessa
 *  spesa. */
function budgetUsageNow(state: AppState, now: Date): BudgetUsage[] {
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  try {
    return getBudgetVsActualTree(
      state.transactions,
      state.categories,
      state.budgets,
      key,
      null,
      "monthly",
      "expense"
    )
      .filter((p) => p.effectiveBudget > 0 && p.ratio >= BUDGET_THRESHOLD)
      .map((p) => ({
        categoryId: p.categoryId,
        categoryName: p.name,
        ratio: p.ratio,
      }));
  } catch {
    // Un errore nel calcolo non deve impedire le altre notifiche.
    return [];
  }
}

// -----------------------------------------------------------------------------
// Programmazione
// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// Memoria «già avvisato» per i budget — una notifica per soglia per mese
// -----------------------------------------------------------------------------
// Per chiave `categoria:mese:soglia` tiene l'orario a cui l'avviso è stato
// FISSATO la prima volta. Senza, la notifica budget si riprogrammava per
// «stasera» a ogni apertura e ne scattava una nuova ogni giorno. Vive qui e non
// in plan.ts perché quel modulo è puro e non deve ricordare niente.

const BUDGET_SEEN_KEY = "familyvault.notifications.budgetSeen";

function monthKeyNow(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getBudgetSeen(): Record<string, string> {
  try {
    const raw = localStorage.getItem(BUDGET_SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** Salva la memoria dopo aver programmato: tiene solo il mese corrente (le voci
 *  vecchie sono inerti) e fissa l'orario della PRIMA volta per ogni avviso,
 *  **senza sovrascriverlo** — così l'istante non si sposta più e a sera avvenuta
 *  la notifica non si ripete. */
function persistBudgetSeen(planned: Planned[], now: Date): void {
  try {
    const monthKey = monthKeyNow(now);
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(getBudgetSeen())) {
      if (k.includes(`:${monthKey}:`)) next[k] = v; // scarta i mesi passati
    }
    for (const p of planned) {
      if (p.kind !== "budget") continue;
      const key = `${p.categoryId}:${monthKey}:${p.thresholdPct}`;
      if (!next[key]) next[key] = p.at.toISOString();
    }
    localStorage.setItem(BUDGET_SEEN_KEY, JSON.stringify(next));
  } catch {
    /* storage negato: al massimo un avviso in più, mai un dato perso */
  }
}

/** Ricalcola e riprogramma tutto. Da chiamare dopo ogni `load()` andato a buon
 *  fine e quando l'utente cambia le impostazioni.
 *
 *  Best-effort in ogni suo passo: un'app che non parte perché non è riuscita a
 *  programmare un promemoria sarebbe un pessimo affare. */
export async function rescheduleNotifications(state: AppState): Promise<number> {
  if (!isNative() || isDesktop()) return 0;
  const settings = getNotificationSettings();
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");

    // Prima si cancella ciò che è in attesa: senza, una notifica non più
    // pertinente (budget rientrato, ricorrente cancellata) resterebbe
    // programmata a tempo indeterminato.
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }

    if (!settings.enabled) return 0;
    if (!(await ensureNotificationPermission())) return 0;

    const now = new Date();
    const planned = planNotifications({
      now,
      settings,
      rules: state.recurringRules ?? [],
      budgetUsage: settings.budgetThreshold ? budgetUsageNow(state, now) : [],
      budgetSeen: getBudgetSeen(),
    });
    // Registra l'orario fissato per gli avvisi-budget (e ripulisce i mesi
    // passati) PRIMA del `return`: così vale anche quando non c'è altro da
    // programmare.
    persistBudgetSeen(planned, now);
    if (planned.length === 0) return 0;

    await LocalNotifications.schedule({
      notifications: planned.map((n) => {
        const { title, body } = render(n);
        return {
          id: n.id,
          title,
          body,
          // ⚠️ `allowWhileIdle` SERVE, e la nota precedente qui diceva il
          // contrario: non pretende affatto il permesso di allarme esatto.
          // Su Android decide fra due cose diverse —
          //   senza → `alarmManager.set(RTC, …)`: impreciso E **non sveglia il
          //           telefono**, quindi la notifica esce solo quando il
          //           dispositivo è già attivo. Sul campo si presentava tutta
          //           insieme nell'istante in cui si apriva l'app.
          //   con   → `setAndAllowWhileIdle(RTC_WAKEUP, …)`: sveglia il
          //           telefono e attraversa il risparmio energetico.
          // Resta impreciso — l'allarme al secondo vorrebbe un permesso a
          // parte, pensato per sveglie e calendari — e va benissimo: un
          // promemoria delle 20:00 che arriva alle 20:05 non ha fatto male a
          // nessuno.
          schedule: { at: n.at, allowWhileIdle: true },
          // Dove atterrare al tocco. Viaggia nella notifica e non in una
          // variabile: quando l'utente la tocca, l'app può essere stata chiusa
          // e riaperta da capo, e nessuno stato in memoria è sopravvissuto.
          extra: { route: routeFor(n) },
        };
      }),
    });
    return planned.length;
  } catch (e) {
    console.error("[notifiche] programmazione fallita", e);
    return 0;
  }
}

/** Alla fine del tutorial: la richiesta di sistema, senza un nostro «Vuoi le
 *  notifiche?» davanti (scelte dell'utente del 7 ottobre e del 4 novembre).
 *
 *  Solo se il telefono non ha MAI chiesto: chi rivede il tutorial e aveva
 *  già detto sì o no (o le aveva spente nelle Impostazioni dell'app) non deve
 *  ritrovarsele accese. Se il permesso viene negato qui, le impostazioni
 *  restano spente: accenderle lo stesso mostrerebbe un interruttore acceso che
 *  non produce niente. */
export async function enableNotificationsFromTour(state: AppState): Promise<boolean> {
  if (!isNative() || isDesktop()) return false;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const { display } = await LocalNotifications.checkPermissions();
    if (display !== "prompt" && display !== "prompt-with-rationale") return false;
  } catch {
    return false;
  }
  if (!(await ensureNotificationPermission())) return false;
  saveNotificationSettings({ ...getNotificationSettings(), enabled: true });
  await rescheduleNotifications(state);
  return true;
}

/** Com'è adesso, per l'impostazione: se il telefono lascia notificare e quanti
 *  promemoria sono davvero in attesa nel sistema. `null` se non si sa. */
export async function notificationStatus(): Promise<{ denied: boolean; pending: number } | null> {
  if (!isNative() || isDesktop()) return null;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const { display } = await LocalNotifications.checkPermissions();
    const { notifications } = await LocalNotifications.getPending();
    return { denied: display === "denied", pending: notifications.length };
  } catch {
    return null;
  }
}

/** Spegne tutto e dimentica quanto programmato. */
export async function cancelAllNotifications(): Promise<void> {
  if (!isNative() || isDesktop()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
  } catch {
    /* niente da cancellare, o plugin assente */
  }
}
