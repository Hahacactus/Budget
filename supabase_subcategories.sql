-- ============================================================================
-- FamilyVault — sotto-categorie (Step 4)
-- ============================================================================
-- Aggiunge la colonna `parent_id` alla tabella `categories` per supportare
-- categorie nidificate di un livello (max 1 livello: una sotto-categoria
-- non può avere a sua volta sotto-categorie, controllato lato app).
--
-- Idempotente: se la colonna esiste già, non rifà il lavoro.
-- ============================================================================

alter table public.categories
  add column if not exists parent_id uuid;

-- FK self-referenziale: se elimini una categoria padre, le sotto-categorie
-- vengono "promosse" a top-level (parent_id messo a NULL). Coerente con la
-- logica lato app.
alter table public.categories
  drop constraint if exists categories_parent_id_fkey;
alter table public.categories
  add constraint categories_parent_id_fkey
    foreign key (parent_id)
    references public.categories(id)
    on delete set null;

-- Indice per le query di "tutte le sottocategorie di X" (usate nelle UI).
create index if not exists idx_categories_parent_id
  on public.categories(parent_id);

notify pgrst, 'reload schema';
