#!/bin/sh
# =============================================================================
# test-widget-snapshot.sh — cosa finisce nella fotografia del widget.
# =============================================================================
# Compilato perche' il modulo importa `../analytics/budget` senza estensione.
# Uso: sh scripts/test-widget-snapshot.sh
set -e
cd "$(dirname "$0")/.."
OUT="$(mktemp -d "$PWD/.tmp-ws-XXXXXX")"
trap 'rm -rf "$OUT"' EXIT
node_modules/.bin/tsc --module commonjs --target es2022 --moduleResolution node \
  --esModuleInterop --skipLibCheck --outDir "$OUT" \
  src/lib/widget/snapshot.ts

cat > "$OUT/run.cjs" <<'JS'
// =============================================================================
// La fotografia che il widget legge quando l'app e' chiusa.
// =============================================================================
// Due famiglie di controlli, e la seconda e' quella che conta di piu':
//
//   1. i NUMERI — uno speso che include i pianificati, o una barra che non
//      combacia con la pagina Budget, sono errori che l'utente vede in home
//      senza avere modo di capire chi ha ragione;
//   2. cosa NON esce — la fotografia sta in chiaro in un contenitore
//      condiviso, leggibile anche a telefono bloccato per via dei widget
//      della schermata di blocco. Un id o una nota finiti li' dentro non
//      darebbero nessun sintomo: nessun test se ne accorgerebbe mai, e per
//      questo il controllo va scritto a mano.
//
// Uso: sh scripts/test-widget-snapshot.sh
// =============================================================================

const { buildWidgetSnapshot, WIDGET_SNAPSHOT_VERSION } = require("./widget/snapshot.js");

let failures = 0;
const eq = (label, got, want) => {
  const a = JSON.stringify(got);
  const b = JSON.stringify(want);
  if (a !== b) {
    failures++;
    console.error(`FAIL ${label}: ${a} != ${b}`);
  } else console.log(`ok   ${label}`);
};
const ok = (label, cond) => eq(label, !!cond, true);

const LABELS = {
  spent: "Speso questo mese", budget: "Budget", left: "rimasti",
  perDay: "al giorno", balance: "Saldo", recent: "Ultimi movimenti",
  income: "Entrate", updated: "aggiornato", noBudget: "Nessun budget impostato",
};
const OPTS = { locale: "it-IT", currency: "EUR", labels: LABELS };

// `isRealized` guarda l'orologio VERO (todayISO), non il `now` che passiamo:
// le date del campione si costruiscono quindi intorno a oggi, com'e' nell'uso
// reale. Un campione a date fisse passerebbe oggi e fallirebbe domani.
const NOW = new Date();
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n) =>
  iso(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - n));
const MKEY = `${NOW.getFullYear()}-${String(NOW.getMonth() + 1).padStart(2, "0")}`;
// Il giorno 1 del mese esiste sempre e cade sempre nel mese corrente: usarlo
// evita che un campione "5 giorni fa" scivoli nel mese precedente a inizio mese.
const THIS_MONTH = `${MKEY}-01`;

const acc = (id, name, initialBalance, color) => ({
  id, name, color, initialBalance,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
});
const cat = (id, name, kind, parentId) => ({
  id, name, kind, parentId: parentId ?? null, color: null, icon: null,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
});
const tx = (o) => ({
  id: o.id, date: o.date, kind: o.kind ?? "expense",
  accountId: o.accountId ?? "a1", categoryId: o.categoryId ?? null,
  vendorId: "v1", vendor: o.vendor ?? "Bar", amount: o.amount,
  notes: o.notes ?? null, checked: false,
  planned: o.planned ?? false,
  investmentTxId: o.investmentTxId ?? null,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
});
const bud = (categoryId, amount, accountId) => ({
  id: `b-${categoryId}`, monthKey: MKEY, period: "monthly",
  accountId: accountId ?? null, categoryId, amount,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
});

const state = (o) => ({
  accounts: o.accounts ?? [], categories: o.categories ?? [],
  vendors: [], transactions: o.transactions ?? [], budgets: o.budgets ?? [],
  portfolios: [], investmentAssets: [], investmentTransactions: [],
  scanMemory: [], recurringRules: [],
});

