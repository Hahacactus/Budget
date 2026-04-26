// Helper per il caso "schema mancante su Supabase". Quando l'app rileva un
// errore PGRST204 (colonna inesistente), offriamo un'azione one-click che
// copia in clipboard una versione MINIMA dello SQL di fix e apre la SQL Editor
// del progetto Supabase in nuova tab. L'utente fa Cmd+V → Run e il problema
// è risolto. Niente naviga, copiare-incollare a mano, decidere quali sezioni
// rilanciare dello script grande.

/** Minimo SQL necessario per portare il DB a v2 partendo da uno schema v1
 *  (manca account_id su transactions/budgets, parent_id su categories) e per
 *  abilitare le RLS policy aperte. È idempotente: rieseguibile a piacere. */
export const SCHEMA_FIX_SQL = `-- FamilyVault — fix schema v2 (idempotente, sicuro da rilanciare)

-- 1) Tabella accounts
create table if not exists public.accounts (
  id uuid primary key,
  name text not null,
  color text not null default '#3b82f6',
  initial_balance numeric not null default 0,
  created_at timestamptz not null default now()
);
insert into public.accounts (id, name, color, initial_balance, created_at)
values ('00000000-0000-0000-0000-000000000001','Principale','#3b82f6',0,now())
on conflict (id) do nothing;

-- 2) Colonne mancanti
alter table public.transactions add column if not exists account_id uuid;
alter table public.budgets       add column if not exists account_id uuid;
alter table public.categories    add column if not exists parent_id  uuid;
alter table public.budgets       add column if not exists period text default 'monthly';
update public.budgets set period = 'monthly' where period is null;

-- 3) Backfill al conto Principale
update public.transactions set account_id = '00000000-0000-0000-0000-000000000001' where account_id is null;
update public.budgets       set account_id = '00000000-0000-0000-0000-000000000001' where account_id is null;

-- 4) RLS policy SOLO per utenti autenticati (no anon) — invite-only
-- Per gli utenti loggati con email/password tramite Supabase Auth, la sessione
-- li mette in role 'authenticated': la policy passa. Senza login (role 'anon')
-- TUTTE le query restituiscono 0 righe / errore di permesso. Idempotente.
alter table public.accounts     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets      enable row level security;
-- pulizia delle vecchie policy aperte ad anon, se presenti
drop policy if exists "fv anon all" on public.accounts;
drop policy if exists "fv anon all" on public.categories;
drop policy if exists "fv anon all" on public.transactions;
drop policy if exists "fv anon all" on public.budgets;
drop policy if exists "fv auth all" on public.accounts;
drop policy if exists "fv auth all" on public.categories;
drop policy if exists "fv auth all" on public.transactions;
drop policy if exists "fv auth all" on public.budgets;
create policy "fv auth all" on public.accounts     for all to authenticated using (true) with check (true);
create policy "fv auth all" on public.categories   for all to authenticated using (true) with check (true);
create policy "fv auth all" on public.transactions for all to authenticated using (true) with check (true);
create policy "fv auth all" on public.budgets      for all to authenticated using (true) with check (true);

-- 5) Reload schema cache PostgREST (importante: senza questo l'app continua a vedere il vecchio schema)
notify pgrst, 'reload schema';`;

/** URL del SQL Editor Supabase per il progetto FamilyVault. È fisso perché
 *  l'app punta sempre a quel progetto (`NEXT_PUBLIC_SUPABASE_URL` definisce
 *  l'origin; estraiamo l'host per derivare lo slug del progetto). */
export function getSupabaseSqlEditorUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  // l'URL di Supabase è del tipo https://<projectRef>.supabase.co
  const m = url.match(/^https?:\/\/([^.]+)\.supabase\.co/i);
  const projectRef = m?.[1];
  if (projectRef) {
    return `https://supabase.com/dashboard/project/${projectRef}/sql/new`;
  }
  return "https://supabase.com/dashboard";
}

/** Riconosce un errore "schema mancante" da Supabase per attivare il fix. */
export function isSchemaMissingError(err: unknown): boolean {
  if (!err) return false;
  const e = err as { message?: string; code?: string };
  if (e.code === "PGRST204") return true;
  const msg = e.message ?? String(err);
  return /could not find/i.test(msg) || /schema cache/i.test(msg);
}

/** Esegue il "fix one-click": copia lo SQL e apre la SQL Editor. */
export async function applySchemaFix(): Promise<{ copied: boolean }> {
  let copied = false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(SCHEMA_FIX_SQL);
      copied = true;
    }
  } catch {
    // alcune browser/contesti non permettono clipboard async (es. iframe)
    copied = false;
  }
  if (typeof window !== "undefined") {
    window.open(getSupabaseSqlEditorUrl(), "_blank", "noopener,noreferrer");
  }
  return { copied };
}
