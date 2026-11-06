import type {
  Account,
  AppState,
  BudgetEntry,
  Category,
  InvestmentAsset,
  InvestmentTransaction,
  Portfolio,
  RecurringRule,
  Repository,
  ScanMemory,
  Transaction,
  TransactionBulkChanges,
  Vendor,
} from "../types";
import {
  SEED_ACCOUNTS,
  SEED_CATEGORIES,
  SEED_VENDORS,
  UNKNOWN_VENDOR_ID,
} from "../seed";

import { mirrorDurable, removeDurable } from "./driver";
import {
  RECEIPT_MARKER,
  clearReceiptImages,
  deleteReceiptImage,
  saveReceiptImage,
} from "./receipt-images";

/** Se il movimento porta un'immagine vera (dataURL), la sposta nello store
 *  dedicato e nello STATO lascia solo il marker: le immagini nel JSON di stato
 *  erano la causa del "quota exceeded" (~5 MB di localStorage → tetto di
 *  ~25 scontrini). Vedi receipt-images.ts. */
async function stashReceiptImage(t: Transaction): Promise<Transaction> {
  if (!t.receiptImage || !t.receiptImage.startsWith("data:")) return t;
  await saveReceiptImage(t.id, t.receiptImage);
  return { ...t, receiptImage: RECEIPT_MARKER };
}

// Bumpata a v3 con vendors come entità + budget complessivo. Versioni
// precedenti (v2) vengono auto-migrate al primo load: i fornitori-stringa
// nelle transactions diventano Vendor, vendor_id viene popolato; i
// movimenti senza vendor finiscono nel "Sconosciuto".
// Nota nativo: ogni write viene specchiata su file durevole (vedi driver.ts);
// la ri-idratazione da file avviene in SyncRepository.load().
export const LOCAL_STATE_KEY = "familyvault.v3";
const KEY = LOCAL_STATE_KEY;
const LEGACY_KEY = "familyvault.v2";

function emptyState(): AppState {
  return {
    accounts: [],
    categories: [],
    vendors: [],
    transactions: [],
    budgets: [],
    portfolios: [],
    investmentAssets: [],
    investmentTransactions: [],
    scanMemory: [],
    recurringRules: [],
  };
}

/** Migra uno state v2 (senza Vendor entity) a v3: per ogni stringa vendor
 *  distinta crea un Vendor; popola vendorId su tutte le transactions; le
 *  righe senza vendor vanno al "Sconosciuto". Idempotente: se lo state è già
 *  v3 (o è vuoto), no-op. */
function migrateToV3(s: AppState): AppState {
  // Garanto sempre la presenza del Vendor di sistema. Lo riconosco da
  // `isSystem` (fallback: l'uuid legacy per i dati v2 vecchi), NON solo
  // dall'uuid fisso `UNKNOWN_VENDOR_ID`. In modalità NATIVA lo stato locale
  // rispecchia il DB remoto, dove il "Sconosciuto" ha un uuid FRESCO
  // (per-utente): cercarlo solo per uuid legacy faceva iniettare il SEED
  // legacy (id ...099) accanto a quello reale → due vendor di sistema, e
  // getSystemVendorId ritornava l'id legacy INESISTENTE sul DB → FK violation
  // al sync del movimento (transactions_vendor_id_fkey).
  const existingSystem =
    s.vendors.find((v) => v.isSystem) ??
    s.vendors.find((v) => v.id === UNKNOWN_VENDOR_ID);
  const vendors: Vendor[] = existingSystem
    ? [...s.vendors]
    : [...SEED_VENDORS, ...s.vendors];
  // Il vendor di sistema effettivo (usato come fallback per i movimenti senza
  // fornitore): quello reale se esiste, altrimenti quello appena seedato.
  const systemVendor: Vendor =
    existingSystem ??
    vendors.find((v) => v.isSystem) ??
    vendors.find((v) => v.id === UNKNOWN_VENDOR_ID)!;

  // Mappa nome lowercased → vendor (per match case-insensitive)
  const byName = new Map<string, Vendor>();
  for (const v of vendors) {
    byName.set(v.name.toLowerCase().trim(), v);
  }

  const now = new Date().toISOString();
  const transactions = s.transactions.map((t) => {
    if (t.vendorId) return t; // già v3
    const raw = (t.vendor ?? "").trim();
    if (!raw) {
      // Usa il vendor di sistema REALE (uuid corretto per l'utente corrente),
      // non l'uuid legacy fisso: in nativo sarebbe un id inesistente sul DB.
      return { ...t, vendorId: systemVendor.id, vendor: systemVendor.name };
    }
    const key = raw.toLowerCase();
    let v = byName.get(key);
    if (!v) {
      // Crea un nuovo vendor da questa stringa
      v = {
        id: cryptoRandomUuid(),
        name: raw,
        color: null,
        notes: null,
        isSystem: false,
        createdAt: now,
        updatedAt: now,
      };
      vendors.push(v);
      byName.set(key, v);
    }
    return { ...t, vendorId: v.id, vendor: v.name };
  });

  // Difensivo (sync multi-dispositivo): garantisce `updatedAt` su tutte le
  // entità caricate da uno storage locale vecchio (pre-LWW). Default =
  // createdAt, o now() se manca (budget). Evita di inviare updated_at=undefined.
  const stamp = <T extends { updatedAt?: string; createdAt?: string }>(x: T): T =>
    x.updatedAt ? x : { ...x, updatedAt: x.createdAt ?? now };
  return {
    ...s,
    vendors: vendors.map(stamp),
    transactions,
    accounts: s.accounts.map(stamp),
    categories: s.categories.map(stamp),
    budgets: s.budgets.map(stamp),
    portfolios: s.portfolios.map(stamp),
    investmentAssets: s.investmentAssets.map(stamp),
    scanMemory: (s.scanMemory ?? []).map(stamp),
    recurringRules: (s.recurringRules ?? []).map(stamp),
  };
}

function cryptoRandomUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  // Fallback molto improbabile — solo per ambienti senza crypto.randomUUID
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function read(): AppState {
  if (typeof window === "undefined") return emptyState();
  try {
    // Prima prova v3
    let raw = window.localStorage.getItem(KEY);
    let parsed: Partial<AppState> | null = null;
    if (raw) {
      parsed = JSON.parse(raw) as Partial<AppState>;
    } else {
      // Fallback su legacy v2 e migrazione one-shot
      raw = window.localStorage.getItem(LEGACY_KEY);
      if (raw) {
        parsed = JSON.parse(raw) as Partial<AppState>;
      }
    }
    if (!parsed) {
      // Nessuno state pre-esistente: seed iniziale
      const seeded: AppState = {
        accounts: SEED_ACCOUNTS,
        categories: SEED_CATEGORIES,
        vendors: SEED_VENDORS,
        transactions: [],
        budgets: [],
        portfolios: [],
        investmentAssets: [],
        investmentTransactions: [],
        scanMemory: [],
        recurringRules: [],
      };
      window.localStorage.setItem(KEY, JSON.stringify(seeded));
      return seeded;
    }

    // Self-heal: garantisco accounts e vendors
    if (!parsed.accounts || parsed.accounts.length === 0) {
      parsed.accounts = SEED_ACCOUNTS;
    }
    if (!parsed.vendors || parsed.vendors.length === 0) {
      parsed.vendors = SEED_VENDORS;
    }

    let state: AppState = {
      accounts: parsed.accounts ?? [],
      categories: parsed.categories ?? [],
      vendors: parsed.vendors ?? SEED_VENDORS,
      transactions: parsed.transactions ?? [],
      budgets: parsed.budgets ?? [],
      portfolios: parsed.portfolios ?? [],
      investmentAssets: parsed.investmentAssets ?? [],
      investmentTransactions: parsed.investmentTransactions ?? [],
      scanMemory: parsed.scanMemory ?? [],
      recurringRules: parsed.recurringRules ?? [],
    };

    // Migrazione v2 → v3 se necessario
    state = migrateToV3(state);

    // Persist nuova versione (e mantieni la legacy come backup, non la cancelliamo)
    window.localStorage.setItem(KEY, JSON.stringify(state));
    return state;
  } catch {
    return emptyState();
  }
}

function write(state: AppState) {
  if (typeof window === "undefined") return;
  const json = JSON.stringify(state);
  window.localStorage.setItem(KEY, json);
  // Nativo: mirror durevole su file (no-op sul web).
  mirrorDurable(KEY, json);
}

export class LocalRepository implements Repository {
  isRemote = false;

  async load(): Promise<AppState> {
    const s = read();
    // Migrazione una-tantum: immagini legacy rimaste nel JSON di stato →
    // store dedicato (poi il JSON contiene solo marker, e la quota respira).
    const legacy = s.transactions.filter((t) =>
      t.receiptImage?.startsWith("data:")
    );
    if (legacy.length) {
      s.transactions = await Promise.all(s.transactions.map(stashReceiptImage));
      write(s);
    }
    return s;
  }

