// =============================================================================
// seed-demo-account.mjs — crea e popola l'ACCOUNT DEMO per la review Apple.
// =============================================================================
// Apple rifiuta le app con login se il revisore non riesce a entrare, e un
// account vuoto fa sembrare l'app rotta. Questo script crea un utente vero e ci
// mette dentro dati plausibili: conti, categorie, ~40 movimenti su 4 mesi,
// budget e un ricorrente attivo (il portafoglio solo con gli investimenti accesi).
//
// Serve anche per gli SCREENSHOT: si fotografa questo account invece dei dati
// personali veri.
//
// Uso:  node scripts/seed-demo-account.mjs                 (crea/ripopola)
//       node scripts/seed-demo-account.mjs --delete        (rimuove tutto)
//
// Richiede SUPABASE_SERVICE_ROLE_KEY in .env.local. Rilanciarlo è sicuro:
// cancella e ricrea i dati dello stesso utente demo, non tocca nessun altro.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const DEMO_EMAIL = "demo.appstore@budgetbase.app";
const DEMO_PASSWORD = "BudgetBase-Demo-2026";

// I dati demo esistono in due lingue: per gli SCREENSHOT dell'App Store la
// scheda inglese non puo' mostrare categorie e fornitori in italiano.
//   node scripts/seed-demo-account.mjs        → italiano
//   node scripts/seed-demo-account.mjs --en   → inglese
const EN = process.argv.includes("--en");
const L = EN
  ? {
      accCorrente: "Checking account", accContante: "Cash",
      stipendio: "Salary", spesa: "Groceries", casa: "Home",
      trasporti: "Transport", tempoLibero: "Leisure", salute: "Health",
      abbonamenti: "Subscriptions", bollette: "Utilities", ristoranti: "Restaurants",
      sconosciuto: "Unknown", datore: "Employer", osteria: "The Old Tavern",
      farmacia: "City Pharmacy", distributore: "Shell", supermercato: "Whole Foods",
      energia: "British Gas", treni: "Rail Pass",
      noteStipendio: "Monthly", noteBollette: "Electricity and gas",
      noteTreno: "Rail season ticket", noteCena: "Dinner out",
      portafoglio: "Long term", notePortafoglio: "Monthly plan",
    }
  : {
      accCorrente: "Conto corrente", accContante: "Contante",
      stipendio: "Stipendio", spesa: "Spesa", casa: "Casa",
      trasporti: "Trasporti", tempoLibero: "Tempo libero", salute: "Salute",
      abbonamenti: "Abbonamenti", bollette: "Bollette", ristoranti: "Ristoranti",
      sconosciuto: "Sconosciuto", datore: "Datore di lavoro", osteria: "Osteria del Borgo",
      farmacia: "Farmacia Centrale", distributore: "Distributore Q8", supermercato: "Esselunga",
      energia: "Enel", treni: "Trenord",
      noteStipendio: "Mensile", noteBollette: "Luce e gas",
      noteTreno: "Abbonamento treno", noteCena: "Cena fuori",
      portafoglio: "Lungo termine", notePortafoglio: "PAC mensile",
    };

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);

const admin = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
const dayIn = (monthsAgo, day) => {
  const t = new Date();
  return iso(new Date(t.getFullYear(), t.getMonth() - monthsAgo, day));
};

async function findDemo() {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  return data.users.find((u) => u.email === DEMO_EMAIL) ?? null;
}

if (process.argv.includes("--delete")) {
  const u = await findDemo();
  if (!u) {
    console.log("Nessun account demo da rimuovere.");
    process.exit(0);
  }
  const { error } = await admin.auth.admin.deleteUser(u.id);
  if (error) throw error;
  console.log(`Account demo eliminato (${DEMO_EMAIL}).`);
  process.exit(0);
}

