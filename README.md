# BudgetBase

App di budget personale: movimenti, categorie, budget per periodo, ricorrenti,
report, più conti, scansione degli scontrini, import/export Excel e condivisione
fra account. Italiano e inglese. Importi e testi cifrati end-to-end.

Un solo codice per **iPhone/iPad e Android** (Capacitor, offline-first) e per
**Windows e Mac** (Tauri). Il sito su Vercel ospita solo le pagine pubbliche
(download e documenti legali): l'app web è chiusa.

## Stack

Next.js 14 (App Router, export statico) · TypeScript strict · Tailwind · Radix
UI · Recharts · Supabase (Postgres + Auth, RLS per utente) · Capacitor 8 · Tauri 2.

## Avvio

```bash
npm install
cp .env.example .env.local   # le due chiavi pubbliche di Supabase
npm run dev                  # http://localhost:3000
```

## Build

```bash
npm run build                                 # sito (con lint)
npm run build:native && npx cap sync ios      # poi Xcode
npm run apk                                   # APK Android sul Desktop
```

Windows e Mac si compilano da GitHub Actions (workflow `Windows` e `Mac`).

## Documentazione

`CLAUDE.md` (guida di progetto), `.claude/skills/` (come si fanno le cose),
`docs/` (passi per pubblicare e configurare).
