#!/bin/sh
# =============================================================================
# test-notification-plan.sh — quando parte una notifica, e su cosa.
# =============================================================================
# Compilato perche' il modulo importa `../recurring-rules` senza estensione.
# Uso: sh scripts/test-notification-plan.sh
set -e
cd "$(dirname "$0")/.."
ROOT="$PWD"
OUT="$(mktemp -d "$PWD/.tmp-np-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/notifications/plan.ts src/lib/i18n/article.ts

cat > "$OUT/run.cjs" <<'JS'
// =============================================================================
// test-notification-plan.ts — quando parte una notifica, e su cosa.
// =============================================================================
// Aritmetica di calendario: il tipo di codice che sbaglia di un giorno, o cade
// sul cambio d'anno, senza mai dare un errore. Il difetto si scopre quando una
// notifica arriva il 31 invece che il 1°, cioe' dopo, dall'utente.
//
// Uso: sh scripts/test-notification-plan.sh
// =============================================================================

const {
  planNotifications,
  routeFor,
  DEFAULT_NOTIFICATION_SETTINGS,
  MONTHLY_HORIZON,
} = require("./notifications/plan.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  if (a !== b) {
    failures++;
    console.error(`FAIL ${label}: ${a} != ${b}`);
  } else console.log(`ok   ${label}`);
};

const ON = { ...DEFAULT_NOTIFICATION_SETTINGS, enabled: true };
const solo = (s) => ({
  enabled: true,
  monthlyReport: false,
  recurringDue: false,
  budgetThreshold: false,
  ...s,
});

const rule = (over = {}) =>
  ({
    id: "r1",
    kind: "expense",
    accountId: "a1",
    categoryId: null,
    vendorId: null,
    vendor: "Netflix",
    amount: 12.99,
    notes: "",
    frequency: "monthly",
    startDate: "2026-01-15",
    endDate: null,
    active: true,
    ...over,
  });

const stamp = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;

const kind = (list, k) => list.filter((n) => n.kind === k);

// --- 1. L'interruttore generale ---------------------------------------------
eq(
  "spento: non si programma niente",
  planNotifications({
    now: new Date(2026, 7, 10, 12, 0),
    settings: { ...ON, enabled: false },
    rules: [rule()],
    budgetUsage: [{ categoryId: "c1", categoryName: "Spesa", ratio: 0.9 }],
  }).length,
  0
);

// --- 2. Riepilogo mensile: il PRIMO del mese, non ogni 30 giorni -------------
// E' la richiesta esplicita del committente: non deve partire a 30 giorni
// dall'installazione, ma a ogni inizio mese vero.
{
  const now = new Date(2026, 7, 10, 12, 0); // 10 agosto 2026, mezzogiorno
  const m = kind(planNotifications({ now, settings: solo({ monthlyReport: true }), rules: [], budgetUsage: [] }), "monthly");

  eq("dodici mesi programmati in anticipo", m.length, MONTHLY_HORIZON);
  eq("il primo arriva il 1 settembre alle 09:00", stamp(m[0].at), "2026-09-01 09:00");
  eq("e mostra il mese CHIUSO, agosto", m[0].monthKey, "2026-08");
  eq("il secondo e' il 1 ottobre", stamp(m[1].at), "2026-10-01 09:00");
  eq("sempre giorno 1", m.every((n) => n.at.getDate() === 1), true);
  eq("sempre alle 9 in punto", m.every((n) => n.at.getHours() === 9 && n.at.getMinutes() === 0), true);
  // Gli intervalli NON sono costanti: 30, 31, 28 giorni. E' la prova che si
  // segue il calendario e non un contatore.
  const giorni = (m[1].at.getTime() - m[0].at.getTime()) / 86_400_000;
  eq("l'intervallo segue il calendario (settembre ha 30 giorni)", giorni, 30);
  eq("il tocco porta sul mese chiuso", routeFor(m[0]), "/reports/month?key=2026-08");
}

