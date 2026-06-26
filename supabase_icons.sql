-- =============================================================================
-- v5 — Icona per categorie e fornitori
-- =============================================================================
-- Campo `icon` (text, nullable) di SOLA VISUALIZZAZIONE: la chiave dell'icona
-- Lucide scelta dall'utente (vedi src/lib/icons.ts). Nessun impatto su RLS:
-- è una colonna in più su tabelle già protette per-utente.
--
-- `categories.icon` esisteva già in produzione (il mapper la gestiva da tempo);
-- la includiamo qui solo per idempotenza/deploy-da-zero. `vendors.icon` è la
-- novità (applicata live via apply_migration `add_vendor_icon` il 2026-06-26).
--
-- Idempotente: rieseguibile senza effetti.

alter table public.categories add column if not exists icon text;
alter table public.vendors    add column if not exists icon text;
