// Screenshot per l'App Store, senza simulatore: il bundle di out/ servito come
// lo vede l'app iOS (piattaforma "ios" finta, modalità «solo su questo
// dispositivo», safe area al posto di env()), coi dati demo qui sotto, e
// fotografato da Chrome headless alla risoluzione esatta di App Store Connect:
// iPhone 6,9" 1320×2868 e iPad 13" 2064×2752, in italiano e in inglese.
//
//   npm run build:native
//   node scripts/store-screenshots.mjs [iphone69|ipad13] [5-conti]
//
// I PNG finiscono nella cartella del progetto (BudgetBase-Screenshot-*.png, in
// .gitignore). Serve Google Chrome in /Applications.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ROOT = path.join(REPO, "out");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const [onlyDevice, onlyPage] = process.argv.slice(2);
const outDir = REPO; // materiale del progetto: nella cartella, fuori da git

const DEVICES = [
  { name: "iphone69", w: 440, h: 956, dsf: 3, safe: { top: 62, right: 0, bottom: 34, left: 0 } },
  { name: "ipad13", w: 1032, h: 1376, dsf: 2, safe: { top: 24, right: 0, bottom: 20, left: 0 } },
];
const PAGES = [
  ["1-dashboard", "/"],
  ["2-movimenti", "/transactions/"],
  ["3-budget", "/budget/"],
  ["4-report", "/reports/"],
  ["5-conti", "/accounts/"],
];
const NAV = ["/", "/transactions", "/scan", "/reports", "/budget", "/investments", "/accounts",
  "/categories", "/vendors", "/sharing", "/import", "/settings"];
const TIPS = ["dashboard", "transactions", "scan", "reports", "budget", "investments", "accounts",
  "categories", "vendors", "sharing", "import", "settings"];

function initFor(lang) {
  return {
    "familyvault.v3": JSON.stringify(demoState(lang === "en")),
    "familyvault.storage.mode": "local",
    "familyvault.navside": "left",
    "fv-locale": lang,
    "fv-currency": lang === "en" ? "USD" : "EUR",
    "CapacitorStorage.fv.welcome.seen": "1",
    "CapacitorStorage.fv.tutorial.completed.local": "1",
    "CapacitorStorage.fv.invtour.done.local": "1",
    "CapacitorStorage.fv.pagetips.local": JSON.stringify(TIPS),
    "CapacitorStorage.fv.navseen.local": JSON.stringify(NAV),
  };
}

