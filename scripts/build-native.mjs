#!/usr/bin/env node
// =============================================================================
// build-native.mjs — build del target NATIVO (Capacitor)
// =============================================================================
// `output: "export"` non supporta middleware, API routes e pagine dynamic
// (le (public) leggono i cookie per la lingua). Nel nativo questi pezzi NON
// servono (auth client-side, API remote su Vercel — vedi src/lib/native.ts),
// quindi lo script li sposta temporaneamente fuori da src/, esegue
// `next build` con BUILD_TARGET=native e li RIPRISTINA SEMPRE (anche su
// errore o Ctrl-C). Se una run precedente è crashata a metà, il ripristino
// avviene all'avvio della successiva.
//
// Output: cartella `out/` (webDir di Capacitor).
//
// `node scripts/build-native.mjs site` (npm run build:site) fa lo stesso per il
// sito su Cloudflare: tiene le pagine pubbliche e mette il risultato in
// `.site-out/`, che worker/index.mjs serve. Mai in `out/`: un `cap sync` dopo
// la build del sito impacchetterebbe il sito nell'app.
// =============================================================================

import { existsSync, renameSync, mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOLD = path.join(root, ".native-hold");

const SITE = process.argv[2] === "site";
const OUT = SITE ? ".site-out" : "out";

// [percorso in src, nome nel parcheggio]. Il sito tiene le pagine pubbliche;
// quelle dell'app ci finiscono anche (servono al controllo dei tipi), ma
// worker/index.mjs non le serve.
const MOVES = [
  ["src/middleware.ts", "middleware.ts"],
  ["src/app/api", "app-api"],
  ["src/app/auth", "app-auth"],
  ...(SITE ? [] : [["src/app/(public)", "app-public"]]),
];

const abs = (p) => path.join(root, p);

function restore() {
  for (const [orig, held] of MOVES) {
    const from = path.join(HOLD, held);
    const to = abs(orig);
    if (existsSync(from) && !existsSync(to)) {
      renameSync(from, to);
      console.log(`[build-native] ripristinato ${orig}`);
    }
  }
  if (existsSync(HOLD)) {
    try {
      rmSync(HOLD, { recursive: false });
    } catch {
      /* non vuota = qualcosa non è tornato a posto: NON cancellare */
    }
  }
}

// Ripristina eventuali residui di una run precedente crashata.
restore();

for (const [orig] of MOVES) {
  if (!existsSync(abs(orig))) {
    console.error(`[build-native] atteso ma mancante: ${orig} — interrompo.`);
    process.exit(1);
  }
}

mkdirSync(HOLD, { recursive: true });
for (const [orig, held] of MOVES) {
  renameSync(abs(orig), path.join(HOLD, held));
  console.log(`[build-native] escluso ${orig}`);
}

// Ripristino garantito anche su Ctrl-C / kill.
let restored = false;
const safeRestore = () => {
  if (restored) return;
  restored = true;
  restore();
};
process.on("SIGINT", () => {
  safeRestore();
  process.exit(130);
});
process.on("SIGTERM", () => {
  safeRestore();
  process.exit(143);
});
process.on("exit", safeRestore);

let code = 1;
try {
  rmSync(path.join(root, "out"), { recursive: true, force: true });
  rmSync(path.join(root, OUT), { recursive: true, force: true });
  const res = spawnSync("npx", ["next", "build"], {
    cwd: root,
    stdio: "inherit",
    // Su Windows (la compilazione dell'app per il Microsoft Store) `npx` è un
    // .cmd e senza shell non parte.
    shell: process.platform === "win32",
    env: SITE
      ? { ...process.env, BUILD_TARGET: "site" }
      : {
          ...process.env,
          BUILD_TARGET: "native",
          // Inlined nel bundle client: costante di build per i gate
          // hydration-safe (vedi IS_NATIVE_BUILD in src/lib/native.ts).
          NEXT_PUBLIC_BUILD_TARGET: "native",
        },
  });
  code = res.status ?? 1;
} finally {
  safeRestore();
}

if (code === 0 && SITE) {
  renameSync(path.join(root, "out"), path.join(root, OUT));
  console.log(`\n[build-native] OK → sito statico in ${OUT}/ (worker/index.mjs)`);
} else if (code === 0) {
  // Immagini del sito e pacchetti per computer stanno in public/ solo per il
  // web: dentro le app sarebbero peso morto (il .dmg del Mac, decine di MB).
  for (const dir of ["site", "download"]) {
    rmSync(path.join(root, "out", dir), { recursive: true, force: true });
  }
  console.log("\n[build-native] OK → bundle statico in out/ (webDir Capacitor)");
}
process.exit(code);