// --- utente -----------------------------------------------------------------
let user = await findDemo();
if (user) {
  // Ripopolamento: via i dati vecchi, l'utente resta (così la password che hai
  // gia' scritto in App Store Connect continua a valere).
  for (const t of [
    "investment_transactions",
    "investment_assets",
    "investment_portfolios",
    "recurring_rules",
    "transactions",
    "budgets",
    "categories",
    "vendors",
    "accounts",
  ]) {
    await admin.from(t).delete().eq("user_id", user.id);
  }
  await admin.auth.admin.updateUserById(user.id, { password: DEMO_PASSWORD });
  console.log("Account demo esistente: dati azzerati e password reimpostata.");
} else {
  const { data, error } = await admin.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    email_confirm: true, // il revisore non deve confermare nessuna email
  });
  if (error) throw error;
  user = data.user;
  console.log("Account demo creato.");
}
const uid = user.id;

const ins = async (table, rows) => {
  if (!rows.length) return;
  const { error } = await admin.from(table).insert(rows);
  if (error) throw new Error(`${table}: ${error.message}`);
};

// --- conti ------------------------------------------------------------------
const accCorrente = randomUUID();
const accContante = randomUUID();
await ins("accounts", [
  { id: accCorrente, user_id: uid, name: L.accCorrente, color: "#3b82f6", initial_balance: 2400 },
  { id: accContante, user_id: uid, name: L.accContante, color: "#10b981", initial_balance: 150 },
]);

// --- categorie (con due sottocategorie, per mostrare i livelli) --------------
const C = {};
const cat = (name, kind, color, parent) => {
  const id = randomUUID();
  C[name] = id;
  return { id, user_id: uid, name, kind, color, parent_id: parent ?? null };
};
const catRows = [
  cat(L.stipendio, "income", "#22c55e"),
  cat(L.spesa, "expense", "#8b5cf6"),
  cat(L.casa, "expense", "#f59e0b"),
  cat(L.trasporti, "expense", "#06b6d4"),
  cat(L.tempoLibero, "expense", "#ec4899"),
  cat(L.salute, "expense", "#ef4444"),
  cat(L.abbonamenti, "expense", "#6366f1"),
];
catRows.push(cat(L.bollette, "expense", "#f59e0b", C[L.casa]));
catRows.push(cat(L.ristoranti, "expense", "#ec4899", C[L.tempoLibero]));
await ins("categories", catRows);

// --- fornitori --------------------------------------------------------------
const V = {};
const ven = (name, color, isSystem = false) => {
  const id = randomUUID();
  V[name] = id;
  return { id, user_id: uid, name, color, is_system: isSystem };
};
await ins("vendors", [
  ven(L.sconosciuto, "#94a3b8", true),
  ven(L.supermercato, "#dc2626"),
  ven(L.energia, "#0ea5e9"),
  ven(L.treni, "#16a34a"),
  ven("Netflix", "#e11d48"),
  ven(L.farmacia, "#f43f5e"),
  ven(L.datore, "#22c55e"),
  ven(L.osteria, "#a855f7"),
  ven(L.distributore, "#f97316"),
]);

// --- movimenti: 4 mesi, ritmo credibile -------------------------------------
const tx = (monthsAgo, day, kind, catName, venName, amount, account, notes = "") => ({
  id: randomUUID(),
  user_id: uid,
  date: dayIn(monthsAgo, day),
  kind,
  account_id: account,
  category_id: C[catName],
  vendor_id: V[venName],
  vendor: venName,
  amount,
  notes,
  checked: kind === "income",
  planned: false,
  series_id: null,
});

const movimenti = [];
for (let m = 3; m >= 0; m--) {
  movimenti.push(
    tx(m, 27, "income", L.stipendio, L.datore, 1850, accCorrente, L.noteStipendio),
    tx(m, 3, "expense", L.bollette, L.energia, 68.4 + m * 3, accCorrente, L.noteBollette),
    tx(m, 5, "expense", L.spesa, L.supermercato, 82.35 - m * 2, accCorrente),
    tx(m, 12, "expense", L.spesa, L.supermercato, 64.9 + m, accCorrente),
    tx(m, 19, "expense", L.spesa, L.supermercato, 71.2, accCorrente),
    tx(m, 8, "expense", L.trasporti, L.treni, 39, accCorrente, L.noteTreno),
    tx(m, 15, "expense", L.trasporti, L.distributore, 55.0 + m * 2, accCorrente),
    tx(m, 21, "expense", L.ristoranti, L.osteria, 46.5, accContante, L.noteCena),
  );
  if (m % 2 === 0)
    movimenti.push(tx(m, 17, "expense", L.salute, L.farmacia, 24.8, accContante));
}
await ins("transactions", movimenti);