// --- 3. Il cambio d'anno ----------------------------------------------------
// Il 1 gennaio il mese chiuso e' DICEMBRE DELL'ANNO PRIMA. Sbagliarlo manda
// l'utente su un report vuoto proprio nel mese in cui guarda i conti.
{
  const now = new Date(2026, 11, 20, 12, 0); // 20 dicembre 2026
  const m = kind(planNotifications({ now, settings: solo({ monthlyReport: true }), rules: [], budgetUsage: [] }), "monthly");
  eq("1 gennaio 2027 alle 09:00", stamp(m[0].at), "2027-01-01 09:00");
  eq("mostra dicembre 2026, non gennaio", m[0].monthKey, "2026-12");
}

// --- 4. Il primo del mese gia' passato non si riprogramma nel passato --------
{
  const now = new Date(2026, 7, 1, 15, 0); // 1 agosto, ore 15: le 9 sono passate
  const m = kind(planNotifications({ now, settings: solo({ monthlyReport: true }), rules: [], budgetUsage: [] }), "monthly");
  eq("si riparte da settembre", stamp(m[0].at), "2026-09-01 09:00");
  eq("nessuna nel passato", m.every((n) => n.at.getTime() > now.getTime()), true);
}
{
  const now = new Date(2026, 7, 1, 7, 0); // 1 agosto, ore 7: le 9 devono ancora arrivare
  const m = kind(planNotifications({ now, settings: solo({ monthlyReport: true }), rules: [], budgetUsage: [] }), "monthly");
  eq("stamattina alle 9 e' ancora buona", stamp(m[0].at), "2026-08-01 09:00");
  eq("e mostra luglio", m[0].monthKey, "2026-07");
}

// --- 5. Ricorrenti: il giorno PRIMA, la mattina -----------------------------
{
  const now = new Date(2026, 7, 10, 12, 0);
  const r = kind(
    planNotifications({
      now,
      settings: solo({ recurringDue: true }),
      rules: [rule({ startDate: "2026-01-15" })],
      budgetUsage: [],
    }),
    "recurring"
  );
  eq("una sola, per la prossima occorrenza", r.length, 1);
  eq("scadenza il 15 agosto", r[0].date, "2026-08-15");
  eq("avviso il 14 alle 09:00", stamp(r[0].at), "2026-08-14 09:00");
  eq("con l'importo esatto", r[0].amount, 12.99);
  eq("e il nome", r[0].vendor, "Netflix");
}
{
  // Scadenza domani, ma le 9 di oggi sono passate: non si programma nel passato.
  const now = new Date(2026, 7, 14, 18, 0);
  const r = kind(
    planNotifications({
      now,
      settings: solo({ recurringDue: true }),
      rules: [rule({ startDate: "2026-01-15" })],
      budgetUsage: [],
    }),
    "recurring"
  );
  eq("avviso di stamattina perso: si salta", r.length, 0);
}
{
  const now = new Date(2026, 7, 10, 12, 0);
  eq(
    "una regola interrotta non notifica",
    kind(
      planNotifications({
        now,
        settings: solo({ recurringDue: true }),
        rules: [rule({ active: false })],
        budgetUsage: [],
      }),
      "recurring"
    ).length,
    0
  );
}

// --- 6. Budget: stasera, o domani sera se stasera e' passata ----------------
{
  const uso = [
    { categoryId: "c1", categoryName: "Spesa", ratio: 0.87 },
    { categoryId: "c2", categoryName: "Benzina", ratio: 0.42 },
    { categoryId: "c3", categoryName: "Bar", ratio: 1.3 },
  ];
  const pomeriggio = kind(
    planNotifications({ now: new Date(2026, 7, 10, 14, 0), settings: solo({ budgetThreshold: true }), rules: [], budgetUsage: uso }),
    "budget"
  );
  eq("solo chi ha superato la soglia", pomeriggio.length, 2);
  eq("il piu' sfondato per primo", pomeriggio[0].categoryName, "Bar");
  eq("percentuale intera, non 0,87", pomeriggio[0].percent, 130);
  eq("stasera alle 20", stamp(pomeriggio[0].at), "2026-08-10 20:00");

  const sera = kind(
    planNotifications({ now: new Date(2026, 7, 10, 22, 0), settings: solo({ budgetThreshold: true }), rules: [], budgetUsage: uso }),
    "budget"
  );
  eq("dopo le 20: domani sera, non subito", stamp(sera[0].at), "2026-08-11 20:00");
}

