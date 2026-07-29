# BudgetBase

App di budget personale: movimenti, categorie, budget per periodo, ricorrenti,
report, investimenti, scansione scontrini con OCR, import/export Excel e
condivisione fra account. Interfaccia in italiano e inglese.

Stessa base di codice su tre piattaforme: **web** (Next.js su Vercel) e **app
native iOS e Android** (Capacitor) che funzionano **offline** e sincronizzano
quando torna la rete.

## Stack

Next.js 14 (App Router) · TypeScript strict · Tailwind · Radix UI · Recharts ·
Supabase (Postgres + Auth, RLS per-utente) · Capacitor 8.

OCR nativo on-device: Apple Vision su iOS, ML Kit su Android, Tesseract sul web.

## Avvio

```bash
npm install
cp .env.example .env.local   # e compila le due chiavi Supabase
npm run dev                  # http://localhost:3000
```

Senza le chiavi Supabase l'app parte comunque, in modalità `localStorage`.

## Build

```bash
npm run build                     # web (esegue anche il lint)
npm run build:native && npx cap sync ios      # poi build da Xcode
npm run build:native && npx cap sync android  # poi build da Android Studio
```

## Documentazione

`CLAUDE.md` è la guida di progetto completa: architettura, regole per modifiche
sicure, migrazioni SQL, trappole delle build native. In `docs/` ci sono le note
su traduzione, pubblicazione sugli store e configurazione email.
