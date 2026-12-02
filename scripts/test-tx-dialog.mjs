// La finestra del movimento sta nello schermo: nomi lunghi, testo grande,
// telefono stretto. Il bundle di out/ servito come lo vede l'app iOS (come
// store-screenshots.mjs) e guardato da Chrome headless.
//
//   npm run build:native
//   node scripts/test-tx-dialog.mjs [cartella out]
//
// Nato dal bug del 2 dicembre (build 39): con «Spese di casa › Interruttori a
// levetta» la riga della categoria era più larga della finestra, lente e «+»
// finivano oltre il bordo, e toccando il «+» la finestra scorreva di lato.
// Serve Google Chrome in /Applications.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ROOT = path.resolve(process.argv[2] ?? path.join(REPO, "out"));
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SAFE = { top: 59, right: 0, bottom: 34, left: 0 };
// Larghezza dello schermo × testo di sistema: 375 al massimo (1,35) = 278 px,
// un telefono piccolo al massimo = 246 px (il minimo che ogni schermata regge).
const CASES = [
  { w: 375, scale: 1.35, theme: "dark" },
  { w: 332, scale: 1.35, theme: "light" },
];

const now = new Date().toISOString();
// I Termini già accettati, alla versione in vigore: sennò la loro finestra
// coprirebbe tutto.
const TERMS = fs.readFileSync(path.join(REPO, "src/components/legal/legal-meta.ts"), "utf8")
  .match(/TERMS_VERSION = "([^"]+)"/)[1];
const st = { createdAt: now, updatedAt: now };
const ids = { acc: randomUUID(), acc2: randomUUID(), par: randomUUID(), cat: randomUUID(), sys: randomUUID(), amz: randomUUID() };
const state = {
  accounts: [
    { id: ids.acc, name: "Greco", color: "#3b82f6", initialBalance: 100, ...st },
    { id: ids.acc2, name: "Contanti", color: "#10b981", initialBalance: 0, ...st },
  ],
  categories: [
    { id: ids.par, name: "Spese di casa e manutenzione", kind: "expense", color: "#ef4444", icon: null, parentId: null, ...st },
    { id: ids.cat, name: "Interruttori a levetta", kind: "expense", color: "#ef4444", icon: null, parentId: ids.par, ...st },
  ],
  vendors: [
    { id: ids.sys, name: "Sconosciuto", color: "#94a3b8", isSystem: true, ...st },
    { id: ids.amz, name: "Amazon Marketplace Europe S.à r.l.", color: "#3b82f6", isSystem: false, ...st },
  ],
  transactions: [], budgets: [], portfolios: [], investmentAssets: [], investmentTransactions: [],
  scanMemory: [], recurringRules: [],
};
const PAGES = ["/", "/transactions", "/scan", "/reports", "/budget", "/investments", "/accounts",
  "/categories", "/vendors", "/sharing", "/import", "/settings"];
const TIPS = PAGES.map((p) => p.slice(1) || "dashboard");
const init = {
  "familyvault.v3": JSON.stringify(state),
  "familyvault.storage.mode": "local",
  "familyvault.navside": "left",
  "familyvault.terms.local": JSON.stringify({ version: TERMS, clauses_approved: true, accepted_at: now }),
  "fv-locale": "it",
  "fv-currency": "EUR",
  "CapacitorStorage.fv.welcome.seen": "1",
  "CapacitorStorage.fv.tutorial.completed.local": "1",
  "CapacitorStorage.fv.invtour.done.local": "1",
  "CapacitorStorage.fv.pagetips.local": JSON.stringify(TIPS),
  "CapacitorStorage.fv.navseen.local": JSON.stringify(PAGES),
};

let scale = 1;
const types = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const envRe = /env\(\s*safe-area-inset-(top|right|bottom|left)\s*(,[^)]*)?\)/g;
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
        return SAFE[side] + "px";
      });
      if (ext === ".html") {
        s = s.replace("<head>", "<head><script>window.CapacitorCustomPlatform={name:'ios',plugins:{}};" +
          "window.webkit={messageHandlers:{bridge:{postMessage:function(){}}}};" +
          `window.__bbTextScale=${scale};` +
          "try{localStorage.clear();var o=" + JSON.stringify(init) +
          ";for(var k in o)localStorage.setItem(k,o[k])}catch(e){}</script>");
      }
      body = Buffer.from(s);
    }
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(body);
  });
});
await new Promise((r) => server.listen(3232, r));