// --- 6b. Una volta al mese, non ogni sera --------------------------------------
// Il difetto era: riaprendo l'app ogni giorno oltre l'80%, un avviso ogni sera.
// Ora l'orario si RICORDA (budgetSeen) e a sera avvenuta non si ripete.
{
  const settings = solo({ budgetThreshold: true });
  const uso = [{ categoryId: "c1", categoryName: "Spesa", ratio: 0.9 }];

  const primo = kind(planNotifications({ now: new Date(2026, 7, 10, 14, 0), settings, rules: [], budgetUsage: uso, budgetSeen: {} }), "budget");
  eq("prima volta: un avviso", primo.length, 1);
  eq("alla soglia 80", primo[0].thresholdPct, 80);
  eq("stasera", stamp(primo[0].at), "2026-08-10 20:00");

  // Riapertura lo STESSO giorno con l'orario gia' fissato: stesso avviso, stesso
  // istante (idempotente) — non se ne accumula un secondo.
  const seenFuturo = { "c1:2026-08:80": new Date(2026, 7, 10, 20, 0).toISOString() };
  const riapre = kind(planNotifications({ now: new Date(2026, 7, 10, 16, 0), settings, rules: [], budgetUsage: uso, budgetSeen: seenFuturo }), "budget");
  eq("riaprendo: ancora UN avviso", riapre.length, 1);
  eq("allo STESSO istante", stamp(riapre[0].at), "2026-08-10 20:00");

  // Il giorno DOPO, avviso di ieri gia' scattato (orario passato): niente.
  const domani = kind(planNotifications({ now: new Date(2026, 7, 11, 14, 0), settings, rules: [], budgetUsage: uso, budgetSeen: seenFuturo }), "budget");
  eq("il giorno dopo NON si ripete", domani.length, 0);
}

// --- 6c. Due soglie: 80% e 100% sono due avvisi distinti -----------------------
{
  const settings = solo({ budgetThreshold: true });
  const now = new Date(2026, 7, 10, 14, 0);

  // A 105% senza memoria: scatta il 100% (la soglia piu' alta), non l'80.
  const alto = kind(planNotifications({ now, settings, rules: [], budgetUsage: [{ categoryId: "c1", categoryName: "Bar", ratio: 1.05 }], budgetSeen: {} }), "budget");
  eq("oltre il 100: un solo avviso", alto.length, 1);
  eq("ed e' il 100, non l'80", alto[0].thresholdPct, 100);
  eq("mostra la percentuale VERA (105), non la soglia", alto[0].percent, 105);

  // Gia' avvisato l'80% (passato), ora al 105%: scatta il 100% (secondo avviso).
  const seen80 = { "c1:2026-08:80": new Date(2026, 7, 5, 20, 0).toISOString() };
  const poi100 = kind(planNotifications({ now, settings, rules: [], budgetUsage: [{ categoryId: "c1", categoryName: "Bar", ratio: 1.05 }], budgetSeen: seen80 }), "budget");
  eq("dopo l'80, al 100: un secondo avviso", poi100.length, 1);
  eq("ed e' il 100", poi100[0].thresholdPct, 100);

  // Entrambe gia' date (orari passati): silenzio fino al mese dopo.
  const seenEntrambe = {
    "c1:2026-08:80": new Date(2026, 7, 5, 20, 0).toISOString(),
    "c1:2026-08:100": new Date(2026, 7, 8, 20, 0).toISOString(),
  };
  const zitto = kind(planNotifications({ now, settings, rules: [], budgetUsage: [{ categoryId: "c1", categoryName: "Bar", ratio: 1.3 }], budgetSeen: seenEntrambe }), "budget");
  eq("entrambe date: piu' niente questo mese", zitto.length, 0);
}