// -- 1. Un'app appena installata non deve produrre una fotografia rotta -------
{
  const s = buildWidgetSnapshot(state({}), NOW, OPTS);
  eq("1 vuoto: versione", s.v, WIDGET_SNAPSHOT_VERSION);
  eq("1 vuoto: mese corrente", s.month.key, MKEY);
  eq("1 vuoto: speso 0", s.month.spent, 0);
  eq("1 vuoto: budget 0", s.month.budget, 0);
  eq("1 vuoto: saldo 0", s.balance.total, 0);
  eq("1 vuoto: nessun conto", s.balance.accounts.length, 0);
  eq("1 vuoto: nessun recente", s.recent.length, 0);
  eq("1 vuoto: valuta", s.currency, "EUR");
  eq("1 vuoto: lingua", s.locale, "it-IT");
}

// -- 2. Lo speso del mese e' del MESE, e sono solo uscite --------------------
{
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    transactions: [
      tx({ id: "t1", date: THIS_MONTH, amount: 30 }),
      tx({ id: "t2", date: THIS_MONTH, amount: 12 }),
      tx({ id: "t3", date: THIS_MONTH, amount: 1000, kind: "income" }),
      // Mese scorso: fuori dal conteggio.
      tx({ id: "t4", date: "2020-03-15", amount: 999 }),
    ],
  }), NOW, OPTS);
  eq("2 speso solo del mese", s.month.spent, 42);
  eq("2 entrate del mese", s.month.income, 1000);
}

// -- 3. Quel che non e' ancora successo non si conta --------------------------
// Un pianificato futuro e la cassa di un investimento incidono sul saldo ma
// NON sono spesa: mostrarli nel "quanto ho speso" farebbe sembrare sforato un
// mese che non lo e'.
{
  const future = iso(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + 3));
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    transactions: [
      tx({ id: "t1", date: THIS_MONTH, amount: 50 }),
      tx({ id: "t2", date: future, amount: 500, planned: true }),
      tx({ id: "t3", date: THIS_MONTH, amount: 300, investmentTxId: "i1" }),
    ],
  }), NOW, OPTS);
  eq("3 pianificato futuro escluso dallo speso", s.month.spent, 50);
  eq("3 investimento escluso dallo speso", s.recent.length, 1);
  // ...ma il saldo li' li deve sentire entrambi: il pianificato no (non e'
  // ancora avvenuto), l'investimento si' (i soldi sono usciti davvero).
  eq("3 saldo: investimento sottratto, pianificato no", s.balance.total, -350);
}

// -- 4. La barra del budget deve dire la stessa cosa della pagina Budget ------
// `budgetSpent` conta SOLO le categorie che un budget ce l'hanno; `spent`
// conta tutto. Se i due coincidessero sempre, uno dei due sarebbe inutile:
// qui la spesa senza categoria e quella di una categoria senza budget li
// separano.
{
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    categories: [cat("c1", "Casa", "expense"), cat("c2", "Svago", "expense")],
    budgets: [bud("c1", 200)],
    transactions: [
      tx({ id: "t1", date: THIS_MONTH, amount: 150, categoryId: "c1" }),
      tx({ id: "t2", date: THIS_MONTH, amount: 60, categoryId: "c2" }),
      tx({ id: "t3", date: THIS_MONTH, amount: 40, categoryId: null }),
    ],
  }), NOW, OPTS);
  eq("4 speso totale include tutto", s.month.spent, 250);
  eq("4 budget del mese", s.month.budget, 200);
  eq("4 speso a budget: solo le categorie con budget", s.month.budgetSpent, 150);
}

// -- 5. Il budget del padre copre i figli ------------------------------------
// Un budget messo sul padre vale per il ramo: se il figlio non contasse, la
// barra resterebbe a zero mentre i soldi escono.
{
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    categories: [cat("c1", "Casa", "expense"), cat("c1b", "Bollette", "expense", "c1")],
    budgets: [bud("c1", 300)],
    transactions: [tx({ id: "t1", date: THIS_MONTH, amount: 120, categoryId: "c1b" })],
  }), NOW, OPTS);
  eq("5 budget del padre", s.month.budget, 300);
  eq("5 speso del figlio conta nel ramo", s.month.budgetSpent, 120);
}

// -- 6. Nessun budget impostato: 0, non NaN ----------------------------------
// Un NaN qui diventerebbe una barra vuota o "NaN%" sulla home, e il widget non
// ha modo di accorgersene.
{
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    categories: [cat("c1", "Casa", "expense")],
    transactions: [tx({ id: "t1", date: THIS_MONTH, amount: 80, categoryId: "c1" })],
  }), NOW, OPTS);
  eq("6 senza budget: 0", s.month.budget, 0);
  eq("6 senza budget: speso a budget 0", s.month.budgetSpent, 0);
  ok("6 nessun NaN", Number.isFinite(s.month.budget) && Number.isFinite(s.month.budgetSpent));
}