// Dati demo: 12 mesi (lo storico del saldo e la previsione ne vogliono almeno
// 6 completi), due conti, budget, un ricorrente e un portafoglio. In inglese
// in dollari, con importi da stipendio americano. Nessun dato vero.
function demoState(EN) {
  const L = EN
    ? {
        corrente: "Checking", contante: "Cash", stipendio: "Salary", spesa: "Groceries",
        casa: "Home", affitto: "Rent", bollette: "Utilities", trasporti: "Transport",
        tempoLibero: "Leisure", ristoranti: "Restaurants", salute: "Health",
        abbonamenti: "Subscriptions", sconosciuto: "Sconosciuto", datore: "Acme Corp",
        supermercato: "Whole Foods", energia: "Con Edison", treno: "Amtrak",
        carburante: "Shell", osteria: "The Old Tavern", farmacia: "CVS Pharmacy",
        proprietario: "Park Street Rentals", cinema: "AMC Theatres",
        nStipendio: "Monthly", nBollette: "Electricity and gas", nTreno: "Monthly pass",
        nCena: "Dinner out", portafoglio: "Long term", nPortafoglio: "Monthly plan",
      }
    : {
        corrente: "Conto corrente", contante: "Contante", stipendio: "Stipendio", spesa: "Spesa",
        casa: "Casa", affitto: "Affitto", bollette: "Bollette", trasporti: "Trasporti",
        tempoLibero: "Tempo libero", ristoranti: "Ristoranti", salute: "Salute",
        abbonamenti: "Abbonamenti", sconosciuto: "Sconosciuto", datore: "Datore di lavoro",
        supermercato: "Esselunga", energia: "Enel", treno: "Trenord", carburante: "Q8",
        osteria: "Osteria del Borgo", farmacia: "Farmacia Centrale",
        proprietario: "Immobiliare Rossi", cinema: "UCI Cinemas",
        nStipendio: "Mensile", nBollette: "Luce e gas", nTreno: "Abbonamento mensile",
        nCena: "Cena fuori", portafoglio: "Lungo termine", nPortafoglio: "PAC mensile",
      };

  // Scheda inglese in dollari: importi da stipendio americano.
  const F = EN ? 1.7 : 1;
  const now = new Date().toISOString();
  const today = new Date();
  const iso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const day = (monthsAgo, d) => new Date(today.getFullYear(), today.getMonth() - monthsAgo, d);
  const past = (d) => d <= today;
  const stamp = { createdAt: now, updatedAt: now };

  const accounts = [
    { id: randomUUID(), name: L.corrente, color: "#3b82f6", initialBalance: 2400, ...stamp },
    { id: randomUUID(), name: L.contante, color: "#10b981", initialBalance: 150, ...stamp },
  ];
  const [acc, cash] = accounts.map((a) => a.id);

  const categories = [];
  const C = {};
  const cat = (key, kind, color, icon, parent) => {
    const id = randomUUID();
    C[key] = id;
    categories.push({ id, name: L[key], kind, color, icon, parentId: parent ? C[parent] : null, ...stamp });
  };
  cat("stipendio", "income", "#22c55e", "briefcase");
  cat("spesa", "expense", "#8b5cf6", "shopping-cart");
  cat("casa", "expense", "#f59e0b", "home");
  cat("affitto", "expense", "#f97316", "building", "casa");
  cat("bollette", "expense", "#eab308", "zap", "casa");
  cat("trasporti", "expense", "#06b6d4", "car");
  cat("tempoLibero", "expense", "#ec4899", "film");
  cat("ristoranti", "expense", "#db2777", "utensils", "tempoLibero");
  cat("salute", "expense", "#ef4444", "heart-pulse");
  cat("abbonamenti", "expense", "#6366f1", "tv");

  const vendors = [];
  const V = {};
  const ven = (key, color, isSystem = false) => {
    const id = randomUUID();
    V[key] = id;
    vendors.push({ id, name: key === "netflix" ? "Netflix" : L[key], color, isSystem, ...stamp });
  };
  ven("sconosciuto", "#94a3b8", true);
  for (const [k, c] of [
    ["supermercato", "#dc2626"], ["energia", "#0ea5e9"], ["treno", "#16a34a"], ["netflix", "#e11d48"],
    ["farmacia", "#f43f5e"], ["datore", "#22c55e"], ["osteria", "#a855f7"], ["carburante", "#f97316"],
    ["proprietario", "#78716c"], ["cinema", "#0891b2"],
  ]) ven(k, c);
  const vName = (k) => vendors.find((v) => v.id === V[k]).name;

  const transactions = [];
  const tx = (m, d, kind, catKey, venKey, amount, account, notes = "") => {
    const date = day(m, d);
    if (!past(date)) return;
    transactions.push({
      id: randomUUID(), date: iso(date), kind, accountId: account, categoryId: C[catKey],
      vendorId: V[venKey], vendor: vName(venKey), amount: Math.round(amount * F * 100) / 100,
      notes, checked: m > 0 || kind === "income", planned: false, seriesId: null, ...stamp,
    });
  };
  // Stagionalità delle bollette: più alte d'inverno.
  const inverno = (m) => [11, 0, 1, 2].includes(day(m, 1).getMonth());
  for (let m = 12; m >= 0; m--) {
    tx(m, 10, "income", "stipendio", "datore", 1850, acc, L.nStipendio);
    tx(m, 1, "expense", "affitto", "proprietario", 650, acc);
    tx(m, 3, "expense", "bollette", "energia", inverno(m) ? 118.6 - (m % 3) * 7 : 64.4 + (m % 4) * 4, acc, L.nBollette);
    tx(m, 5, "expense", "spesa", "supermercato", 82.35 - (m % 5) * 3, acc);
    tx(m, 12, "expense", "spesa", "supermercato", 64.9 + (m % 3) * 5, acc);
    tx(m, 19, "expense", "spesa", "supermercato", 71.2 + (m % 2) * 9, acc);
    tx(m, 26, "expense", "spesa", "supermercato", 58.4 + (m % 4) * 6, acc);
    tx(m, 8, "expense", "trasporti", "treno", 39, acc, L.nTreno);
    tx(m, 15, "expense", "trasporti", "carburante", 55 + (m % 4) * 3, acc);
    tx(m, 21, "expense", "ristoranti", "osteria", 46.5 + (m % 3) * 8, cash, L.nCena);
    if (m % 2 === 0) tx(m, 17, "expense", "salute", "farmacia", 24.8, cash);
    if (m % 3 === 1) tx(m, 10, "expense", "tempoLibero", "cinema", 24, cash);
  }

  // Netflix: una regola, le occorrenze le crea l'app al primo caricamento.
  const recurringRules = [{
    id: randomUUID(), kind: "expense", accountId: acc, categoryId: C.abbonamenti,
    vendorId: V.netflix, vendor: "Netflix", amount: EN ? 17.99 : 12.99, notes: "", frequency: "monthly",
    startDate: iso(day(12, 14)), endDate: null, active: true, ...stamp,
  }];

  const mese = iso(day(0, 1)).slice(0, 7);
  const budgets = [
    ["spesa", 350], ["casa", 800], ["trasporti", 120], ["tempoLibero", 150],
    ["salute", 50], ["abbonamenti", 20],
  ].map(([k, amount]) => ({
    id: randomUUID(), monthKey: mese, period: "monthly", accountId: null, categoryId: C[k], amount: amount * F, updatedAt: now,
  }));

  const pf = randomUUID();
  const asset = randomUUID();
  const portfolios = [{ id: pf, name: L.portafoglio, note: L.nPortafoglio, color: "#6366f1", ...stamp }];
  const investmentAssets = [EN
    ? { id: asset, symbol: "VOO", name: "Vanguard S&P 500 ETF", assetType: "ETF", currency: "USD",
        exchange: "NYSE Arca", isin: "US9229083632", lastPrice: 578.4, lastPriceAt: now, ...stamp }
    : { id: asset, symbol: "IWDA", name: "iShares Core MSCI World", assetType: "ETF", currency: "EUR",
        exchange: "AMS", isin: "IE00B4L5Y983", lastPrice: 125.75, lastPriceAt: now, ...stamp }];
  const investmentTransactions = [];
  const buys = EN
    ? [[5, 1, 521.3], [4, 1, 532.8], [3, 1, 544.1], [2, 1, 556.9], [1, 1, 569.2]]
    : [[5, 8, 112.4], [4, 8, 115.1], [3, 8, 118.2], [2, 8, 121.4], [1, 8, 123.9]];
  for (const [m, qty, price] of buys) {
    const id = randomUUID();
    const date = iso(day(m, 2));
    investmentTransactions.push({
      id, portfolioId: pf, assetId: asset, side: "buy", date, quantity: qty, price, fees: 1.95,
      fxRate: 1, accountId: acc, categoryId: null, vendorId: null, notes: null, ...stamp,
    });
    transactions.push({
      id: randomUUID(), date, kind: "expense", accountId: acc, categoryId: null, vendorId: null,
      vendor: "", amount: Math.round((qty * price + 1.95) * 100) / 100, notes: "", checked: true,
      planned: false, seriesId: null, investmentTxId: id, ...stamp,
    });
  }

  transactions.sort((a, b) => (a.date < b.date ? 1 : -1));
  return {
    accounts, categories, vendors, transactions, budgets, portfolios,
    investmentAssets, investmentTransactions, scanMemory: [], recurringRules,
  };
}