  async upsertAccount(a: Account) {
    const s = read();
    const idx = s.accounts.findIndex((x) => x.id === a.id);
    if (idx === -1) s.accounts.push(a);
    else s.accounts[idx] = a;
    write(s);
    return a;
  }

  async deleteAccount(id: string, moveTo: string | null) {
    const s = read();
    if (s.accounts.length <= 1) {
      throw new Error("Devi avere almeno un conto.");
    }
    const remaining = s.accounts.filter((a) => a.id !== id);
    s.accounts = remaining;
    if (moveTo === null) {
      for (const t of s.transactions) {
        if (t.accountId === id) void deleteReceiptImage(t.id);
      }
      s.transactions = s.transactions.filter((t) => t.accountId !== id);
      s.budgets = s.budgets.filter((b) => b.accountId !== id);
      s.recurringRules = s.recurringRules.filter((r) => r.accountId !== id);
    } else {
      s.transactions = s.transactions.map((t) =>
        t.accountId === id ? { ...t, accountId: moveTo } : t
      );
      s.budgets = s.budgets.map((b) =>
        b.accountId === id ? { ...b, accountId: moveTo } : b
      );
      s.recurringRules = s.recurringRules.map((r) =>
        r.accountId === id ? { ...r, accountId: moveTo } : r
      );
    }
    // Memoria scansione: come il DB (FK ON DELETE SET NULL).
    s.scanMemory = s.scanMemory.map((m) =>
      m.accountId === id ? { ...m, accountId: null } : m
    );
    write(s);
  }

  async upsertCategory(c: Category) {
    const s = read();
    const idx = s.categories.findIndex((x) => x.id === c.id);
    if (idx === -1) s.categories.push(c);
    else s.categories[idx] = c;
    write(s);
    return c;
  }

  async deleteCategory(id: string) {
    const s = read();
    s.categories = s.categories.filter((c) => c.id !== id);
    s.categories = s.categories.map((c) =>
      c.parentId === id ? { ...c, parentId: null } : c
    );
    s.transactions = s.transactions.map((t) =>
      t.categoryId === id ? { ...t, categoryId: null } : t
    );
    s.budgets = s.budgets.filter((b) => b.categoryId !== id);
    s.scanMemory = s.scanMemory.map((m) =>
      m.categoryId === id ? { ...m, categoryId: null } : m
    );
    write(s);
  }

  async bulkInsertCategories(items: Category[]) {
    const s = read();
    // Dedup su kind + PADRE + nome: due categorie con lo stesso nome ma padre
    // diverso (es. "Vario" sotto "Casa" e "Vario" sotto "Auto") sono distinte e
    // NON vanno collassate — senza il padre nella chiave, l'import perdeva tutte
    // le sotto-categorie omonime tranne la prima.
    const catKey = (c: Category) =>
      `${c.kind}:${c.parentId ?? "root"}:${c.name.toLowerCase()}`;
    const byKey = new Map(s.categories.map((c) => [catKey(c), c]));
    const inserted: Category[] = [];
    for (const c of items) {
      const k = catKey(c);
      if (!byKey.has(k)) {
        s.categories.push(c);
        byKey.set(k, c);
        inserted.push(c);
      }
    }
    write(s);
    return inserted;
  }

  // ---- Vendors ----
  async upsertVendor(v: Vendor) {
    const s = read();
    // Garantisco unicità del nome (case-insensitive) — se esiste già un altro
    // vendor con stesso nome, errore esplicito così l'UI può guidare l'utente.
    const dup = s.vendors.find(
      (x) =>
        x.id !== v.id &&
        x.name.toLowerCase().trim() === v.name.toLowerCase().trim()
    );
    if (dup) {
      throw new Error(
        `Un fornitore con nome "${v.name}" esiste già (case-insensitive).`
      );
    }
    const idx = s.vendors.findIndex((x) => x.id === v.id);
    if (idx === -1) s.vendors.push(v);
    else s.vendors[idx] = v;
    // Denormalizza il nome sulle transactions collegate (così rinominare un
    // vendor aggiorna anche lo storico).
    s.transactions = s.transactions.map((t) =>
      t.vendorId === v.id ? { ...t, vendor: v.name } : t
    );
    write(s);
    return v;
  }