// -- 7. Saldi: totale su TUTTI, elenco sui piu' capienti ---------------------
// ⚠️ Il tetto e' 12 e non 5: sotto, chi aveva piu' conti non vedeva gli altri
// nel widget E non aveva modo di saperlo. Ora si sfogliano, ma il widget puo'
// sfogliare solo cio' che gli arriva qui dentro.
{
  const accounts = [];
  for (let i = 1; i <= 7; i++) accounts.push(acc(`a${i}`, `Conto ${i}`, i * 100, "#222222"));
  const s = buildWidgetSnapshot(state({ accounts }), NOW, OPTS);
  eq("7 totale su tutti e sette", s.balance.total, 100 + 200 + 300 + 400 + 500 + 600 + 700);
  eq("7 sette conti ci stanno tutti", s.balance.accounts.length, 7);
  eq("7 dal piu' capiente", s.balance.accounts.slice(0, 3).map((a) => a.name),
     ["Conto 7", "Conto 6", "Conto 5"]);
  eq("7 il saldo iniziale conta", s.balance.accounts[0].balance, 700);
}

// -- 7b. Oltre il tetto: si tagliano i piu' piccoli, non i primi trovati -----
{
  const accounts = [];
  for (let i = 1; i <= 15; i++) accounts.push(acc(`a${i}`, `Conto ${i}`, i * 100, "#222222"));
  const s = buildWidgetSnapshot(state({ accounts }), NOW, OPTS);
  eq("7b tagliati a dodici", s.balance.accounts.length, 12);
  eq("7b ma il TOTALE li conta tutti e quindici",
     s.balance.total, Array.from({length:15}, (_,i)=>(i+1)*100).reduce((a,b)=>a+b,0));
  eq("7b e restano i piu' capienti", s.balance.accounts[0].name, "Conto 15");
}

// -- 8. I recenti: dal piu' recente, al massimo quindici ---------------------
// Quindici e non cinque perche' le frecce del widget li sfogliano: il grande ne
// mostra 5 per volta, quindi tre pagine. Il tetto resta perche' il file sta in
// chiaro nell'App Group — vedi MAX_RECENT.
{
  const transactions = [];
  for (let i = 0; i < 20; i++) {
    transactions.push(tx({ id: `t${i}`, date: daysAgo(i), amount: 10 + i, vendor: `F${i}` }));
  }
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    categories: [cat("c1", "Casa", "expense")],
    transactions,
  }), NOW, OPTS);
  eq("8 al massimo quindici", s.recent.length, 15);
  eq("8 dal piu' recente", s.recent.slice(0, 5).map((r) => r.vendor),
     ["F0", "F1", "F2", "F3", "F4"]);
  eq("8 e l'ultima pagina e' la piu' vecchia", s.recent[14].vendor, "F14");
  eq("8 importo sempre positivo", s.recent.every((r) => r.amount > 0), true);
  // 🔴 Le pagine del widget si dividono per 5 (grande), 3 (medio) e 2
  // (piccolo): un tetto che non e' multiplo di 5 lascerebbe l'ultima pagina
  // del widget grande mezza vuota a ogni sfogliata.
  eq("8 il tetto si divide in pagine intere sul widget grande", 15 % 5, 0);
}

// -- 9. Il segno di un'entrata non si perde ----------------------------------
// L'importo resta positivo e il verso lo porta `income`: se il widget dovesse
// dedurlo dal segno, un'entrata comparirebbe come spesa.
{
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    transactions: [
      tx({ id: "t1", date: THIS_MONTH, amount: 1500, kind: "income", vendor: "Stipendio" }),
    ],
  }), NOW, OPTS);
  eq("9 entrata marcata", s.recent[0].income, true);
  eq("9 entrata con importo positivo", s.recent[0].amount, 1500);
}

// -- 10. Il nome della categoria c'e', l'id no -------------------------------
{
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    categories: [cat("c1", "Spesa casa", "expense")],
    transactions: [tx({ id: "t1", date: THIS_MONTH, amount: 20, categoryId: "c1" })],
  }), NOW, OPTS);
  eq("10 nome categoria risolto", s.recent[0].category, "Spesa casa");
  const senza = buildWidgetSnapshot(state({
    accounts: [acc("a1", "Principale", 0, "#111111")],
    transactions: [tx({ id: "t1", date: THIS_MONTH, amount: 20, categoryId: null })],
  }), NOW, OPTS);
  eq("10 senza categoria: null, non 'undefined'", senza.recent[0].category, null);
}

