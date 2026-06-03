"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  ListChecks,
  CheckSquare,
  Square,
  X,
  Trash2,
  Pencil,
  AlertTriangle,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { AccountSwitcher } from "@/components/layout/account-switcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { TransactionForm } from "@/components/transactions/transaction-form";
import {
  findDuplicateTransactions,
  describeTransaction,
} from "@/lib/duplicates";
import type { TransactionFormValues } from "@/components/transactions/transaction-form";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useToast } from "@/components/ui/toaster";
import { formatDate, formatMoney, monthKey, MONTHS_IT } from "@/lib/utils";
import type { Category, Transaction, TransactionKind } from "@/lib/types";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { tokenizeQuery, scoreItem, type FieldEntry } from "@/lib/search";

type KindFilter = "all" | TransactionKind;
// Filtro categoria: "all" / "<id>" specifica / "parent:<id>" = padre + figlie
type CategoryFilterValue = "all" | string;

export default function TransactionsPage() {
  return (
    <Suspense fallback={null}>
      <TransactionsPageInner />
    </Suspense>
  );
}

function TransactionsPageInner() {
  const store = useStore();
  const { selectedAccountId, selectedLabel, accounts } = useAccount();
  const toast = useToast();
  const params = useSearchParams();

  const [open, setOpen] = React.useState(params.get("new") === "1");
  const [editing, setEditing] = React.useState<Transaction | null>(null);
  const [search, setSearch] = React.useState("");
  // Debounced search: il filter (con tokenize + scoreItem fuzzy) costa ~50ms
  // per ogni keystroke su 5k+ righe. Senza debounce, scrivere "esselunga"
  // farebbe partire 9 filter in cascata mentre l'utente sta ancora typing.
  // Aspetto 180ms di inattività prima di applicare la query al filtro.
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  React.useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 180);
    return () => clearTimeout(id);
  }, [search]);
  const [kindFilter, setKindFilter] = React.useState<KindFilter>("all");
  // Categorie: gestiamo PADRI e FIGLIE come due Select separati così
  // l'utente può scegliere "tutti i figli del padre X" oppure "una figlia
  // specifica". `categoryParentFilter` è "all" oppure un parent.id (top-level).
  // `categoryChildFilter` è "all" oppure un child.id, ma è abilitato solo
  // quando categoryParentFilter è impostato.
  const [categoryParentFilter, setCategoryParentFilter] =
    React.useState<CategoryFilterValue>("all");
  const [categoryChildFilter, setCategoryChildFilter] =
    React.useState<CategoryFilterValue>("all");
  const [vendorFilter, setVendorFilter] = React.useState<string>("all");
  const [yearFilter, setYearFilter] = React.useState<string>("all");
  const [monthFilter, setMonthFilter] = React.useState<string>("all");
  // Filtro stato verifica: tri-state.
  //   "all"     → mostra TUTTI i movimenti (default, sicuro per evitare di
  //               nascondere accidentalmente movimenti dietro al filtro)
  //   "checked" → solo verificati
  //   "pending" → solo non verificati
  // Una versione precedente era binaria (verificati/non-verificati senza
  // "tutti"): nascondeva movimenti senza che fosse evidente all'utente, e ha
  // causato il bug "ho eliminato i movimenti ma la dashboard li mostra
  // ancora" — i verificati restavano nascosti dal filtro.
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "checked" | "pending"
  >("all");

  // Multi-select per bulk actions
  const [selectionMode, setSelectionMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);

  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  };

  React.useEffect(() => {
    if (params.get("new") === "1") setOpen(true);
  }, [params]);

  // Liste opzioni per i selettori
  const months = React.useMemo(() => {
    const set = new Set<string>();
    store.transactions.forEach((t) => set.add(monthKey(t.date)));
    return Array.from(set).sort().reverse();
  }, [store.transactions]);

  const years = React.useMemo(() => {
    const set = new Set<number>();
    store.transactions.forEach((t) =>
      set.add(new Date(t.date).getFullYear())
    );
    // Sempre presente l'anno corrente, anche se DB vuoto
    set.add(new Date().getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [store.transactions]);

  const parentCategories = React.useMemo(
    () => store.categories.filter((c) => !c.parentId),
    [store.categories]
  );

  const childrenOfSelectedParent = React.useMemo<Category[]>(() => {
    if (categoryParentFilter === "all") return [];
    return store.categories.filter((c) => c.parentId === categoryParentFilter);
  }, [store.categories, categoryParentFilter]);

  // Quando il padre cambia, resetto la figlia (sennò resta "appesa" su un id
  // di un padre diverso che non c'entra più).
  React.useEffect(() => {
    setCategoryChildFilter("all");
  }, [categoryParentFilter]);

  const sortedVendors = React.useMemo(() => {
    const list = store.vendors.slice();
    list.sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [store.vendors]);

  // Set degli id "ammessi" dal filtro categoria (padre o padre+figlia)
  const allowedCategoryIds = React.useMemo(() => {
    if (categoryParentFilter === "all") return null; // nessun filtro
    if (categoryChildFilter !== "all") {
      return new Set([categoryChildFilter]);
    }
    // Padre selezionato senza figlia specifica → padre + tutte le figlie
    const ids = new Set<string>([categoryParentFilter]);
    for (const c of store.categories) {
      if (c.parentId === categoryParentFilter) ids.add(c.id);
    }
    return ids;
  }, [categoryParentFilter, categoryChildFilter, store.categories]);

  // Lookup cache per costruire stringa di ricerca per ogni transazione.
  const accountById = React.useMemo(
    () => new Map(store.accounts.map((a) => [a.id, a])),
    [store.accounts]
  );
  const categoryById = React.useMemo(
    () => new Map(store.categories.map((c) => [c.id, c])),
    [store.categories]
  );

  // Costruisce i campi di ricerca per UNA transazione. Vengono dati pesi più
  // alti ai campi "principali" (fornitore/categoria) e meno alti a campi
  // accessori (data/importo).
  const buildFields = React.useCallback(
    (t: Transaction): FieldEntry[] => {
      const acc = accountById.get(t.accountId);
      const cat = t.categoryId ? categoryById.get(t.categoryId) : null;
      const parent = cat?.parentId ? categoryById.get(cat.parentId) : null;
      return [
        { text: t.vendor, weight: 1.5 },
        { text: cat?.name ?? "", weight: 1.2 },
        { text: parent?.name ?? "", weight: 1.0 },
        { text: acc?.name ?? "", weight: 1.1 },
        { text: t.notes ?? "", weight: 0.8 },
        { text: t.date, weight: 0.6 },
        { text: formatDate(t.date), weight: 0.6 },
        { text: String(t.amount), weight: 0.5 },
        { text: formatMoney(t.amount), weight: 0.5 },
        { text: t.kind === "income" ? "entrata" : "uscita", weight: 0.7 },
      ];
    },
    [accountById, categoryById]
  );

  // Filtro + ranking. tokenizeQuery() tollera virgole/punti/apostrofi (li
  // converte in spazi) così la query "ale, esselunga" diventa ["ale",
  // "esselunga"] senza buchi. scoreItem() applica fuzzy matching (Levenshtein
  // ratio) con AND tra token, OR tra campi.
  const filtered = React.useMemo(() => {
    const tokens = tokenizeQuery(debouncedSearch);
    const scored: Array<{ tx: Transaction; score: number }> = [];
    for (const t of store.transactions) {
      // Filtri "hard": account, kind, categoria, vendor, anno, mese, stato.
      if (selectedAccountId && t.accountId !== selectedAccountId) continue;
      if (kindFilter !== "all" && t.kind !== kindFilter) continue;
      if (allowedCategoryIds) {
        if (!t.categoryId || !allowedCategoryIds.has(t.categoryId)) continue;
      }
      if (vendorFilter !== "all" && t.vendorId !== vendorFilter) continue;
      if (
        yearFilter !== "all" &&
        new Date(t.date).getFullYear().toString() !== yearFilter
      )
        continue;
      if (monthFilter !== "all" && monthKey(t.date) !== monthFilter) continue;
      if (statusFilter === "checked" && !t.checked) continue;
      if (statusFilter === "pending" && t.checked) continue;

      // Search "soft": se non c'è query, score 0 e tutti passano. Se c'è,
      // applichiamo scoreItem (>0 → matcha, 0 → escluso).
      let score = 1;
      if (tokens.length > 0) {
        score = scoreItem(buildFields(t), tokens);
        if (score <= 0) continue;
      }
      scored.push({ tx: t, score });
    }
    // Quando c'è una query, ordiniamo per score decrescente (fra parità =
    // data più recente prima); altrimenti solo per data più recente.
    scored.sort((a, b) => {
      if (tokens.length > 0 && a.score !== b.score) return b.score - a.score;
      return a.tx.date < b.tx.date ? 1 : a.tx.date > b.tx.date ? -1 : 0;
    });
    return scored.map((s) => s.tx);
  }, [
    store.transactions,
    selectedAccountId,
    kindFilter,
    allowedCategoryIds,
    vendorFilter,
    yearFilter,
    monthFilter,
    debouncedSearch,
    statusFilter,
    buildFields,
  ]);

  // Quando c'è una ricerca testuale, mostriamo una lista piatta ordinata per
  // relevance (sennò il group-by-date romperebbe il sort). Senza ricerca,
  // raggruppiamo per data come prima. Usiamo `search` (non debounced) per la
  // UI così il toggle è immediato; il filter applica `debouncedSearch`.
  const isSearching = search.trim().length > 0;

  const totals = React.useMemo(() => {
    const income = filtered
      .filter((t) => t.kind === "income")
      .reduce((s, t) => s + t.amount, 0);
    const expense = filtered
      .filter((t) => t.kind === "expense")
      .reduce((s, t) => s + t.amount, 0);
    return { income, expense, balance: income - expense };
  }, [filtered]);

  // Movimenti totali NELLO SCOPE (conto selezionato): serve a distinguere
  // "X di Y filtrati" da "ce ne sono altri Y - X invisibili".
  const scopeTotal = React.useMemo(() => {
    if (!selectedAccountId) return store.transactions.length;
    return store.transactions.filter((t) => t.accountId === selectedAccountId)
      .length;
  }, [store.transactions, selectedAccountId]);

  // ============================================================================
  // PAGINAZIONE / LAZY-RENDER
  // ============================================================================
  // Per evitare che la pagina lagghi a 1000+ movimenti, NON renderizziamo tutta
  // la lista filtrata in DOM. Mostriamo le prime PAGE_SIZE righe; un bottone
  // "Mostra altri" + Intersection Observer alla base della lista carica le
  // successive PAGE_SIZE in modo incrementale.
  //
  // I totali e i conteggi mostrati in alto restano calcolati su `filtered`
  // INTERA (mille righe in addizione sono <1ms — il problema era il render DOM
  // di mille TransactionRow, non l'aritmetica).
  const PAGE_SIZE = 100;
  const [displayLimit, setDisplayLimit] = React.useState<number>(PAGE_SIZE);

  // Reset del limit quando cambiano filtri / scope / search:
  // sennò se l'utente filtra una categoria con 5 movimenti dopo aver scrollato
  // a 1000, il limit resta 1000 e bool sleep di calcolo inutile.
  React.useEffect(() => {
    setDisplayLimit(PAGE_SIZE);
  }, [
    selectedAccountId,
    kindFilter,
    categoryParentFilter,
    categoryChildFilter,
    vendorFilter,
    yearFilter,
    monthFilter,
    statusFilter,
    debouncedSearch,
  ]);

  // Auto-load via IntersectionObserver: quando la sentinel a fondo lista entra
  // in viewport, incrementiamo il limit. Smooth scrolling senza bottoni.
  const sentinelRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    if (displayLimit >= filtered.length) return; // già mostrato tutto
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setDisplayLimit((n) => Math.min(n + PAGE_SIZE, filtered.length));
        }
      },
      { rootMargin: "400px" } // pre-carica 400px prima del bottom per scroll fluido
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [displayLimit, filtered.length]);

  // Slice lazy-rendered: solo le prime `displayLimit` righe vanno in DOM.
  // memoizzata per non re-allocare ad ogni render anche se filtered è la stessa.
  const visible = React.useMemo(
    () => filtered.slice(0, displayLimit),
    [filtered, displayLimit]
  );

  const grouped = React.useMemo(() => {
    if (isSearching) return [] as Array<[string, Transaction[]]>; // lista piatta in modalità ricerca
    const map = new Map<string, Transaction[]>();
    // Group SOLO le righe lazy-visibili — sennò la Map sarebbe costruita per
    // 10k righe ad ogni render, anche se ne mostriamo 100.
    for (const t of visible) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return Array.from(map.entries()).sort((a, b) =>
      a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0
    );
  }, [visible, isSearching]);

  // Stato per dialog "movimento duplicato" (solo su nuovo inserimento).
  // Quando l'utente prova a salvare un movimento identico a uno esistente,
  // mostriamo la lista delle corrispondenze e chiediamo conferma.
  const [pendingDup, setPendingDup] = React.useState<{
    values: TransactionFormValues;
    matches: Transaction[];
  } | null>(null);

  // Salvataggio effettivo — separato da handleSubmit così possiamo riusarlo
  // sia per il path "nessun duplicato" sia per "utente conferma duplicato".
  const doSaveTransaction = async (values: TransactionFormValues) => {
    try {
      if (editing) {
        await store.updateTransaction({ ...editing, ...values });
        toast.success("Movimento aggiornato");
      } else {
        await store.addTransaction(values);
        toast.success("Movimento aggiunto");
      }
      setOpen(false);
      setEditing(null);
    } catch (e) {
      toast.error("Salvataggio non riuscito", String(e));
    }
  };

  const handleSubmit = async (values: TransactionFormValues) => {
    // Skip duplicate check in edit mode (l'utente sta consciamente modificando
    // un movimento esistente; sennò warninggli per il match con sé stesso).
    if (editing) {
      return doSaveTransaction(values);
    }
    const matches = findDuplicateTransactions(
      {
        date: values.date,
        amount: values.amount,
        accountId: values.accountId,
        categoryId: values.categoryId,
        vendorId: values.vendorId,
        kind: values.kind,
      },
      store.transactions
    );
    if (matches.length > 0) {
      setPendingDup({ values, matches });
      return;
    }
    return doSaveTransaction(values);
  };

  const handleConfirmDuplicate = async () => {
    if (!pendingDup) return;
    const { values } = pendingDup;
    setPendingDup(null);
    await doSaveTransaction(values);
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `Eliminare ${ids.length} movimenti? Operazione irreversibile.`
      )
    )
      return;
    try {
      // Una sola query (chunked a 500 internamente) invece di N round-trip.
      // Su 1000+ movimenti la differenza è ~30s vs ~1s.
      const removed = await store.bulkDeleteTransactions(ids);
      clearSelection();
      toast.success(`${removed} movimenti eliminati`);
    } catch (e) {
      toast.error(
        "Eliminazione bulk fallita",
        String((e as Error)?.message ?? e)
      );
    }
  };

  const handleBulkEdit = async (changes: {
    categoryId?: string | null;
    vendorId?: string;
    accountId?: string;
    checked?: boolean;
  }) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      // bulkUpdateTransactions: una singola UPDATE WHERE id IN (...) invece
      // di N PATCH separati. Auto-denormalizza vendor name dal vendorId.
      const count = await store.bulkUpdateTransactions(ids, changes);
      clearSelection();
      setBulkEditOpen(false);
      toast.success(`${count} movimenti aggiornati`);
    } catch (e) {
      toast.error(
        "Modifica bulk fallita",
        String((e as Error)?.message ?? e)
      );
    }
  };

  return (
    <div>
      <PageHeader
        title="Movimenti"
        description={`Entrate e uscite di "${selectedLabel}", filtrabili per fornitore, categoria, anno, mese e stato.`}
        accountSwitcher={<AccountSwitcher />}
        actions={
          <>
            <Button
              variant="outline"
              size="default"
              onClick={() => {
                setSelectionMode((s) => !s);
                if (selectionMode) setSelectedIds(new Set());
              }}
              title={
                selectionMode
                  ? "Esci dalla modalità selezione"
                  : "Seleziona più movimenti per modifica/eliminazione bulk"
              }
            >
              <CheckSquare className="h-4 w-4" />
              {selectionMode ? "Esci da selezione" : "Seleziona"}
            </Button>
            <Button
              size="default"
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Nuovo movimento
            </Button>
          </>
        }
      />

      {/* BULK ACTION BAR — solo se selezione attiva con almeno 1 elemento */}
      {selectionMode && selectedIds.size > 0 ? (
        <Card className="mb-3 border-primary/40 bg-accent/40 sticky top-2 z-20">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex items-center gap-2 text-sm">
              <CheckSquare className="h-4 w-4 text-primary" />
              <span className="font-medium">
                {selectedIds.size}{" "}
                {selectedIds.size === 1 ? "selezionato" : "selezionati"}
              </span>
              <button
                type="button"
                onClick={() => {
                  // Seleziona tutti i movimenti correntemente filtrati
                  setSelectedIds(new Set(filtered.map((t) => t.id)));
                }}
                className="ml-2 text-xs text-primary hover:underline"
              >
                Seleziona tutti i {filtered.length} filtrati
              </button>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearSelection}
              >
                <X className="h-3.5 w-3.5" />
                Annulla
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBulkEditOpen(true)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Modifica in blocco
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-expense border-expense/40 hover:bg-expense-soft"
                onClick={handleBulkDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Elimina selezionati
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card className="mb-4">
        <CardContent className="p-4 md:p-5">
          {/* RIGA 1 — Search + tipo + checkbox verificati */}
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca: più parole insieme (anche con virgole). Es. 'ale, esselunga aprile'"
                className="pl-9"
              />
            </div>
            <div className="md:col-span-3">
              <Select
                value={kindFilter}
                onValueChange={(v) => setKindFilter(v as KindFilter)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti i tipi</SelectItem>
                  <SelectItem value="income">Solo entrate</SelectItem>
                  <SelectItem value="expense">Solo uscite</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-3">
              {/* Filtro stato verifica tri-state. Click cicla:
                  Tutti → Solo verificati → Solo da verificare → Tutti. */}
              <button
                type="button"
                onClick={() =>
                  setStatusFilter((s) =>
                    s === "all" ? "checked" : s === "checked" ? "pending" : "all"
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-secondary transition-colors"
                title="Click per ciclare: Tutti / Solo verificati / Solo da verificare"
              >
                {statusFilter === "checked" ? (
                  <CheckSquare className="h-4 w-4 text-income" />
                ) : statusFilter === "pending" ? (
                  <Square className="h-4 w-4 text-warn" />
                ) : (
                  <ListChecks className="h-4 w-4 text-muted-foreground" />
                )}
                {statusFilter === "all"
                  ? "Tutti gli stati"
                  : statusFilter === "checked"
                    ? "Solo verificati"
                    : "Solo da verificare"}
              </button>
            </div>
          </div>

          {/* RIGA 2 — Categoria padre + figlia + fornitore */}
          <div className="mt-3 grid gap-3 md:grid-cols-12">
            <div className="md:col-span-4">
              <Select
                value={categoryParentFilter}
                onValueChange={(v) => setCategoryParentFilter(v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Categoria padre" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutte le categorie</SelectItem>
                  {parentCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: c.color ?? "currentColor" }}
                        />
                        {c.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-4">
              <Select
                value={categoryChildFilter}
                onValueChange={setCategoryChildFilter}
                disabled={
                  categoryParentFilter === "all" ||
                  childrenOfSelectedParent.length === 0
                }
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      categoryParentFilter === "all"
                        ? "Sotto-categoria"
                        : childrenOfSelectedParent.length === 0
                          ? "Nessuna sotto-cat."
                          : "Tutte le sotto-cat."
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutte le sotto-cat.</SelectItem>
                  {childrenOfSelectedParent.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: c.color ?? "currentColor" }}
                        />
                        ↳ {c.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-4">
              <Select value={vendorFilter} onValueChange={setVendorFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Fornitore" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti i fornitori</SelectItem>
                  {sortedVendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: v.color ?? "currentColor" }}
                        />
                        {v.name}
                        {v.isSystem ? (
                          <span className="ml-1 text-[10px] text-muted-foreground">
                            (sistema)
                          </span>
                        ) : null}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* RIGA 3 — Anno + Mese */}
          <div className="mt-3 grid gap-3 md:grid-cols-12">
            <div className="md:col-span-4">
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Anno" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti gli anni</SelectItem>
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-4">
              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Mese" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti i mesi</SelectItem>
                  {months.map((m) => {
                    const [y, mm] = m.split("-");
                    return (
                      <SelectItem key={m} value={m}>
                        {MONTHS_IT[Number(mm) - 1]} {y}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge variant="income">
              Entrate {formatMoney(totals.income)}
            </Badge>
            <Badge variant="expense">
              Uscite {formatMoney(totals.expense)}
            </Badge>
            <Badge variant={totals.balance >= 0 ? "income" : "expense"}>
              Saldo {formatMoney(totals.balance)}
            </Badge>
            <Badge variant="outline">
              {filtered.length} di {scopeTotal}
              {selectedAccountId ? " nel conto" : " complessivi"}
            </Badge>
          </div>

          {/* Avviso quando ci sono movimenti nello scope (conto selezionato)
              che NON sono visibili perché nascosti dai filtri attivi. Risolve
              il bug "ho eliminato i movimenti ma la dashboard ne mostra
              ancora": prima il filtro stato binario nascondeva i verificati
              senza che fosse evidente. */}
          {filtered.length < scopeTotal ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-warn-soft/60 border border-warn/30 px-3 py-2 text-xs">
              <AlertTriangle className="h-4 w-4 text-warn shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium text-foreground">
                  {scopeTotal - filtered.length} movimenti nascosti dai filtri.
                </p>
                <p className="text-muted-foreground mt-0.5">
                  Se vuoi vederli o eliminarli tutti, resetta i filtri.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setKindFilter("all");
                  setCategoryParentFilter("all");
                  setCategoryChildFilter("all");
                  setVendorFilter("all");
                  setYearFilter("all");
                  setMonthFilter("all");
                  setStatusFilter("all");
                }}
                className="rounded-lg border border-warn/40 bg-card px-2 py-1 text-xs font-medium hover:bg-warn-soft transition-colors shrink-0"
              >
                Reset filtri
              </button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-2 md:p-3">
          {filtered.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title="Nessun movimento corrispondente"
              description={
                isSearching
                  ? "Prova ad allargare la ricerca o a togliere virgole/spazi."
                  : "Prova a modificare i filtri oppure aggiungi un nuovo movimento."
              }
              action={{
                label: "Nuovo movimento",
                onClick: () => {
                  setEditing(null);
                  setOpen(true);
                },
              }}
              className="m-2"
            />
          ) : isSearching ? (
            // ====== Modalità RICERCA: lista piatta ordinata per relevance ======
            <div className="divide-y divide-border/60">
              <div className="px-3 py-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                Ordinati per somiglianza alla ricerca · {filtered.length}{" "}
                risultati
                {displayLimit < filtered.length ? (
                  <span> · mostrati i primi {visible.length}</span>
                ) : null}
              </div>
              {visible.map((t) => {
                const cat = categoryById.get(t.categoryId ?? "");
                const parent = cat?.parentId
                  ? categoryById.get(cat.parentId)
                  : undefined;
                return (
                  <TransactionRow
                    key={t.id}
                    transaction={t}
                    category={cat ?? undefined}
                    parentCategory={parent}
                    account={accountById.get(t.accountId)}
                    onToggle={() => store.toggleCheck(t.id)}
                    selectable={selectionMode}
                    selected={selectedIds.has(t.id)}
                    onToggleSelect={() => toggleSelect(t.id)}
                    onEdit={() => {
                      setEditing(t);
                      setOpen(true);
                    }}
                    onDelete={async () => {
                      if (
                        window.confirm(
                          `Eliminare il movimento "${t.vendor || "senza fornitore"}"?`
                        )
                      ) {
                        await store.deleteTransaction(t.id);
                        toast.success("Movimento eliminato");
                      }
                    }}
                  />
                );
              })}
              <LoadMoreSentinel
                ref={sentinelRef}
                shown={visible.length}
                total={filtered.length}
                onLoadAll={() => setDisplayLimit(filtered.length)}
              />
            </div>
          ) : (
            // ====== Modalità STANDARD: raggruppato per data ======
            <div className="divide-y divide-border/60">
              {grouped.map(([date, items]) => (
                <div key={date} className="py-2">
                  <div className="flex items-center justify-between px-3 py-1.5">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      {formatDate(date, { weekday: "short" })}
                    </p>
                    <p className="font-numeric text-xs text-muted-foreground">
                      {formatMoney(
                        items.reduce(
                          (s, t) =>
                            s + (t.kind === "income" ? t.amount : -t.amount),
                          0
                        )
                      )}
                    </p>
                  </div>
                  {items.map((t) => {
                    const cat = categoryById.get(t.categoryId ?? "");
                    const parent = cat?.parentId
                      ? categoryById.get(cat.parentId)
                      : undefined;
                    return (
                      <TransactionRow
                        key={t.id}
                        transaction={t}
                        category={cat ?? undefined}
                        parentCategory={parent}
                        account={accountById.get(t.accountId)}
                        onToggle={() => store.toggleCheck(t.id)}
                        selectable={selectionMode}
                        selected={selectedIds.has(t.id)}
                        onToggleSelect={() => toggleSelect(t.id)}
                        onEdit={() => {
                          setEditing(t);
                          setOpen(true);
                        }}
                        onDelete={async () => {
                          if (
                            window.confirm(
                              `Eliminare il movimento "${t.vendor || "senza fornitore"}"?`
                            )
                          ) {
                            await store.deleteTransaction(t.id);
                            toast.success("Movimento eliminato");
                          }
                        }}
                      />
                    );
                  })}
                </div>
              ))}
              <LoadMoreSentinel
                ref={sentinelRef}
                shown={visible.length}
                total={filtered.length}
                onLoadAll={() => setDisplayLimit(filtered.length)}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* DIALOG di modifica bulk */}
      <BulkEditDialog
        open={bulkEditOpen}
        onOpenChange={setBulkEditOpen}
        count={selectedIds.size}
        accounts={accounts}
        categories={store.categories}
        vendors={store.vendors}
        onApply={handleBulkEdit}
      />

      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setEditing(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Modifica movimento" : "Nuovo movimento"}
            </DialogTitle>
            <DialogDescription>
              Compila i campi qui sotto. Puoi spuntare la verifica una volta
              riconciliato il movimento.
            </DialogDescription>
          </DialogHeader>
          <TransactionForm
            initial={editing ?? undefined}
            categories={store.categories}
            accounts={accounts}
            vendors={store.vendors}
            defaultAccountId={
              selectedAccountId ?? accounts[0]?.id ?? store.defaultAccountId()
            }
            onSubmit={handleSubmit}
            onCreateCategory={async (input) => {
              try {
                const created = await store.addCategory(input);
                toast.success(
                  "Categoria creata",
                  `"${created.name}" aggiunta e selezionata.`
                );
                return created;
              } catch (err) {
                console.error("Creazione categoria fallita:", err);
                const msg = (err as Error)?.message ?? String(err);
                if (isSchemaMissingError(err)) {
                  toast.error(
                    "Schema Supabase da aggiornare",
                    "Copio lo SQL fix e apro la SQL Editor: tu fai Cmd+V → Run.",
                    {
                      label: "Copia SQL e apri Supabase",
                      onClick: async () => {
                        const { copied } = await applySchemaFix();
                        toast.info(
                          copied
                            ? "SQL copiato negli appunti"
                            : "SQL Editor aperta",
                          copied
                            ? "Sulla tab di Supabase: Cmd+V e Run."
                            : "Copia manualmente lo SQL se serve."
                        );
                      },
                    }
                  );
                } else {
                  toast.error("Creazione categoria fallita", msg);
                }
                throw err;
              }
            }}
            onCreateVendor={async (input) => {
              try {
                const created = await store.addVendor(input);
                toast.success(
                  "Fornitore creato",
                  `"${created.name}" aggiunto e selezionato.`
                );
                return created;
              } catch (err) {
                console.error("Creazione fornitore fallita:", err);
                const msg = (err as Error)?.message ?? String(err);
                if (isSchemaMissingError(err)) {
                  toast.error(
                    "Schema Supabase da aggiornare",
                    "Manca la tabella vendors. Copio lo SQL e apro la SQL Editor.",
                    {
                      label: "Copia SQL e apri Supabase",
                      onClick: async () => {
                        const { copied } = await applySchemaFix();
                        toast.info(
                          copied
                            ? "SQL copiato negli appunti"
                            : "SQL Editor aperta",
                          copied
                            ? "Sulla tab di Supabase: Cmd+V e Run."
                            : "Copia manualmente lo SQL se serve."
                        );
                      },
                    }
                  );
                } else {
                  toast.error("Creazione fornitore fallita", msg);
                }
                throw err;
              }
            }}
            onCancel={() => {
              setOpen(false);
              setEditing(null);
            }}
            submitLabel={editing ? "Aggiorna" : "Aggiungi"}
          />
        </DialogContent>
      </Dialog>

      {/* Dialog conferma duplicato (nuovo movimento) */}
      <Dialog
        open={!!pendingDup}
        onOpenChange={(o) => {
          if (!o) setPendingDup(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Movimento identico già presente
            </DialogTitle>
            <DialogDescription>
              Esiste già {pendingDup?.matches.length === 1 ? "un movimento" : `${pendingDup?.matches.length} movimenti`} con stessa data, importo, conto, categoria e fornitore. Vuoi aggiungerlo comunque?
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[40vh] overflow-y-auto rounded-lg border border-border/60 divide-y divide-border/40 text-xs">
            {pendingDup?.matches.map((t) => {
              const cat = t.categoryId
                ? store.categories.find((c) => c.id === t.categoryId)
                : null;
              const parent = cat?.parentId
                ? store.categories.find((c) => c.id === cat.parentId)
                : null;
              const catLabel = cat
                ? parent
                  ? `${parent.name} > ${cat.name}`
                  : cat.name
                : "Senza categoria";
              const ven = t.vendorId
                ? store.vendors.find((v) => v.id === t.vendorId)
                : null;
              const acc = store.accounts.find((a) => a.id === t.accountId);
              return (
                <div key={t.id} className="px-3 py-2 font-numeric">
                  {describeTransaction(
                    t,
                    ven?.name,
                    catLabel,
                    acc?.name
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setPendingDup(null)}
            >
              Annulla, non aggiungere
            </Button>
            <Button onClick={handleConfirmDuplicate}>
              Aggiungi comunque
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// =============================================================================
// BulkEditDialog — modifica in blocco di N movimenti selezionati
// =============================================================================
// Permette di cambiare contemporaneamente: categoria, fornitore, conto, stato
// "verificato". Solo i campi cambiati vengono propagati: campi lasciati su
// "Non modificare" mantengono il valore originale di ciascun movimento.
// =============================================================================

const NO_CHANGE = "__nochange__";
const SET_NO_CATEGORY = "__nocat__";

function BulkEditDialog({
  open,
  onOpenChange,
  count,
  accounts,
  categories,
  vendors,
  onApply,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  count: number;
  accounts: ReturnType<typeof useStore>["accounts"];
  categories: ReturnType<typeof useStore>["categories"];
  vendors: ReturnType<typeof useStore>["vendors"];
  onApply: (changes: {
    categoryId?: string | null;
    vendorId?: string;
    accountId?: string;
    checked?: boolean;
  }) => Promise<void>;
}) {
  const [categoryId, setCategoryId] = React.useState<string>(NO_CHANGE);
  const [vendorId, setVendorId] = React.useState<string>(NO_CHANGE);
  const [accountId, setAccountId] = React.useState<string>(NO_CHANGE);
  const [checked, setChecked] = React.useState<string>(NO_CHANGE);

  // Reset quando si apre/chiude
  React.useEffect(() => {
    if (open) {
      setCategoryId(NO_CHANGE);
      setVendorId(NO_CHANGE);
      setAccountId(NO_CHANGE);
      setChecked(NO_CHANGE);
    }
  }, [open]);

  const sortedVendors = React.useMemo(() => {
    const list = vendors.slice();
    list.sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [vendors]);

  const groupedCategories = React.useMemo(() => {
    const tops = categories.filter((c) => !c.parentId);
    const result: Array<{ category: Category; depth: number }> = [];
    for (const top of tops) {
      result.push({ category: top, depth: 0 });
      const children = categories.filter((c) => c.parentId === top.id);
      for (const child of children) result.push({ category: child, depth: 1 });
    }
    return result;
  }, [categories]);

  const handleApply = async () => {
    const changes: Parameters<typeof onApply>[0] = {};
    if (categoryId !== NO_CHANGE) {
      changes.categoryId = categoryId === SET_NO_CATEGORY ? null : categoryId;
    }
    if (vendorId !== NO_CHANGE) changes.vendorId = vendorId;
    if (accountId !== NO_CHANGE) changes.accountId = accountId;
    if (checked !== NO_CHANGE) changes.checked = checked === "true";
    await onApply(changes);
  };

  const hasChanges =
    categoryId !== NO_CHANGE ||
    vendorId !== NO_CHANGE ||
    accountId !== NO_CHANGE ||
    checked !== NO_CHANGE;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Modifica {count} movimenti in blocco</DialogTitle>
          <DialogDescription>
            Lascia &quot;Non modificare&quot; per non toccare un campo. I campi
            selezionati verranno applicati a TUTTI i movimenti scelti.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium mb-1.5">Categoria</p>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>— Non modificare —</SelectItem>
                <SelectItem value={SET_NO_CATEGORY}>
                  (Senza categoria)
                </SelectItem>
                {groupedCategories.map(({ category: c, depth }) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span
                      className="flex items-center gap-2"
                      style={{ paddingLeft: depth * 14 }}
                    >
                      {depth > 0 ? (
                        <span className="text-muted-foreground text-xs">↳</span>
                      ) : null}
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: c.color ?? "currentColor" }}
                      />
                      {c.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-xs font-medium mb-1.5">Fornitore</p>
            <Select value={vendorId} onValueChange={setVendorId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>— Non modificare —</SelectItem>
                {sortedVendors.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: v.color ?? "currentColor" }}
                      />
                      {v.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-xs font-medium mb-1.5">Conto</p>
            <Select value={accountId} onValueChange={setAccountId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>— Non modificare —</SelectItem>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: a.color }}
                      />
                      {a.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-xs font-medium mb-1.5">Stato verificato</p>
            <Select value={checked} onValueChange={setChecked}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>— Non modificare —</SelectItem>
                <SelectItem value="true">Marca come verificato</SelectItem>
                <SelectItem value="false">Marca come da verificare</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleApply} disabled={!hasChanges}>
            Applica a {count} movimenti
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// =============================================================================
// LoadMoreSentinel — div invisibile in fondo alla lista che funge da "trigger"
// per l'IntersectionObserver del genitore. Quando entra in viewport, il
// genitore aumenta `displayLimit`. Mostra anche uno stato "X di Y caricati"
// + bottone "Mostra tutto" per chi vuole vedere tutto subito (es. ricerca).
// =============================================================================
const LoadMoreSentinel = React.forwardRef<
  HTMLDivElement,
  { shown: number; total: number; onLoadAll: () => void }
>(function LoadMoreSentinel({ shown, total, onLoadAll }, ref) {
  if (shown >= total) {
    return (
      <div className="px-3 py-3 text-center text-[11px] text-muted-foreground">
        Fine elenco · {total} {total === 1 ? "movimento" : "movimenti"}
      </div>
    );
  }
  return (
    <div
      ref={ref}
      className="flex flex-col items-center gap-2 px-3 py-4 text-xs text-muted-foreground"
    >
      <span>
        Caricati {shown} di {total}. Continua a scorrere per vedere altri…
      </span>
      <button
        type="button"
        onClick={onLoadAll}
        className="rounded-lg border border-input bg-card px-3 py-1.5 hover:bg-secondary transition-colors"
      >
        Mostra tutti i {total}
      </button>
    </div>
  );
});
