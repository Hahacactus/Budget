# FamilyVault — Budget Familiare PWA

Applicazione web (PWA) per la gestione del budget familiare. Mobile-first, installabile su iOS/Android, deployabile su Vercel.

## Stack

- **Next.js 14 (App Router)** + TypeScript
- **Tailwind CSS** + token "Soft UI / fintech"
- **shadcn/ui** (componenti pattern) + **Lucide React** per le icone
- **Recharts** per i grafici
- **Tesseract.js** per OCR scontrini (locale, no chiamate esterne)
- **xlsx** (SheetJS) per importazione categorie
- **Supabase** per il database, con fallback automatico a `localStorage`

## Funzionalità

- Dashboard con KPI mensili (entrate, uscite, saldo, trend), area chart annuale e donut categorie
- Movimenti: data, tipologia (Entrata/Uscita), categoria, fornitore, note, **check di verifica**, modifica/eliminazione
- Importazione categorie da Excel/CSV con anteprima e dedup
- **Scansiona scontrino** in primo piano: fotocamera nativa → anteprima fullscreen → "Conferma" o "Scarta e rifai" → form pre-compilato (importo, data, fornitore)
- Report mensile/annuale, budget vs spese reali con badge per sforamenti e voci vicine al limite
- Budget mensile per categoria + "Copia mese precedente"
- Navigazione: **bottom-bar** ergonomica su mobile (con FAB centrale per scan), **sidebar** su desktop
- PWA completa: `manifest.webmanifest`, service worker con cache strategie, prompt install Android + istruzioni iOS

## Avvio

```bash
npm install
npm run dev
# apri http://localhost:3000
```

L'app funziona subito **senza configurazione**: usa `localStorage` come fallback. I dati restano sul dispositivo.

## Setup Supabase (opzionale ma consigliato)

1. Crea un progetto su [supabase.com](https://supabase.com).
2. Nel SQL editor, esegui lo schema seguente:

```sql
create extension if not exists "uuid-ossp";

create table if not exists categories (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  kind text not null check (kind in ('income','expense')),
  color text,
  icon text,
  created_at timestamptz default now()
);

create table if not exists transactions (
  id uuid primary key default uuid_generate_v4(),
  date date not null,
  kind text not null check (kind in ('income','expense')),
  category_id uuid references categories(id) on delete set null,
  vendor text,
  amount numeric(12,2) not null,
  notes text,
  checked boolean not null default false,
  receipt_image text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists budgets (
  id uuid primary key default uuid_generate_v4(),
  month_key text not null,           -- formato yyyy-mm
  category_id uuid not null references categories(id) on delete cascade,
  amount numeric(12,2) not null,
  unique(month_key, category_id)
);

create index if not exists idx_tx_date on transactions(date);
create index if not exists idx_tx_category on transactions(category_id);
create index if not exists idx_bg_month on budgets(month_key);
```

3. Abilita RLS sulle tabelle e crea policy adatte al tuo modello (single-user o multi-account). Esempio per uso single-tenant con anon key e dispositivi fidati:

```sql
alter table categories enable row level security;
alter table transactions enable row level security;
alter table budgets enable row level security;

create policy "anon read all" on categories for select using (true);
create policy "anon write all" on categories for all using (true) with check (true);
create policy "anon read tx"   on transactions for select using (true);
create policy "anon write tx"  on transactions for all using (true) with check (true);
create policy "anon read bg"   on budgets for select using (true);
create policy "anon write bg"  on budgets for all using (true) with check (true);
```

> ⚠️ Le policy sopra sono pensate per uso **personale/familiare**. Per multi-utente integra Supabase Auth e aggiungi una colonna `owner_id uuid references auth.users(id)` filtrando per `auth.uid()`.

4. Copia le chiavi e crea `.env.local`:

```bash
cp .env.example .env.local
# imposta:
# NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
# NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Riavvia: l'app rileva le variabili e usa Supabase invece di localStorage.

## Deploy su Vercel

```bash
git init && git add . && git commit -m "FamilyVault initial commit"
# crea il repo privato su GitHub e fai il push
gh repo create familyvault --private --source=. --remote=origin --push
```

Poi su Vercel:

1. **New Project** → seleziona il repo
2. Framework: **Next.js** (auto-detect)
3. Aggiungi le **Environment Variables** (le stesse di `.env.local`)
4. Deploy

Una volta online apri il sito da iPhone (Safari → Condividi → "Aggiungi a Home") o Android (Chrome → "Installa app").

## Importazione categorie — formato file

Una colonna sola con i nomi è sufficiente; l'app userà "Uscita" come default. Per più controllo:

| Categoria          | Tipo    | Colore  |
| ------------------ | ------- | ------- |
| Spesa alimentare   | Uscita  | #ef4444 |
| Stipendio          | Entrata | #10b981 |
| Bollette           | Uscita  | #eab308 |

Accetta `.xlsx`, `.xls` e `.csv`. Le intestazioni sono case-insensitive: `Categoria` o `Nome` per il nome, `Tipo` o `Tipologia` per la tipologia, `Colore` per il colore (esadecimale).

## Struttura del progetto

```
src/
├─ app/
│  ├─ layout.tsx              # root layout, font, providers, SW register
│  ├─ globals.css             # design tokens (light + dark)
│  └─ (main)/
│     ├─ layout.tsx           # sidebar + bottom-nav
│     ├─ page.tsx             # dashboard
│     ├─ transactions/page.tsx
│     ├─ scan/page.tsx
│     ├─ reports/page.tsx
│     ├─ categories/page.tsx
│     └─ budget/page.tsx
├─ components/
│  ├─ ui/                     # shadcn-style primitives
│  ├─ layout/                 # nav components
│  ├─ charts/
│  ├─ dashboard/
│  ├─ transactions/
│  └─ pwa/install-prompt.tsx
└─ lib/
   ├─ types.ts
   ├─ utils.ts
   ├─ analytics.ts
   ├─ ocr.ts                  # Tesseract.js + parser scontrini IT
   ├─ import.ts               # parser Excel/CSV
   ├─ store.tsx               # React context + repository
   ├─ seed.ts                 # categorie iniziali
   └─ storage/
      ├─ index.ts             # selettore Supabase vs Local
      ├─ local.ts             # localStorage adapter
      └─ supabase.ts          # Supabase adapter
```

## Direttive di design

- Stile **Soft UI minimal**: ombre soffuse, bordi arrotondati 12-22px, surface card chiare
- Palette **fintech rassicurante**: verde tenue per entrate (`hsl(152 50% 38%)`), corallo tenue per uscite (`hsl(4 72% 56%)`), primary indigo desaturato
- **Tipografia**: Plus Jakarta Sans per la UI; numeri con `tabular-nums` e `letter-spacing` ridotto per stabilità visiva
- **Transizioni** 200-300 ms con timing `cubic-bezier(0.16, 1, 0.3, 1)` (spring-soft)
- **Stati hover** chiari su tutti i bottoni e card con leggero sollevamento
- Solo **Lucide React** per le icone (zero emoji)

## Roadmap interna (suggerimenti)

- Sync multi-dispositivo via Supabase Auth + `owner_id`
- Export CSV/PDF dei movimenti del mese
- Cron job mensile (Edge Function) per email di riepilogo
- Categorizzazione automatica via regole basate su fornitore (`vendor regex → categoria`)
- Notifiche push per sforamenti budget (Web Push API + Supabase Functions)

## Licenza

Progetto privato — adattalo come preferisci.