const types = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css",
  ".txt": "text/plain", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const envRe = /env\(\s*safe-area-inset-(top|right|bottom|left)\s*(,[^)]*)?\)/g;
let cfg = null; // { id, safe, init }
const WAIT_MS = 4000; // dati, grafici e animazioni

const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(ROOT, p);
  if (!path.extname(p)) {
    const own = path.join(ROOT, p, "index.html");
    file = own.startsWith(ROOT) && fs.existsSync(own) ? own : path.join(ROOT, "index.html");
  }
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); return res.end(); }
    const ext = path.extname(file);
    let body = d;
    if (ext === ".html" || ext === ".css" || ext === ".js") {
      let s = d.toString("utf8").replace(envRe, (m, side, _f, off, all) => {
        if (ext !== ".css") {
          for (let i = off - 1; i >= 0; i--) {
            const c = all[i];
            if (c === "[") return m;
            if (c === " " || c === '"' || c === "'" || c === "`" || c === ":") break;
          }
        }
        return cfg.safe[side] + "px";
      });
      if (ext === ".html") {
        const stub = "<script>window.CapacitorCustomPlatform={name:'ios',plugins:{}};" +
          "window.webkit={messageHandlers:{bridge:{postMessage:function(){}}}};" +
          "try{if(localStorage.getItem('__harness')!==" + JSON.stringify(cfg.id) + "){localStorage.clear();var o=" +
          JSON.stringify(cfg.init) + ";for(var k in o)localStorage.setItem(k,o[k]);" +
          "localStorage.setItem('__harness'," + JSON.stringify(cfg.id) + ")}}catch(e){}</script>";
        s = s.replace("<head>", "<head>" + stub);
      }
      body = Buffer.from(s);
    }
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(body);
  });
});
await new Promise((r) => server.listen(3230, r));