// --- 6d. Il mese nuovo azzera --------------------------------------------------
// La memoria di agosto non deve zittire settembre: la chiave contiene il mese.
{
  const seenAgosto = { "c1:2026-08:80": new Date(2026, 7, 5, 20, 0).toISOString() };
  const settembre = kind(planNotifications({ now: new Date(2026, 8, 3, 14, 0), settings: solo({ budgetThreshold: true }), rules: [], budgetUsage: [{ categoryId: "c1", categoryName: "Spesa", ratio: 0.9 }], budgetSeen: seenAgosto }), "budget");
  eq("il mese nuovo riparte", settembre.length, 1);
  eq("per stasera di settembre", stamp(settembre[0].at), "2026-09-03 20:00");
}

// --- 7. Gli id sono STABILI -------------------------------------------------
// Riaprire l'app dieci volte al giorno non deve accumulare dieci avvisi dello
// stesso budget: lo stesso id SOSTITUISCE la notifica invece di aggiungerne una.
{
  const args = {
    settings: ON,
    rules: [rule()],
    budgetUsage: [{ categoryId: "c1", categoryName: "Spesa", ratio: 0.9 }],
  };
  const a = planNotifications({ now: new Date(2026, 7, 10, 12, 0), ...args });
  const b = planNotifications({ now: new Date(2026, 7, 10, 13, 30), ...args });
  eq(
    "stessi id a due aperture diverse",
    a.map((n) => n.id),
    b.map((n) => n.id)
  );
  eq("nessun id ripetuto", new Set(a.map((n) => n.id)).size, a.length);
  eq("id interi positivi (Android vuole un int)",
     a.every((n) => Number.isInteger(n.id) && n.id > 0), true);
  eq("sotto il tetto iOS di 64 in attesa", a.length <= 64, true);
  eq("in ordine di arrivo",
     a.every((n, i) => i === 0 || a[i - 1].at.getTime() <= n.at.getTime()), true);
}

// --- Il testo italiano dell'avviso budget: «l'80%», non «il 80%» -------------
{
  const { itArticle } = require("./i18n/article.js");
  for (const [n, want] of [[80, "l'"], [83, "l'"], [8, "l'"], [8.5, "l'"], [1, "l'"],
    [11, "l'"], [100, "il "], [18, "il "], [95, "il "], [118, "il "], [180, "il "], [800, "l'"]]) {
    eq(`articolo davanti a ${n}%`, itArticle(n), want);
  }
}

console.log(failures ? `\n${failures} asserzioni fallite` : "\nTutto a posto");
process.exit(failures ? 1 : 0);
JS

cd "$OUT" && node run.cjs

# --- Guardia sulla consegna, non sul calcolo -----------------------------------
# ⚠️ Senza `allowWhileIdle` Android programma un allarme che **non sveglia il
# telefono**: la notifica non arriva all'ora giusta, esce tutta insieme quando
# si riapre l'app. Successo sul campo il 10 agosto, e la nota che c'era qui
# sopra sosteneva il contrario. Si regredisce togliendo due parole, e nessun
# test sul piano se ne accorgerebbe: il calcolo di QUANDO resta perfetto.
N=$(grep -c "allowWhileIdle: true" "$ROOT"/src/lib/notifications/notify.ts)
if [ "$N" -eq 2 ]; then
  echo "ok   allowWhileIdle su entrambe le programmazioni (vere + prova)"
else
  echo "FAIL allowWhileIdle presente $N volte su 2 in notify.ts"
  exit 1
fi
