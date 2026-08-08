// scripts/test-storage-mode.ts — fixture per la scelta "dove vivono i dati".
// Eseguibile con Node 25 (type-stripping nativo).
//
// Perché merita un test: questo modulo decide se i dati dell'utente escono o
// no dal dispositivo. Un default sbagliato manda in cloud chi aveva scelto il
// locale; un throw non gestito (localStorage negato) blocca l'avvio dell'app.

let failures = 0;
function eq(label: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) {
    failures++;
    console.error(`FAIL ${label}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

type Win = { localStorage: Record<string, unknown> };
const g = globalThis as unknown as { window?: Win };

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    _dump: () => Object.fromEntries(map),
  };
}

// --- 1. SSR: nessun window, nessun crash, default cloud ----------------------
delete g.window;
const ssr = await import("../src/lib/storage/mode.ts?ssr");
eq("ssr → cloud", ssr.getStorageMode(), "cloud");
eq("ssr → non locale", ssr.isLocalOnly(), false);
ssr.setStorageMode("local"); // non deve lanciare
eq("ssr setStorageMode non lancia", true, true);

// --- 2. Storage vuoto: default cloud (retro-compatibilità) -------------------
g.window = { localStorage: fakeStorage() };
const fresh = await import("../src/lib/storage/mode.ts?fresh");
eq("vuoto → cloud", fresh.getStorageMode(), "cloud");

// --- 3. Scelta locale: persiste e viene riletta ------------------------------
const store3 = fakeStorage();
g.window = { localStorage: store3 };
const m3 = await import("../src/lib/storage/mode.ts?m3");
m3.setStorageMode("local");
eq("scritto → local", m3.getStorageMode(), "local");
eq("isLocalOnly", m3.isLocalOnly(), true);
eq("chiave familyvault.*", store3._dump(), { "familyvault.storage.mode": "local" });

// --- 4. Ritorno al cloud: la chiave si RIMUOVE, non resta a "cloud" ----------
m3.setStorageMode("cloud");
eq("tornato → cloud", m3.getStorageMode(), "cloud");
eq("chiave rimossa", store3._dump(), {});

// --- 5. Valore spazzatura → cloud, mai un terzo stato ------------------------
g.window = { localStorage: fakeStorage({ "familyvault.storage.mode": "boh" }) };
const m5 = await import("../src/lib/storage/mode.ts?m5");
eq("spazzatura → cloud", m5.getStorageMode(), "cloud");

// --- 6. localStorage che LANCIA (Safari privato, WebView bloccato) -----------
// Deve degradare a cloud, non propagare l'eccezione: qui ci passa l'avvio.
g.window = {
  localStorage: {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("SecurityError");
    },
    removeItem: () => {
      throw new Error("SecurityError");
    },
  },
};
const m6 = await import("../src/lib/storage/mode.ts?m6");
eq("storage negato → cloud", m6.getStorageMode(), "cloud");
m6.setStorageMode("local"); // non deve lanciare
eq("set su storage negato non lancia", true, true);

console.log(failures ? `\n${failures} FALLITI` : "\ntutti ok");
process.exit(failures ? 1 : 0);