const prof = fs.mkdtempSync(path.join(os.tmpdir(), "bb-txd-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9335", `--user-data-dir=${prof}`,
  "--use-mock-keychain", "--password-store=basic", "--no-first-run", "--hide-scrollbars", "about:blank"],
  { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 100 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch("http://127.0.0.1:9335/json/list")).json()).find((t) => t.type === "page"); } catch { /* non ancora */ }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((res) => {
  const i = ++seq;
  pending.set(i, res);
  ws.send(JSON.stringify({ id: i, method, params }));
});
const ev = async (expression) =>
  (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }))?.result?.value;

// Ciò che esce dalla finestra aperta più in alto: elementi oltre i suoi bordi
// e contenuto scorso di lato (scrollLeft). Vuoto = tutto dentro.
const OVERFLOW = `(() => {
  const all = [...document.querySelectorAll('[role=dialog][data-state=open]')];
  const d = all[all.length - 1];
  if (!d) return ['nessuna finestra aperta'];
  const r = d.getBoundingClientRect();
  const out = [];
  if (r.left < -1 || r.right > innerWidth + 1) out.push('finestra fuori dallo schermo: ' + Math.round(r.left) + '…' + Math.round(r.right) + ' su ' + innerWidth);
  if (d.scrollLeft > 0) out.push('finestra scorsa di lato di ' + d.scrollLeft + ' px');
  for (const e of d.querySelectorAll('button, input, textarea, label')) {
    const b = e.getBoundingClientRect();
    if (!b.width) continue;
    if (b.right > r.right + 1 || b.left < r.left - 1)
      out.push((e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30) || e.tagName) + ' esce: ' + Math.round(b.left) + '…' + Math.round(b.right) + ', finestra ' + Math.round(r.left) + '…' + Math.round(r.right));
  }
  return out;
})()`;

const failures = [];
const check = (what, problems) => {
  if (problems.length) failures.push(`${what}:\n    ${problems.join("\n    ")}`);
  console.log(`${problems.length ? "✗" : "✓"} ${what}`);
};

await send("Page.enable");
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
for (const c of CASES) {
  scale = c.scale;
  const tag = `${c.w} pt, testo ×${c.scale} (${Math.round(c.w / c.scale)} px), ${c.theme}`;
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: c.theme }] });
  await send("Emulation.setDeviceMetricsOverride", { width: c.w, height: 812, deviceScaleFactor: 2, mobile: true, screenWidth: c.w, screenHeight: 812 });
  await send("Page.navigate", { url: "http://localhost:3232/transactions/" });
  await sleep(5000);

  const opened = await ev(`(() => { const b = [...document.querySelectorAll('button')].find(b => /Nuovo movimento/.test(b.textContent)); if (!b) return false; b.click(); return true; })()`);
  if (!opened) { failures.push(`${tag}: bottone «Nuovo movimento» non trovato`); continue; }
  await sleep(1000);
  // Categoria e fornitore lunghi scelti come fa il tutorial.
  await ev(`window.dispatchEvent(new CustomEvent('bb:tour-tx-demo', { detail: ${JSON.stringify({ categoryId: ids.cat, vendorId: ids.amz })} }))`);
  await sleep(600);
  check(`${tag} — movimento con nomi lunghi`, await ev(OVERFLOW));

  // Il «+» col focus (come dopo un tocco su iOS): niente scorrimento di lato.
  await ev(`document.querySelector('[role=dialog] button[aria-label="Crea nuova categoria al volo"]').focus()`);
  await sleep(300);
  check(`${tag} — «+» della categoria col focus`, await ev(OVERFLOW));

  await ev(`document.querySelector('[role=dialog] button[aria-label="Crea nuova categoria al volo"]').click()`);
  await sleep(800);
  check(`${tag} — finestra «Nuova categoria»`, await ev(OVERFLOW));
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await sleep(800);
  check(`${tag} — movimento dopo aver chiuso «Nuova categoria»`, await ev(OVERFLOW));

  // L'importo «0.50» scritto tasto per tasto: lo 0 non deve sparire.
  await ev(`document.getElementById('amount').focus()`);
  for (const ch of "0.50") { await send("Input.insertText", { text: ch }); await sleep(120); }
  const amount = await ev(`document.getElementById('amount').value`);
  check(`${tag} — importo «0.50» scritto a mano`, amount === "0.50" ? [] : [`il campo mostra «${amount}»`]);
}

ws.close();
const exited = new Promise((r) => chrome.once("exit", r));
chrome.kill("SIGKILL");
await exited;
server.close();
fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });

if (failures.length) {
  console.error(`\n${failures.length} controlli falliti:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("\nLa finestra del movimento sta nello schermo.");
