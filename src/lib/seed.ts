import { v4 as uuid } from "uuid";
import { t } from "./i18n/dictionaries";
import type { Account, Category, Vendor } from "./types";

const now = () => new Date().toISOString();

// id stabile del conto Principale: usato sia in seed che nello SQL Supabase
// per consentire UPDATE deterministici delle transactions esistenti durante
// la migration (e per riconoscerlo come "conto di default" nel codice).
export const PRIMARY_ACCOUNT_ID = "00000000-0000-0000-0000-000000000001";

/** Id stabile del fornitore di sistema "Sconosciuto". Tutti i movimenti che
 *  non hanno un fornitore esplicito vengono collegati a questo (vedi
 *  migrazione SQL e store). Non è eliminabile né rinominabile.
 *
 *  NB multi-utente (v4): in modalità Supabase, ogni utente ha il SUO vendor
 *  di sistema con `isSystem = true` ma uuid diverso (Postgres impone unicità
 *  globale del primary key, quindi non possiamo riusare lo stesso uuid per
 *  utenti diversi). L'uuid qui sotto è quello del PRIMO utente (creato da
 *  questa codebase prima del multi-tenant) e in modalità local è ancora
 *  l'unico — per gli altri utenti `getSystemVendorId(state.vendors)` cerca
 *  invece il vendor con `isSystem = true`. */
export const UNKNOWN_VENDOR_ID = "00000000-0000-0000-0000-000000000099";
export const UNKNOWN_VENDOR_NAME = "Sconosciuto";

/** Risolve l'id del vendor di sistema dell'utente corrente. Usa `isSystem` come
 *  source-of-truth (funziona per qualunque utente). Se non esiste un system
 *  vendor — NON dovrebbe mai succedere, bootstrapNewUser+self-heal lo creano —
 *  ritorna stringa vuota. NON facciamo fallback all'uuid legacy `UNKNOWN_VENDOR_ID`
 *  perché in multi-tenant quell'uuid esiste solo per il primo utente, e
 *  passarlo a un'insert da un altro utente provocherebbe cross-reference o
 *  FK violation. La stringa vuota fa fallire l'insert con un errore chiaro. */
export function getSystemVendorId(vendors: Vendor[] | undefined): string {
  return vendors?.find((v) => v.isSystem)?.id ?? "";
}

/** Nome del fornitore di sistema localizzato. Il nome è SEEDato nel DB come
 *  "Sconosciuto" (italiano): a display-time lo traduciamo. Funziona sia dato
 *  un Vendor (`isSystem`) sia dato il nome denormalizzato di un movimento (la
 *  stringa "Sconosciuto" è riservata: l'indice unique impedisce di crearne
 *  un'altra, quindi il match per nome è sicuro). */
export function localizedVendorName(name: string): string {
  return name === UNKNOWN_VENDOR_NAME ? t("vendors.unknownName") : name;
}

export const SEED_ACCOUNTS: Account[] = [
  {
    id: PRIMARY_ACCOUNT_ID,
    name: "Principale",
    color: "#3b82f6", // blu — corrisponde al --primary del tema base
    initialBalance: 0,
    createdAt: now(),
    updatedAt: now(),
  },
];

export const SEED_VENDORS: Vendor[] = [
  {
    id: UNKNOWN_VENDOR_ID,
    name: UNKNOWN_VENDOR_NAME,
    color: "#94a3b8",
    notes: "Fornitore di sistema per i movimenti senza fornitore esplicito.",
    isSystem: true,
    createdAt: now(),
    updatedAt: now(),
  },
];

export const SEED_CATEGORIES: Category[] = [
  // Income
  { id: uuid(), name: "Stipendio", kind: "income", color: "#10b981", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Bonus", kind: "income", color: "#22c55e", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Rimborsi", kind: "income", color: "#34d399", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Investimenti", kind: "income", color: "#06b6d4", createdAt: now(), updatedAt: now() },
  // Expense
  { id: uuid(), name: "Spesa alimentare", kind: "expense", color: "#ef4444", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Affitto / Mutuo", kind: "expense", color: "#f97316", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Bollette", kind: "expense", color: "#eab308", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Trasporti", kind: "expense", color: "#a855f7", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Salute", kind: "expense", color: "#ec4899", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Tempo libero", kind: "expense", color: "#3b82f6", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Figli & Istruzione", kind: "expense", color: "#14b8a6", createdAt: now(), updatedAt: now() },
  { id: uuid(), name: "Casa & Manutenzione", kind: "expense", color: "#8b5cf6", createdAt: now(), updatedAt: now() },
];