// Chrome headless non stringe la finestra sotto ~500 px: la pagina usciva
// tagliata a destra. Col protocollo DevTools si emula il dispositivo esatto.
const prof = fs.mkdtempSync(path.join(os.tmpdir(), "bb-shots-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${prof}`,
  "--use-mock-keychain", "--password-store=basic", "--no-first-run", "--no-default-browser-check",
  "--hide-scrollbars", "--disable-background-networking", "--disable-component-update",
  // Le quotazioni arrivano dal server di produzione, che accetta solo l'origine
  // dell'app: senza, la pagina Investimenti resta su «Aggiornamento prezzi…».
  "--disable-web-security", "about:blank"],
  { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 100 && !target; i++) {
  await sleep(200);
  try {
    const list = await (await fetch("http://127.0.0.1:9333/json/list")).json();
    target = list.find((t) => t.type === "page");
  } catch { /* non ancora in ascolto */ }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let seq = 0;
const pending = new Map();
const waiters = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(JSON.stringify(msg.error)));
    else res(msg.result);
  } else if (msg.method) {
    for (const w of [...waiters]) if (w.method === msg.method) { waiters.splice(waiters.indexOf(w), 1); w.r(msg.params); }
  }
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++seq;
  pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});
const next = (method) => new Promise((r) => waiters.push({ method, r }));

await send("Page.enable");
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
for (const dev of DEVICES) {
  if (onlyDevice && dev.name !== onlyDevice) continue;
  await send("Emulation.setDeviceMetricsOverride", { width: dev.w, height: dev.h,
    deviceScaleFactor: dev.dsf, mobile: true, screenWidth: dev.w, screenHeight: dev.h });
  for (const lang of ["it", "en"]) {
    cfg = { id: `${dev.name}-${lang}`, safe: dev.safe, init: initFor(lang) };
    for (const [slug, url] of PAGES) {
      if (onlyPage && slug !== onlyPage) continue;
      const loaded = next("Page.loadEventFired");
      await send("Page.navigate", { url: `http://localhost:3230${url}` });
      await loaded;
      await sleep(slug.includes("invest") ? 3 * WAIT_MS : WAIT_MS); // i prezzi arrivano dalla rete
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      const out = path.join(outDir, `BudgetBase-Screenshot-${dev.name}-${lang}-${slug}.png`);
      fs.writeFileSync(out, Buffer.from(data, "base64"));
      console.log(out);
    }
  }
}
ws.close();
const exited = new Promise((r) => chrome.once("exit", r));
chrome.kill("SIGKILL");
await exited;
server.close();
fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); // Chrome può scrivere ancora un istante dopo la chiusura