  async bulkInsertVendors(items: Vendor[]) {
    const s = read();
    // Dedup case-insensitive sul nome — se esiste già lo skippiamo.
    const byNameLower = new Map(
      s.vendors.map((v) => [v.name.toLowerCase().trim(), v])
    );
    const inserted: Vendor[] = [];
    for (const v of items) {
      const k = v.name.toLowerCase().trim();
      if (!k) continue;
      if (byNameLower.has(k)) continue;
      s.vendors.push(v);
      byNameLower.set(k, v);
      inserted.push(v);
    }
    write(s);
    return inserted;
  }

  async deleteVendor(id: string) {
    const s = read();
    // Vendor di sistema riconosciuto da isSystem (uuid FRESCO in nativo), non
    // dall'uuid legacy fisso — vedi nota in migrateToV3.
    const systemVendor =
      s.vendors.find((v) => v.isSystem) ??
      s.vendors.find((v) => v.id === UNKNOWN_VENDOR_ID);
    if (systemVendor && id === systemVendor.id) {
      throw new Error('Non puoi eliminare il fornitore di sistema "Sconosciuto".');
    }
    s.vendors = s.vendors.filter((v) => v.id !== id);
    // Sposta i movimenti collegati al "Sconosciuto" (stesso comportamento del
    // backend: ON DELETE SET NULL → poi backfill al sistema). Usa l'uuid REALE
    // del vendor di sistema, così il sync non genera FK violation.
    if (systemVendor) {
      s.transactions = s.transactions.map((t) =>
        t.vendorId === id
          ? { ...t, vendorId: systemVendor.id, vendor: systemVendor.name }
          : t
      );
    }
    s.scanMemory = s.scanMemory.map((m) =>
      m.vendorId === id ? { ...m, vendorId: null } : m
    );
    write(s);
  }

  async upsertTransaction(t: Transaction) {
    const stashed = await stashReceiptImage(t);
    const s = read();
    const idx = s.transactions.findIndex((x) => x.id === stashed.id);
    if (idx === -1) s.transactions.push(stashed);
    else s.transactions[idx] = stashed;
    write(s);
    return stashed;
  }

  async bulkInsertTransactions(items: Transaction[]) {
    if (!items.length) return [];
    const stashedItems = await Promise.all(items.map(stashReceiptImage));
    const s = read();
    const seen = new Set(s.transactions.map((t) => t.id));
    // Come l'indice unico (series_id, date) del database: un'occorrenza di un
    // ricorrente esiste una volta sola. Due generazioni partite dallo stesso
    // stato (StrictMode in dev, un refresh() o un ricorrente nuovo durante il
    // caricamento) la calcolano entrambe con id diversi: la seconda si scarta.
    const occurrence = (t: Transaction) => `${t.seriesId}|${t.date}`;
    const occurrences = new Set(
      s.transactions.filter((t) => t.seriesId).map(occurrence)
    );
    const inserted: Transaction[] = [];
    for (const t of stashedItems) {
      if (seen.has(t.id)) continue;
      if (t.seriesId) {
        if (occurrences.has(occurrence(t))) continue;
        occurrences.add(occurrence(t));
      }
      s.transactions.push(t);
      seen.add(t.id);
      inserted.push(t);
    }
    write(s);
    return inserted;
  }

  async deleteTransaction(id: string) {
    const s = read();
    s.transactions = s.transactions.filter((t) => t.id !== id);
    write(s);
    void deleteReceiptImage(id);
  }

  async bulkDeleteTransactions(ids: string[]) {
    if (!ids.length) return 0;
    const s = read();
    const idSet = new Set(ids);
    const before = s.transactions.length;
    s.transactions = s.transactions.filter((t) => !idSet.has(t.id));
    const removed = before - s.transactions.length;
    write(s);
    for (const id of ids) void deleteReceiptImage(id);
    return removed;
  }

  async bulkUpdateTransactions(ids: string[], changes: TransactionBulkChanges) {
    if (!ids.length) return 0;
    const s = read();
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    let count = 0;
    s.transactions = s.transactions.map((t) => {
      if (!idSet.has(t.id)) return t;
      count++;
      return {
        ...t,
        ...(changes.categoryId !== undefined && { categoryId: changes.categoryId }),
        ...(changes.vendorId !== undefined && { vendorId: changes.vendorId }),
        ...(changes.vendor !== undefined && { vendor: changes.vendor }),
        ...(changes.accountId !== undefined && { accountId: changes.accountId }),
        ...(changes.checked !== undefined && { checked: changes.checked }),
        ...(changes.amount !== undefined && { amount: changes.amount }),
        ...(changes.notes !== undefined && { notes: changes.notes }),
        updatedAt: now,
      };
    });
    write(s);
    return count;
  }