// --- un ricorrente ATTIVO ---------------------------------------------------
// Le sue occorrenze passate si creano da sole al primo avvio: e' esattamente il
// comportamento che il revisore vedra' funzionare.
await ins("recurring_rules", [
  {
    id: randomUUID(),
    user_id: uid,
    kind: "expense",
    account_id: accCorrente,
    category_id: C[L.abbonamenti],
    vendor_id: V["Netflix"],
    vendor: "Netflix",
    amount: 12.99,
    notes: "",
    frequency: "monthly",
    start_date: dayIn(3, 14),
    end_date: null,
    active: true,
  },
]);

// --- budget del mese corrente ----------------------------------------------
const mese = dayIn(0, 1).slice(0, 7);
await ins("budgets", [
  { id: randomUUID(), user_id: uid, month_key: mese, category_id: C[L.spesa], amount: 250, account_id: null, period: "monthly" },
  { id: randomUUID(), user_id: uid, month_key: mese, category_id: C[L.trasporti], amount: 120, account_id: null, period: "monthly" },
  { id: randomUUID(), user_id: uid, month_key: mese, category_id: C[L.tempoLibero], amount: 100, account_id: null, period: "monthly" },
]);

// --- investimenti -----------------------------------------------------------
// Spenti come nell'app (src/lib/features.ts): si riaccendono insieme.
const INVESTMENTS_ENABLED = false;
const pf = randomUUID();
const asset = randomUUID();
if (INVESTMENTS_ENABLED) await ins("investment_portfolios", [
  { id: pf, user_id: uid, name: L.portafoglio, note: L.notePortafoglio, color: "#6366f1" },
]);
if (INVESTMENTS_ENABLED) await ins("investment_assets", [
  {
    id: asset, user_id: uid, symbol: "IWDA", name: "iShares Core MSCI World",
    asset_type: "etf", currency: "EUR", exchange: "AMS",
    isin: "IE00B4L5Y983", last_price: 125.75, last_price_at: new Date().toISOString(),
  },
]);
const trades = [];
const cashRows = [];
for (const [m, qty, price] of INVESTMENTS_ENABLED ? [[3, 8, 118.2], [2, 8, 121.4], [1, 8, 123.9]] : []) {
  const tradeId = randomUUID();
  trades.push({
    id: tradeId, user_id: uid, portfolio_id: pf, asset_id: asset, side: "buy",
    date: dayIn(m, 2), quantity: qty, price, fees: 1.95, fx_rate: 1,
    account_id: accCorrente, category_id: null, vendor_id: null, notes: null,
  });
  cashRows.push({
    id: randomUUID(), user_id: uid, date: dayIn(m, 2), kind: "expense",
    account_id: accCorrente, category_id: null, vendor_id: null, vendor: "",
    amount: Number((qty * price + 1.95).toFixed(2)), notes: "", checked: false,
    planned: false, series_id: null, investment_tx_id: tradeId,
  });
}
await ins("investment_transactions", trades);
await ins("transactions", cashRows);

console.log(`
=================================================================
ACCOUNT DEMO PRONTO (${EN ? "inglese" : "italiano"}) — da incollare in App Store Connect
=================================================================
  Email:    ${DEMO_EMAIL}
  Password: ${DEMO_PASSWORD}

Contenuto: 2 conti, 9 categorie (2 sottocategorie), 9 fornitori,
${movimenti.length + cashRows.length} movimenti su 4 mesi, 1 ricorrente attivo (Netflix mensile),
3 budget del mese corrente${INVESTMENTS_ENABLED ? ", 1 portafoglio con 3 acquisti" : ""}.

Email gia' confermata: il revisore entra al primo tentativo.
Per rimuoverlo:  node scripts/seed-demo-account.mjs --delete
=================================================================`);