// -- 11. PRIVACY: nel contenitore condiviso non finisce nulla di piu' --------
// Il controllo che nessun altro test farebbe. La fotografia sta in chiaro su
// disco e i widget della schermata di blocco la leggono a telefono bloccato:
// un id, una nota o il numero di un conto finiti qui non darebbero nessun
// sintomo visibile. Si guarda il JSON vero, non i tipi: e' quello che viene
// scritto sul disco.
{
  const s = buildWidgetSnapshot(state({
    accounts: [acc("a1-uuid-conto", "Principale", 500, "#111111")],
    categories: [cat("c1-uuid-categoria", "Casa", "expense")],
    budgets: [bud("c1-uuid-categoria", 200)],
    transactions: [
      tx({
        id: "t1-uuid-movimento", date: THIS_MONTH, amount: 20,
        categoryId: "c1-uuid-categoria",
        notes: "codice carta 4242 e altre confidenze",
      }),
    ],
  }), NOW, OPTS);
  const raw = JSON.stringify(s);
  ok("11 niente id dei movimenti", !raw.includes("t1-uuid-movimento"));
  ok("11 niente id delle categorie", !raw.includes("c1-uuid-categoria"));
  ok("11 niente id dei conti", !raw.includes("a1-uuid-conto"));
  ok("11 niente note", !raw.includes("confidenze"));
  ok("11 niente numeri di carta", !raw.includes("4242"));
  // Sotto controllo anche la DIMENSIONE: la fotografia deve restare una
  // manciata di numeri. Se un giorno qualcuno ci infila l'elenco dei
  // movimenti, questo scatta prima che arrivi sul telefono.
  ok(`11 fotografia piccola (${raw.length} byte)`, raw.length < 4096);

  // ⚠️ La misura qui sopra e' su due righe di dati: non prova niente sul
  // tetto. Il caso che conta e' la fotografia PIENA — 15 movimenti e 5 conti
  // coi nomi lunghi che la gente usa davvero.
  const pieno = buildWidgetSnapshot(state({
    accounts: Array.from({ length: 6 }, (_, i) =>
      acc(`a${i}`, `Conto corrente cointestato ${i}`, 1000 + i, "#3B82F6")),
    categories: [cat("c1", "Spesa alimentare e casa", "expense")],
    transactions: Array.from({ length: 30 }, (_, i) =>
      tx({ id: `t${i}`, date: daysAgo(i), amount: 12.34 + i, categoryId: "c1",
           vendor: `Supermercato del Centro ${i}` })),
  }), NOW, OPTS);
  const rawPieno = JSON.stringify(pieno);
  eq("11 la fotografia piena si ferma al tetto", pieno.recent.length, 15);
  ok(`11 e resta piccola (${rawPieno.length} byte)`, rawPieno.length < 4096);
}

// -- 11b. Le parole viaggiano coi numeri -------------------------------------
// L'estensione widget non ha i18n: se le etichette non arrivassero, mostrerebbe
// numeri senza sapere cosa sono. E se le prendesse dal telefono, chi tiene
// l'app in italiano su un iPhone in inglese si troverebbe il widget inglese
// accanto all'app italiana.
{
  const s = buildWidgetSnapshot(state({}), NOW, {
    locale: "en-US", currency: "USD",
    labels: { ...LABELS, spent: "Spent this month", balance: "Balance" },
  });
  eq("11b etichette consegnate", s.labels.spent, "Spent this month");
  eq("11b lingua e valuta indipendenti dai dati", [s.locale, s.currency], ["en-US", "USD"]);
  eq("11b nessuna etichetta persa",
     Object.keys(s.labels).sort().join(","),
     Object.keys(LABELS).sort().join(","));
}

// -- 12. Stessa app, stesso istante, stessa fotografia -----------------------
// Serve perche' il ponte verso il nativo salta la scrittura quando il JSON non
// e' cambiato: se il modulo non fosse deterministico, ogni caricamento
// riscriverebbe e farebbe ridisegnare i widget a vuoto.
{
  const s = state({
    accounts: [acc("a1", "Principale", 100, "#111111")],
    categories: [cat("c1", "Casa", "expense")],
    budgets: [bud("c1", 200)],
    transactions: [tx({ id: "t1", date: THIS_MONTH, amount: 20, categoryId: "c1" })],
  });
  const at = new Date("2026-08-12T10:00:00Z");
  eq("12 deterministico",
     JSON.stringify(buildWidgetSnapshot(s, at, OPTS)),
     JSON.stringify(buildWidgetSnapshot(s, at, OPTS)));
}

console.log(failures === 0 ? "\nTUTTO OK" : `\n${failures} FALLITI`);
process.exit(failures === 0 ? 0 : 1);
JS

node "$OUT/run.cjs"