  async deleteTransactionsByVendor(vendorId: string) {
    const s = read();
    const before = s.transactions.length;
    const removedIds = s.transactions
      .filter((t) => t.vendorId === vendorId)
      .map((t) => t.id);
    s.transactions = s.transactions.filter((t) => t.vendorId !== vendorId);
    const removed = before - s.transactions.length;
    write(s);
    for (const id of removedIds) void deleteReceiptImage(id);
    return removed;
  }

  async upsertBudget(b: BudgetEntry) {
    const s = read();
    const idx = s.budgets.findIndex((x) => x.id === b.id);
    if (idx === -1) s.budgets.push(b);
    else s.budgets[idx] = b;
    write(s);
    return b;
  }

  async deleteBudget(id: string) {
    const s = read();
    s.budgets = s.budgets.filter((b) => b.id !== id);
    write(s);
  }

  // ---- Scan memory (apprendimento scansione) ----
  async upsertScanMemory(m: ScanMemory) {
    const s = read();
    const idx = s.scanMemory.findIndex(
      (x) => x.id === m.id || x.fingerprint === m.fingerprint
    );
    if (idx === -1) s.scanMemory.push(m);
    else s.scanMemory[idx] = { ...m, id: s.scanMemory[idx].id };
    write(s);
    return m;
  }

  // ---- Movimenti ricorrenti (regole) ----
  async upsertRecurringRule(r: RecurringRule) {
    const s = read();
    const idx = s.recurringRules.findIndex((x) => x.id === r.id);
    if (idx === -1) s.recurringRules.push(r);
    else s.recurringRules[idx] = r;
    write(s);
    return r;
  }

  async deleteRecurringRule(id: string) {
    const s = read();
    s.recurringRules = s.recurringRules.filter((x) => x.id !== id);
    // I movimenti già generati NON si toccano: sono spese realmente avvenute.
    // Restano, semplicemente senza più una regola che li rivendichi.
    s.transactions = s.transactions.map((t) =>
      t.seriesId === id ? { ...t, seriesId: null } : t
    );
    write(s);
  }

  // ---- Investments ----
  async upsertPortfolio(p: Portfolio) {
    const s = read();
    const idx = s.portfolios.findIndex((x) => x.id === p.id);
    if (idx === -1) s.portfolios.push(p);
    else s.portfolios[idx] = p;
    write(s);
    return p;
  }

  async deletePortfolio(id: string) {
    const s = read();
    s.portfolios = s.portfolios.filter((p) => p.id !== id);
    // Cascade: trade del portafoglio → e le loro casse collegate
    const txIds = new Set(
      s.investmentTransactions.filter((t) => t.portfolioId === id).map((t) => t.id)
    );
    s.investmentTransactions = s.investmentTransactions.filter(
      (t) => t.portfolioId !== id
    );
    s.transactions = s.transactions.filter(
      (t) => !t.investmentTxId || !txIds.has(t.investmentTxId)
    );
    write(s);
  }

  async upsertInvestmentAsset(a: InvestmentAsset) {
    const s = read();
    const idx = s.investmentAssets.findIndex(
      (x) => x.id === a.id || x.symbol.toLowerCase() === a.symbol.toLowerCase()
    );
    if (idx === -1) s.investmentAssets.push(a);
    else s.investmentAssets[idx] = { ...s.investmentAssets[idx], ...a };
    write(s);
    return s.investmentAssets.find((x) => x.symbol.toLowerCase() === a.symbol.toLowerCase())!;
  }

  async upsertInvestmentTransaction(t: InvestmentTransaction, cashMovement: Transaction) {
    const s = read();
    const idx = s.investmentTransactions.findIndex((x) => x.id === t.id);
    if (idx === -1) s.investmentTransactions.push(t);
    else s.investmentTransactions[idx] = t;
    const cidx = s.transactions.findIndex((x) => x.id === cashMovement.id);
    if (cidx === -1) s.transactions.push(cashMovement);
    else s.transactions[cidx] = cashMovement;
    write(s);
    return { tx: t, cash: cashMovement };
  }

  async deleteInvestmentTransaction(id: string) {
    const s = read();
    s.investmentTransactions = s.investmentTransactions.filter((t) => t.id !== id);
    // Cascade: rimuovi la cassa collegata
    s.transactions = s.transactions.filter((t) => t.investmentTxId !== id);
    write(s);
  }

  async clearAll() {
    write(emptyState());
    removeDurable(KEY);
    void clearReceiptImages();
  }
}
