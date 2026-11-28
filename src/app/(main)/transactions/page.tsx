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
  SlidersHorizontal,
  FilterX,
  AlertTriangle,
  CalendarClock,
  FileDown,
  Repeat,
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecurringSeriesList } from "@/components/transactions/recurring-series-list";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionRow } from "@/components/transactions/transaction-row";
import { pickColor } from "@/components/charts/colors";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { BulkEditDialog } from "@/components/transactions/bulk-edit-dialog";
import {
  findDuplicateTransactions,
  describeTransaction,
} from "@/lib/duplicates";
import type { TransactionFormValues } from "@/components/transactions/transaction-form";
import { takePrefilledExpense } from "@/components/native/siri-inbox-handler";
import { v4 as uuid } from "uuid";
import {
  useBulkEditLists,
  useNewTransaction,
  useScopedStore,
  useSharedScope,
} from "@/lib/groups/scope-context";
import { useStore } from "@/lib/store";
import { PersonSwitcher } from "@/components/sharing/person-switcher";
import { useAccount } from "@/lib/account-context";
import { useToast } from "@/components/ui/toaster";
import { exportTransactions } from "@/lib/export";
import { isPending } from "@/lib/analytics";
import { getSystemVendorId, localizedVendorName } from "@/lib/seed";
import { FilterCombobox, type ComboOption } from "@/components/transactions/filter-combobox";
import { byName, errorMessage, formatDate, formatMoney, monthKey, monthName, yearKey } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import type { RecurrenceFrequency } from "@/lib/recurrence";
import type { Category, Transaction, TransactionKind } from "@/lib/types";
import { useQuickCreate } from "@/components/transactions/use-quick-create";
import { BackToTop } from "@/components/ui/back-to-top";
import {
  tokenizeQuery,
  scoreItem,
  parsePriceQuery,
  sameAmount,
  type FieldEntry,
} from "@/lib/search";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import {
  transactionsDefault,
  useTransactionsUIState,
} from "@/lib/ui-state-context";
import { askConfirm } from "@/components/ui/confirm";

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
  // Store SCOPED ([I miei | <nome> | Insieme]): gli array cambiano con lo
  // scope; negli scope condivisi le azioni di scrittura sono gated sotto.
  const store = useScopedStore();
  const mineScope = store.scope === "mine";
  // Il modulo lavora sempre sui dati MIEI (più i conti condivisi modificabili,
  // che aggiunge da sé): con quelli dello scope, guardando un altro membro, si
  // potevano scegliere i suoi conti in sola lettura e le sue categorie per un
  // movimento mio.
  const mine = useStore();
  const newTx = useNewTransaction();
  const shareCtx = useSharedScope();
  const { selectedAccountId, selectedLabel, accounts } = useAccount();
  const toast = useToast();
  const params = useSearchParams();
  const t = useT();
  const { onCreateCategory, onCreateVendor } = useQuickCreate();

  const [open, setOpen] = React.useState(params.get("new") === "1");
  const [editing, setEditing] = React.useState<Transaction | null>(null);
  /** Il modulo già compilato che arriva da Siri («aggiungi 12 euro bar»).
   *  Siri non può scrivere il movimento da sé — l'importo va cifrato con la
   *  chiave del conto, che vive nell'app — quindi porta qui i due valori e la
   *  scrittura avviene per la strada normale. */
  const [prefill, setPrefill] =
    React.useState<Partial<TransactionFormValues> | null>(null);

  // ⚠️ La dipendenza è l'INTERA query, non il solo `new`. Con l'app già aperta
  // su questa pagina la scorciatoia rimanda allo stesso indirizzo: se si
  // guardasse solo `new`, il valore sarebbe già "1", l'effetto non ripartirebbe
  // e dettare una spesa non aprirebbe niente. La scorciatoia aggiunge un
  // `siri=<istante>` che rende la query diversa a ogni giro.
  const query = params.toString();
  React.useEffect(() => {
    if (params.get("new") !== "1") return;
    const dictated = takePrefilledExpense();
    if (dictated) {
      // Il fornitore dettato si cerca fra quelli che esistono già: è quasi
      // sempre uno che si usa di continuo ("bar", "esselunga"). Se non lo si
      // riconosce NON si butta via — finisce nelle note, dove l'utente lo vede
      // e decide. Perderlo in silenzio sarebbe il peggiore dei tre esiti.
      const match = dictated.vendor
        ? mine.vendors.find(
            (v) => v.name.toLowerCase() === dictated.vendor.toLowerCase()
          )
        : undefined;
      setPrefill({
        kind: "expense",
        amount: dictated.amount,
        ...(match
          ? { vendorId: match.id, vendor: match.name }
          : dictated.vendor
            ? { notes: dictated.vendor }
            : {}),
      });
    }
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);
  /** Lista movimenti oppure serie ricorrenti (linguette in cima). */
  const [view, setView] = React.useState<"list" | "recurring">("list");

  // Filtri/search persistiti via UIStateContext: andando in dashboard e
  // tornando in /transactions, la ricerca + i filtri sono mantenuti.
  const [txUI, setTxUI] = useTransactionsUIState();

  // Arrivo da Fornitori o Categorie («Vedi i movimenti»): `?vendor=<id>` o
  // `?category=<id>` aprono l'elenco già filtrato, invece di una seconda
  // schermata che rifarebbe ricerca, modifica ed eliminazione da capo.
  // ⚠️ Si applica UNA volta per id, non a ogni render: sennò l'utente non
  // potrebbe più cambiare il filtro finché resta su questa pagina.
  // ⚠️ Gli ALTRI filtri si azzerano: restano in memoria fra una pagina e
  // l'altra, e un mese o una ricerca di prima nasconderebbero una parte dei
  // movimenti che si è chiesto di vedere.
  const vendorParam = params.get("vendor");
  const vendorApplicato = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!vendorParam || vendorApplicato.current === vendorParam) return;
    vendorApplicato.current = vendorParam;
    setTxUI(() => ({ ...transactionsDefault, vendorFilter: vendorParam }));
  }, [vendorParam, setTxUI]);
  const categoryParam = params.get("category");
  const search = txUI.search;
  const setSearch = React.useCallback(
    (v: string) => setTxUI((s) => ({ ...s, search: v })),
    [setTxUI]
  );
  const kindFilter = txUI.kindFilter;
  const setKindFilter = React.useCallback(
    (v: KindFilter) => setTxUI((s) => ({ ...s, kindFilter: v })),
    [setTxUI]
  );
  // Categorie: gestiamo PADRI e FIGLIE come due Select separati. categoryParentFilter
  // è "all" oppure un parent.id (top-level) — categoryChildFilter è "all" o
  // un child.id, abilitato solo quando categoryParentFilter è impostato.
  const categoryParentFilter = txUI.categoryParentFilter as CategoryFilterValue;
  const setCategoryParentFilter = React.useCallback(
    (v: CategoryFilterValue) =>
      setTxUI((s) => ({ ...s, categoryParentFilter: v })),
    [setTxUI]
  );
  const categoryChildFilter = txUI.categoryChildFilter as CategoryFilterValue;
  const setCategoryChildFilter = React.useCallback(
    (v: CategoryFilterValue) =>
      setTxUI((s) => ({ ...s, categoryChildFilter: v })),
    [setTxUI]
  );
  const vendorFilter = txUI.vendorFilter;
  const setVendorFilter = React.useCallback(
    (v: string) => setTxUI((s) => ({ ...s, vendorFilter: v })),
    [setTxUI]
  );
  const yearFilter = txUI.yearFilter;
  const setYearFilter = React.useCallback(
    (v: string) => setTxUI((s) => ({ ...s, yearFilter: v })),
    [setTxUI]
  );
  const monthFilter = txUI.monthFilter;
  const setMonthFilter = React.useCallback(
    (v: string) => setTxUI((s) => ({ ...s, monthFilter: v })),
    [setTxUI]
  );
  // Filtri anno/mese a cascata: scegliere un mese blocca l'anno su quello del
  // mese; cambiare anno azzera il mese se apparteneva a un altro anno.
  const onYearFilterChange = React.useCallback(
    (v: string) =>
      setTxUI((s) => {
        const keepMonth =
          v === "all" ||
          s.monthFilter === "all" ||
          s.monthFilter.startsWith(`${v}-`);
        return { ...s, yearFilter: v, monthFilter: keepMonth ? s.monthFilter : "all" };
      }),
    [setTxUI]
  );
  const onMonthFilterChange = React.useCallback(
    (v: string) =>
      setTxUI((s) =>
        v === "all"
          ? { ...s, monthFilter: "all" }
          : { ...s, monthFilter: v, yearFilter: v.slice(0, 4) }
      ),
    [setTxUI]
  );
  const statusFilter = txUI.statusFilter;
  const setStatusFilter = React.useCallback(
    (v: "all" | "checked" | "pending") =>
      setTxUI((s) => ({ ...s, statusFilter: v })),
    [setTxUI]
  );
  const plannedFilter = txUI.plannedFilter;
  const setPlannedFilter = React.useCallback(
    (v: "all" | "hide") => setTxUI((s) => ({ ...s, plannedFilter: v })),
    [setTxUI]
  );

  // Debounced search: il filter (con tokenize + scoreItem fuzzy) costa ~50ms
  // per ogni keystroke su 5k+ righe. Senza debounce, scrivere "esselunga"
  // farebbe partire 9 filter in cascata mentre l'utente sta ancora typing.
  // Aspetto 180ms di inattività prima di applicare la query al filtro.
  const [debouncedSearch, setDebouncedSearch] = React.useState(search);
  React.useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 180);
    return () => clearTimeout(id);
  }, [search]);

  // Multi-select per bulk actions
  const [selectionMode, setSelectionMode] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);
  // Si seleziona ciò che si può modificare: tutto fra i miei, le righe dei conti
  // con permesso di modifica guardando un altro membro. Senza nessuna riga
  // modificabile il bottone non serve, come «Nuovo movimento».
  const canSelect = mineScope || store.transactions.some((tx) => store.canEditTx(tx));
  // Gli elenchi della modifica in blocco dipendono da DI CHI sono le righe.
  const bulkLists = useBulkEditLists(
    store.transactions.filter((tx) => selectedIds.has(tx.id)).map((tx) => tx.accountId)
  );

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

  // Cambiando persona la selezione si svuota: le righe scelte appartengono a
  // un altro elenco, e un «Elimina selezionati» agirebbe su righe che non si
  // vedono più.
  React.useEffect(() => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  }, [store.scope]);

  // ESC esce dalla selezione. Attivo solo quando c'è una selezione e non c'è un
  // dialog aperto (in tal caso ESC deve chiudere quello, non svuotare la lista).
  React.useEffect(() => {
    if (!selectionMode && selectedIds.size === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector('[data-state="open"][role="dialog"]')) return;
      setSelectedIds(new Set());
      setSelectionMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectionMode, selectedIds.size]);

  React.useEffect(() => {
    if (params.get("new") === "1") setOpen(true);
  }, [params]);

  // Liste opzioni per i selettori
  const months = React.useMemo(() => {
    const set = new Set<string>();
    store.transactions.forEach((t) => {
      const mk = monthKey(t.date);
      // Se è selezionato un anno, mostra solo i mesi di quell'anno.
      if (yearFilter !== "all" && !mk.startsWith(`${yearFilter}-`)) return;
      set.add(mk);
    });
    return Array.from(set).sort().reverse();
  }, [store.transactions, yearFilter]);

  const years = React.useMemo(() => {
    const set = new Set<number>();
    store.transactions.forEach((t) =>
      // yearKey: TZ-safe (new Date("yyyy-mm-dd") è UTC → anno sbagliato in UTC−)
      set.add(Number(yearKey(t.date)))
    );
    // Sempre presente l'anno corrente, anche se DB vuoto
    set.add(new Date().getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [store.transactions]);

  const parentCategories = React.useMemo(
    () => store.categories.filter((c) => !c.parentId).sort(byName),
    [store.categories]
  );

  const childrenOfSelectedParent = React.useMemo<Category[]>(() => {
    if (categoryParentFilter === "all") return [];
    return store.categories.filter((c) => c.parentId === categoryParentFilter).sort(byName);
  }, [store.categories, categoryParentFilter]);

  // Quando il padre cambia, resetto la figlia (sennò resta "appesa" su un id
  // di un padre diverso che non c'entra più). Eccezione: se la figlia è stata
  // scelta INSIEME al padre (ricerca di una sottocategoria nel combobox), il
  // ref la protegge dal reset di quello stesso cambio-padre.
  const childPickedWithParentRef = React.useRef(false);
  React.useEffect(() => {
    if (childPickedWithParentRef.current) {
      childPickedWithParentRef.current = false;
      return;
    }
    setCategoryChildFilter("all");
    // setter stabile (useCallback su setter useState): dep inerte, zitta il lint.
  }, [categoryParentFilter, setCategoryChildFilter]);

  // Opzioni del filtro categoria DIGITABILE: padri e sottocategorie insieme
  // (si cerca anche "Supermercato" direttamente); la sottocategoria mostra il
  // percorso "Padre ↳ Figlia".
  const sortedCategories = React.useMemo(
    () => store.categories.slice().sort(byName),
    [store.categories]
  );
  const categoryFilterOptions = React.useMemo<ComboOption[]>(() => {
    const out: ComboOption[] = [];
    for (const p of parentCategories) {
      out.push({
        value: p.id,
        label: p.name,
        color: pickColor(p.id, p.color ?? undefined),
      });
      for (const c of sortedCategories) {
        if (c.parentId !== p.id) continue;
        out.push({
          value: c.id,
          label: `${p.name} ↳ ${c.name}`,
          color: pickColor(c.id, c.color ?? undefined),
        });
      }
    }
    return out;
  }, [parentCategories, sortedCategories]);

  // Selezione dal combobox categoria: un padre imposta il padre (la figlia si
  // azzera via effetto); una SOTTOCATEGORIA imposta padre+figlia in un colpo.
  const pickCategoryFilter = React.useCallback(
    (id: string) => {
      if (id === "all") {
        setCategoryParentFilter("all");
        return;
      }
      const cat = store.categories.find((c) => c.id === id);
      if (!cat) return;
      if (!cat.parentId) {
        setCategoryParentFilter(cat.id);
        return;
      }
      if (categoryParentFilter !== cat.parentId) {
        childPickedWithParentRef.current = true;
      }
      setCategoryParentFilter(cat.parentId);
      setCategoryChildFilter(cat.id);
    },
    [store.categories, categoryParentFilter, setCategoryParentFilter, setCategoryChildFilter]
  );

  // `?category=<id>` (vedi sopra). Dichiarato DOPO l'effetto che azzera la
  // sottocategoria al cambio di padre: su una sottocategoria quell'effetto
  // deve girare prima, sennò cancellerebbe la scelta appena fatta. Aspetta
  // che le categorie siano caricate: aperto a freddo, lo store arriva dopo.
  const categoriaApplicata = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!categoryParam || categoriaApplicata.current === categoryParam) return;
    if (!store.categories.some((c) => c.id === categoryParam)) return;
    categoriaApplicata.current = categoryParam;
    setTxUI(() => ({ ...transactionsDefault }));
    pickCategoryFilter(categoryParam);
  }, [categoryParam, store.categories, setTxUI, pickCategoryFilter]);

  // Etichetta a combobox chiuso: percorso completo se c'è la sottocategoria.
  const categoryFilterLabel = React.useMemo(() => {
    if (categoryParentFilter === "all") return t("tx.allCategories");
    const parent = store.categories.find((c) => c.id === categoryParentFilter);
    if (!parent) return t("tx.allCategories");
    if (categoryChildFilter !== "all") {
      const child = store.categories.find((c) => c.id === categoryChildFilter);
      if (child) return `${parent.name} ↳ ${child.name}`;
    }
    return parent.name;
  }, [categoryParentFilter, categoryChildFilter, store.categories, t]);

  const sortedVendors = React.useMemo(() => {
    const list = store.vendors.slice();
    list.sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return byName(a, b);
    });
    return list;
  }, [store.vendors]);

  const systemVendorId = React.useMemo(
    () => getSystemVendorId(store.vendors),
    [store.vendors]
  );

  // Opzioni del filtro fornitore DIGITABILE — "Sconosciuto" incluso.
  const vendorFilterOptions = React.useMemo<ComboOption[]>(
    () =>
      sortedVendors.map((v) => ({
        value: v.id,
        label: localizedVendorName(v.name),
        sublabel: v.isSystem ? `(${t("vendors.system")})` : undefined,
        color: pickColor(v.id, v.color ?? undefined),
      })),
    [sortedVendors, t]
  );

  const vendorFilterLabel = React.useMemo(() => {
    if (vendorFilter === "all") return t("tx.allVendors");
    const v = store.vendors.find((x) => x.id === vendorFilter);
    return v ? localizedVendorName(v.name) : t("tx.allVendors");
  }, [vendorFilter, store.vendors, t]);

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
        {
          text: t.kind === "income" ? "entrata income" : "uscita expense",
          weight: 0.7,
        },
      ];
    },
    [accountById, categoryById]
  );

  // Filtro + ranking. tokenizeQuery() tollera virgole/punti/apostrofi (li
  // converte in spazi) così la query "ale, esselunga" diventa ["ale",
  // "esselunga"] senza buchi. scoreItem() applica fuzzy matching (Levenshtein
  // ratio) con AND tra token, OR tra campi.
  const filtered = React.useMemo(() => {
    // Se la query è un prezzo puro → match ESATTO sull'importo (niente fuzzy);
    // altrimenti ricerca testuale/fuzzy normale.
    const priceQuery = parsePriceQuery(debouncedSearch);
    const tokens = priceQuery != null ? [] : tokenizeQuery(debouncedSearch);
    const scored: Array<{ tx: Transaction; score: number }> = [];
    for (const t of store.transactions) {
      // Filtri "hard": account, kind, categoria, vendor, anno, mese, stato.
      if (selectedAccountId && t.accountId !== selectedAccountId) continue;
      if (kindFilter !== "all" && t.kind !== kindFilter) continue;
      if (allowedCategoryIds) {
        if (!t.categoryId || !allowedCategoryIds.has(t.categoryId)) continue;
      }
      if (vendorFilter !== "all" && t.vendorId !== vendorFilter) {
        // "Sconosciuto" copre anche i movimenti SENZA fornitore (vendorId null,
        // es. import storici) — prima sparivano da questo filtro. I movimenti
        // di cassa investimento restano fuori: senza fornitore per scelta.
        const nullMatchesSystem =
          vendorFilter === systemVendorId &&
          t.vendorId == null &&
          !t.investmentTxId;
        if (!nullMatchesSystem) continue;
      }
      if (yearFilter !== "all" && yearKey(t.date) !== yearFilter) continue;
      if (monthFilter !== "all" && monthKey(t.date) !== monthFilter) continue;
      if (statusFilter === "checked" && !t.checked) continue;
      if (statusFilter === "pending" && t.checked) continue;
      if (plannedFilter === "hide" && isPending(t)) continue;
      // Ricerca per prezzo: solo l'importo ESATTO passa.
      if (priceQuery != null && !sameAmount(t.amount, priceQuery)) continue;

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
    systemVendorId,
    yearFilter,
    monthFilter,
    debouncedSearch,
    statusFilter,
    plannedFilter,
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
  // VIRTUALIZAZIONE (windowed rendering)
  // ============================================================================
  // Vogliamo che la pagina non lagghi anche a 10k+ movimenti caricati, e che
  // SOLO le righe nella viewport (+ piccolo buffer) siano effettivamente
  // montate nel DOM. Tutto il resto è "calcolato" (occupa altezza fittizia)
  // ma non rendered. Quando scrolli su/giù, le righe lontane vengono unmount
  // e quelle nuove mount.
  //
  // Implementazione: appiattiamo `filtered` (e i suoi header data quando NON
  // siamo in modalità ricerca) in un unico array `flatItems`, poi lasciamo che
  // useWindowVirtualizer di @tanstack/react-virtual decida quali render.
  type FlatItem =
    | { kind: "header"; date: string; sum: number; key: string }
    | { kind: "row"; transaction: Transaction; key: string };

  const flatItems = React.useMemo<FlatItem[]>(() => {
    if (isSearching) {
      // Modalità ricerca: lista piatta ordinata per relevance, niente header.
      return filtered.map((t) => ({
        kind: "row",
        transaction: t,
        key: t.id,
      }));
    }
    // Modalità standard: header per data + righe.
    const out: FlatItem[] = [];
    let currentDate = "";
    let currentSum = 0;
    let headerIdx = -1;
    for (const t of filtered) {
      if (t.date !== currentDate) {
        // chiudo il precedente header settandone la somma
        if (headerIdx >= 0) {
          (out[headerIdx] as Extract<FlatItem, { kind: "header" }>).sum =
            currentSum;
        }
        currentDate = t.date;
        currentSum = 0;
        headerIdx = out.length;
        out.push({
          kind: "header",
          date: t.date,
          sum: 0,
          key: `__h__${t.date}`,
        });
      }
      currentSum += t.kind === "income" ? t.amount : -t.amount;
      out.push({ kind: "row", transaction: t, key: t.id });
    }
    if (headerIdx >= 0) {
      (out[headerIdx] as Extract<FlatItem, { kind: "header" }>).sum =
        currentSum;
    }
    return out;
  }, [filtered, isSearching]);

  // Parent ref per misurare l'offset top del container scrollabile rispetto
  // alla pagina. La virtualizzazione usa il window scroll (l'app scrolla a
  // livello di body, non di un contenitore). scrollMargin = offsetTop del
  // contenitore così il virtualizer sa dove "iniziano" gli items nella
  // pagina e calcola correttamente quali sono visibili.
  const listParentRef = React.useRef<HTMLDivElement | null>(null);
  const [scrollMargin, setScrollMargin] = React.useState(0);
  React.useEffect(() => {
    if (!listParentRef.current) return;
    const update = () => {
      const rect = listParentRef.current?.getBoundingClientRect();
      if (rect) {
        // top assoluto rispetto al document, sottratto lo scroll attuale per
        // ottenere l'offsetTop "statico" del container.
        setScrollMargin(rect.top + window.scrollY);
      }
    };
    update();
    window.addEventListener("resize", update);
    // ResizeObserver per gestire cambi di layout (es. apertura banner errori)
    const ro = new ResizeObserver(update);
    if (listParentRef.current) ro.observe(listParentRef.current);
    return () => {
      window.removeEventListener("resize", update);
      ro.disconnect();
    };
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: flatItems.length,
    // Stima media tra header (~36px) e row (~85px). Il virtualizer misura
    // poi via ResizeObserver per ottenere il valore esatto e correggere.
    estimateSize: (i) => (flatItems[i]?.kind === "header" ? 40 : 88),
    // Overscan: righe extra rendered sopra e sotto la viewport. 8 è un
    // buon compromesso tra fluidità di scroll e numero di DOM nodes.
    overscan: 8,
    // Stable key: importante per React riconoscere lo stesso item dopo
    // ri-ordinamento e non re-istanziare il componente da zero.
    getItemKey: (i) => flatItems[i]?.key ?? i,
    scrollMargin,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();

  // Stato per dialog "movimento duplicato" (solo su nuovo inserimento).
  // Quando l'utente prova a salvare un movimento identico a uno esistente,
  // mostriamo la lista delle corrispondenze e chiediamo conferma.
  const [pendingDup, setPendingDup] = React.useState<{
    values: TransactionFormValues;
    matches: Transaction[];
  } | null>(null);

  // Dialog "elimina movimento ricorrente": offre "solo questo" vs "tutta la
  // serie (occorrenze future)". `futureIds` = id dei membri della serie ancora
  // pianificati (pending), calcolato all'apertura.
  const [seriesDelete, setSeriesDelete] = React.useState<{
    tx: Transaction;
    futureIds: string[];
  } | null>(null);

  // Salvataggio effettivo — separato da handleSubmit così possiamo riusarlo
  // sia per il path "nessun duplicato" sia per "utente conferma duplicato".
  // Un conto CONDIVISO (permesso modifica) lo instrada `useNewTransaction`.
  const doSaveTransaction = async (values: TransactionFormValues) => {
    try {
      if (editing) {
        await store.updateTransaction({ ...editing, ...values });
        toast.success(t("tx.updated"));
      } else {
        const where = await newTx.add(values);
        toast.success(t(where === "shared" ? "sharing.movementAdded" : "tx.added"));
      }
      setOpen(false);
      setEditing(null);
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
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
      // Fra i movimenti di chi possiede il conto scelto, in ogni scope: il
      // nuovo movimento può finire su un mio conto anche guardando un altro
      // membro, e su uno suo guardando i miei.
      newTx.isShared(values.accountId)
        ? (shareCtx.shared?.transactions ?? []).map((s) => s.tx)
        : mine.transactions
    );
    if (matches.length > 0) {
      setPendingDup({ values, matches });
      return;
    }
    return doSaveTransaction(values);
  };

  // Creazione di un PIANIFICATO singolo oppure di un RICORRENTE.
  //
  // Il ricorrente salva una REGOLA: i movimenti nascono uno alla volta quando
  // la loro data arriva. Non si scrivono più righe future — erano loro a far
  // comparire nella pagina Movimenti un "Saldo" diverso da quello di Dashboard
  // e Conti, che invece le escludevano.
  const handleSubmitPlanned = async (
    values: TransactionFormValues,
    recurrence: {
      frequency: RecurrenceFrequency;
      endDate: string | null;
    } | null
  ) => {
    try {
      // Sul mio conto o su quello di un altro: lo decide `addPlanned`.
      const made = await newTx.addPlanned(values, recurrence);
      toast.success(t(made === "rule" ? "rec.created" : "tx.plannedCreated_one"));
      setOpen(false);
      setEditing(null);
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    }
  };

  const handleConfirmDuplicate = async () => {
    if (!pendingDup) return;
    const { values } = pendingDup;
    setPendingDup(null);
    await doSaveTransaction(values);
  };

  const handleBulkDelete = async () => {
    // Difesa in profondità: la selezione già esclude i movimenti collegati a
    // un'operazione di investimento (checkbox disabilitata), ma li ri-filtriamo
    // qui perché una selezione rimasta in stato da prima resterebbe valida.
    // Cancellare la riga di cassa orfanerebbe investment_transactions.
    const linkedIds = new Set(
      store.transactions.filter((tx) => tx.investmentTxId).map((tx) => tx.id)
    );
    const ids = Array.from(selectedIds).filter((id) => !linkedIds.has(id));
    if (ids.length === 0) return;
    if (!await askConfirm(t("tx.confirmBulkDelete", { n: ids.length }))) return;
    try {
      // Una sola query (chunked a 500 internamente) invece di N round-trip.
      // Su 1000+ movimenti la differenza è ~30s vs ~1s.
      const removed = await store.bulkDeleteTransactions(ids);
      clearSelection();
      toast.success(t("tx.bulkDeleted", { n: removed }));
    } catch (e) {
      toast.error(t("tx.bulkDeleteFailed"), errorMessage(e));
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
      toast.success(t("tx.bulkUpdated", { n: count }));
    } catch (e) {
      toast.error(
        t("common.bulkEditFailed"),
        errorMessage(e)
      );
    }
  };

  // «Seleziona tutti»: quelli visibili che si possono toccare. Esclusi i
  // movimenti di un'operazione di investimento (sono di sola lettura, e
  // cancellarli orfanerebbe investment_transactions) e, guardando un altro
  // membro, le righe dei conti in sola lettura.
  const selectableFiltered = filtered.filter(
    (tx) => !tx.investmentTxId && store.canEditTx(tx)
  );

  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const resetFilters = () => {
    setSearch("");
    setKindFilter("all");
    setCategoryParentFilter("all");
    setCategoryChildFilter("all");
    setVendorFilter("all");
    setYearFilter("all");
    setMonthFilter("all");
    setStatusFilter("all");
    setPlannedFilter("all");
  };
  // Chip dei filtri attivi (mobile): etichetta + azzera quel singolo filtro.
  const activeChips: { key: string; label: string; clear: () => void }[] = [];
  if (plannedFilter !== "all")
    activeChips.push({
      key: "planned",
      label: t("tx.plannedHidden"),
      clear: () => setPlannedFilter("all"),
    });
  if (kindFilter !== "all")
    activeChips.push({
      key: "kind",
      label: kindFilter === "income" ? t("common.incomes") : t("common.expenses"),
      clear: () => setKindFilter("all"),
    });
  if (categoryParentFilter !== "all")
    activeChips.push({
      key: "catp",
      label:
        store.categories.find((c) => c.id === categoryParentFilter)?.name ??
        t("nav.categories"),
      clear: () => setCategoryParentFilter("all"),
    });
  if (categoryChildFilter !== "all")
    activeChips.push({
      key: "catc",
      label:
        store.categories.find((c) => c.id === categoryChildFilter)?.name ??
        t("tx.subcatChip"),
      clear: () => setCategoryChildFilter("all"),
    });
  if (vendorFilter !== "all")
    activeChips.push({
      key: "ven",
      label: (() => {
        const found = store.vendors.find((v) => v.id === vendorFilter);
        return found ? localizedVendorName(found.name) : t("txform.vendor");
      })(),
      clear: () => setVendorFilter("all"),
    });
  if (yearFilter !== "all")
    activeChips.push({
      key: "year",
      label: yearFilter,
      clear: () => setYearFilter("all"),
    });
  if (monthFilter !== "all") {
    const [my, mm] = monthFilter.split("-");
    activeChips.push({
      key: "month",
      label: `${monthName(Number(mm) - 1)} ${my}`,
      clear: () => setMonthFilter("all"),
    });
  }
  if (statusFilter !== "all")
    activeChips.push({
      key: "status",
      label: statusFilter === "checked" ? t("tx.checkedChip") : t("tx.pendingChip"),
      clear: () => setStatusFilter("all"),
    });

  return (
    <div>
      <PageHeader
        title={t("nav.transactions")}
        description={t("tx.description", { label: selectedLabel })}
        accountSwitcher={<AccountSwitcher />}
        actions={
          <>
            {/* Export dei movimenti VISIBILI (filtri/ricerca/scope applicati).
                Disponibile in ogni scope: è una lettura. */}
            <Button
              variant="outline"
              size="default"
              onClick={() => {
                if (filtered.length === 0) {
                  toast.info(t("tx.nothingToExport"));
                  return;
                }
                void exportTransactions({
                  accounts: store.accounts,
                  categories: store.categories,
                  vendors: store.vendors,
                  transactions: filtered,
                }).catch((e) =>
                  toast.error(t("common.exportFailed"), errorMessage(e))
                );
              }}
            >
              <FileDown className="h-4 w-4" />
              {t("common.export")}
            </Button>
            {/* Selezione multipla e «Nuovo movimento» ci sono dovunque si
                possa scrivere, anche sui conti altrui col permesso di
                modifica: lì funzionano come sui miei. */}
            {canSelect ? (
              <Button
                variant="outline"
                size="default"
                className={selectionMode ? "bg-accent text-accent-foreground" : undefined}
                onClick={() => {
                  setSelectionMode((s) => !s);
                  if (selectionMode) setSelectedIds(new Set());
                }}
                title={
                  selectionMode ? t("tx.selectExitTitle") : t("tx.selectTitle")
                }
              >
                <CheckSquare className="h-4 w-4" />
                {selectionMode ? t("tx.selectExit") : t("common.select")}
              </Button>
            ) : null}
            {newTx.canAdd ? (
              <Button
                size="default"
                data-tour="new-transaction"
                onClick={() => {
                  setEditing(null);
                  setOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                {t("dashboard.newTransaction")}
              </Button>
            ) : null}
          </>
        }
      />
      <PersonSwitcher />

      {/* Vista: lista movimenti oppure serie ricorrenti. Stesso pattern a
          linguette del selettore persona, così il gesto è quello di sempre. */}
      <Tabs
        value={view}
        onValueChange={(v) => setView(v as "list" | "recurring")}
        className="mb-4"
      >
        <TabsList>
          <TabsTrigger value="list">{t("rec.tabTransactions")}</TabsTrigger>
          <TabsTrigger value="recurring">
            <Repeat className="mr-1.5 h-3.5 w-3.5" />
            {t("rec.tabRecurring")}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {view === "recurring" ? (
        <RecurringSeriesList
          onEditOccurrence={(tx) => {
            setEditing(tx);
            setOpen(true);
          }}
        />
      ) : (
      <>

      {/* BULK ACTION BAR — solo se selezione attiva con almeno 1 elemento.
          Sul telefono si incolla SOTTO l'header (sticky, z-30, alto
          status bar + ~65px): con `top-2` ci finiva dietro al primo
          scorrimento. Da `md:` l'header non c'è, resta la status bar.
          Sfondo quasi opaco come l'header: trasparente, le righe che ci
          scorrono sotto si leggevano mescolate ai bottoni. */}
      {selectionMode && selectedIds.size > 0 ? (
        <Card className="mb-3 border-primary/40 bg-background/90 backdrop-blur sticky top-[calc(env(safe-area-inset-top)+4.5rem)] md:top-[calc(env(safe-area-inset-top)+0.5rem)] z-20">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div className="flex items-center gap-2 text-sm">
              <CheckSquare className="h-4 w-4 text-primary" />
              <span className="font-medium">
                {selectedIds.size}{" "}
                {selectedIds.size === 1
                  ? t("tx.selected_one")
                  : t("tx.selected_other")}
              </span>
              <button
                type="button"
                onClick={() => {
                  // Seleziona tutti i movimenti correntemente filtrati, esclusi
                  // quelli collegati a un'operazione di investimento: sono
                  // read-only e cancellarli orfanerebbe investment_transactions.
                  setSelectedIds(new Set(selectableFiltered.map((tx) => tx.id)));
                }}
                className="ml-2 text-xs text-primary hover:underline"
              >
                {t("tx.selectAllFiltered", { n: selectableFiltered.length })}
              </button>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearSelection}
              >
                <X className="h-3.5 w-3.5" />
                {t("common.cancel")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setBulkEditOpen(true)}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t("tx.bulkEdit")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-expense border-expense/40 hover:bg-expense-soft"
                onClick={handleBulkDelete}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("tx.deleteSelected")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card className="mb-4">
        <CardContent className="p-4 md:p-5">
          {/* MOBILE: ricerca sempre visibile + bottone Filtri + chip attivi */}
          <div className="md:hidden mb-1">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("tx.searchMobilePlaceholder")}
                  className="pl-9"
                />
              </div>
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                aria-expanded={filtersOpen}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-input bg-card px-3 text-sm font-medium hover:bg-secondary transition-colors"
              >
                <SlidersHorizontal className="h-4 w-4" />
                {t("tx.filters")}
                {activeChips.length > 0 ? (
                  <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground">
                    {activeChips.length}
                  </span>
                ) : null}
              </button>
            </div>
            {activeChips.length > 0 ? (
              // Chip e «Azzera» sono bottoni veri: grigi e con una ✕ da 12 px
              // sembravano etichette, e col filtro attivo non si capiva come
              // toglierlo.
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.clear}
                    aria-label={t("tx.removeChip", { name: chip.label })}
                    className="inline-flex min-h-8 min-w-0 max-w-full items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 pl-3 pr-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
                  >
                    <span className="truncate">{chip.label}</span>
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15">
                      <X className="h-3 w-3" strokeWidth={2.5} />
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  <FilterX className="h-3.5 w-3.5" />
                  {t("tx.clearChips")}
                </button>
              </div>
            ) : null}
          </div>

          {/* Filtri completi: desktop sempre visibili, mobile solo se aperto */}
          <div className={filtersOpen ? "block" : "hidden md:block"}>
          {/* RIGA 1 — Search + tipo + checkbox verificati */}
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative hidden md:block md:col-span-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("tx.searchDesktopPlaceholder")}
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
                  <SelectItem value="all">{t("tx.allKinds")}</SelectItem>
                  <SelectItem value="income">{t("tx.onlyIncome")}</SelectItem>
                  <SelectItem value="expense">{t("tx.onlyExpense")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-3">
              {/* Filtro stato verifica tri-state. Click cicla:
                  Tutti → Solo verificati → Solo da verificare → Tutti. */}
              <button
                type="button"
                onClick={() => {
                  const next =
                    statusFilter === "all"
                      ? "checked"
                      : statusFilter === "checked"
                        ? "pending"
                        : "all";
                  setStatusFilter(next);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-secondary transition-colors"
                title={t("tx.statusCycleTitle")}
              >
                {statusFilter === "checked" ? (
                  <CheckSquare className="h-4 w-4 text-income" />
                ) : statusFilter === "pending" ? (
                  <Square className="h-4 w-4 text-warn" />
                ) : (
                  <ListChecks className="h-4 w-4 text-muted-foreground" />
                )}
                {statusFilter === "all"
                  ? t("tx.allStatuses")
                  : statusFilter === "checked"
                    ? t("tx.onlyChecked")
                    : t("tx.onlyPending")}
              </button>
            </div>
          </div>

          {/* RIGA 2 — Categoria padre + figlia + fornitore */}
          <div className="mt-3 grid gap-3 md:grid-cols-12">
            <div className="md:col-span-4">
              {/* Filtro DIGITABILE: al clic diventa barra di ricerca; trova
                  anche le sottocategorie scrivendone il nome. */}
              <FilterCombobox
                value={
                  categoryChildFilter !== "all"
                    ? categoryChildFilter
                    : categoryParentFilter
                }
                options={categoryFilterOptions}
                allLabel={t("tx.allCategories")}
                displayLabel={categoryFilterLabel}
                onChange={pickCategoryFilter}
                ariaLabel={t("txform.parentCategory")}
              />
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
                        ? t("tx.subcategory")
                        : childrenOfSelectedParent.length === 0
                          ? t("tx.noSubcats")
                          : t("tx.allSubcats")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("tx.allSubcats")}</SelectItem>
                  {childrenOfSelectedParent.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: pickColor(c.id, c.color ?? undefined) }}
                        />
                        ↳ {c.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-4">
              {/* Filtro DIGITABILE, "Sconosciuto" incluso in lista. */}
              <FilterCombobox
                value={vendorFilter}
                options={vendorFilterOptions}
                allLabel={t("tx.allVendors")}
                displayLabel={vendorFilterLabel}
                onChange={setVendorFilter}
                ariaLabel={t("txform.vendor")}
              />
            </div>
          </div>

          {/* RIGA 3 — Anno + Mese */}
          <div className="mt-3 grid gap-3 md:grid-cols-12">
            <div className="md:col-span-4">
              <Select value={yearFilter} onValueChange={onYearFilterChange}>
                <SelectTrigger>
                  <SelectValue placeholder={t("tx.year")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("tx.allYears")}</SelectItem>
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-4">
              <Select value={monthFilter} onValueChange={onMonthFilterChange}>
                <SelectTrigger>
                  <SelectValue placeholder={t("tx.month")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("tx.allMonths")}</SelectItem>
                  {months.map((m) => {
                    const [y, mm] = m.split("-");
                    return (
                      <SelectItem key={m} value={m}>
                        {monthName(Number(mm) - 1)} {y}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="md:col-span-4">
              <button
                type="button"
                onClick={() =>
                  setPlannedFilter(plannedFilter === "all" ? "hide" : "all")
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-secondary transition-colors"
                title={t("tx.plannedToggleTitle")}
              >
                <CalendarClock
                  className={`h-4 w-4 ${plannedFilter === "hide" ? "text-muted-foreground" : "text-warn"}`}
                />
                {plannedFilter === "all"
                  ? t("tx.plannedShown")
                  : t("tx.plannedHidden")}
              </button>
            </div>
          </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge variant="income">
              {t("common.incomes")} {formatMoney(totals.income)}
            </Badge>
            <Badge variant="expense">
              {t("common.expenses")} {formatMoney(totals.expense)}
            </Badge>
            <Badge variant={totals.balance >= 0 ? "income" : "expense"}>
              {t("tx.balance")} {formatMoney(totals.balance)}
            </Badge>
            <Badge variant="outline">
              {t("tx.countOf", { n: filtered.length, total: scopeTotal })}
              {selectedAccountId
                ? t("tx.inAccountSuffix")
                : t("tx.overallSuffix")}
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
                  {t("tx.hiddenCount", { n: scopeTotal - filtered.length })}
                </p>
                <p className="text-muted-foreground mt-0.5">
                  {t("tx.hiddenHint")}
                </p>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-warn/40 bg-card px-2 py-1 text-xs font-medium hover:bg-warn-soft transition-colors shrink-0"
              >
                {t("tx.resetFilters")}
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
              title={t("tx.emptyTitle")}
              description={
                isSearching
                  ? t("tx.emptySearchDesc")
                  : t("tx.emptyFilterDesc")
              }
              action={
                newTx.canAdd
                  ? {
                      label: t("dashboard.newTransaction"),
                      onClick: () => {
                        setEditing(null);
                        setOpen(true);
                      },
                    }
                  : undefined
              }
              className="m-2"
            />
          ) : (
            // ============ LISTA VIRTUALIZZATA ============
            // Una sola lista, virtualizzata: header data + righe per la
            // modalità standard, righe sole per la modalità ricerca. SOLO
            // gli item visibili (+ overscan) sono in DOM — la pagina resta
            // fluida anche con 10k+ movimenti caricati.
            <div className="divide-y divide-border/60">
              {isSearching ? (
                <div className="px-3 py-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                  {t("tx.sortedByRelevance", { n: filtered.length })}
                </div>
              ) : null}
              <div
                ref={listParentRef}
                className="relative"
                style={{ height: `${totalSize}px` }}
              >
                {virtualItems.map((vItem) => {
                  const item = flatItems[vItem.index];
                  if (!item) return null;
                  const offsetTop = vItem.start - virtualizer.options.scrollMargin;
                  if (item.kind === "header") {
                    return (
                      <div
                        key={vItem.key}
                        ref={virtualizer.measureElement}
                        data-index={vItem.index}
                        className="absolute left-0 right-0"
                        style={{ transform: `translateY(${offsetTop}px)` }}
                      >
                        <div className="flex items-center justify-between px-3 pt-3 pb-1.5 border-t border-border/60 first:border-t-0">
                          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                            {formatDate(item.date, { weekday: "short" })}
                          </p>
                          <p className="font-numeric text-xs text-muted-foreground">
                            {formatMoney(item.sum)}
                          </p>
                        </div>
                      </div>
                    );
                  }
                  // item.kind === "row"
                  const tx = item.transaction;
                  const cat = categoryById.get(tx.categoryId ?? "");
                  const parent = cat?.parentId
                    ? categoryById.get(cat.parentId)
                    : undefined;
                  return (
                    <div
                      key={vItem.key}
                      ref={virtualizer.measureElement}
                      data-index={vItem.index}
                      className="absolute left-0 right-0"
                      style={{ transform: `translateY(${offsetTop}px)` }}
                    >
                      <TransactionRow
                        transaction={tx}
                        category={cat ?? undefined}
                        parentCategory={parent}
                        account={accountById.get(tx.accountId)}
                        onToggle={
                          store.canEditTx(tx)
                            ? () => void store.toggleCheck(tx.id)
                            : undefined
                        }
                        selectable={selectionMode && store.canEditTx(tx)}
                        selected={selectedIds.has(tx.id)}
                        onToggleSelect={() => toggleSelect(tx.id)}
                        onEdit={
                          store.canEditTx(tx)
                            ? () => {
                                // Multiselezione attiva → modifica IN BLOCCO dei selezionati.
                                if (selectionMode && selectedIds.size >= 2) {
                                  setBulkEditOpen(true);
                                  return;
                                }
                                setEditing(tx);
                                setOpen(true);
                              }
                            : undefined
                        }
                        onDelete={store.canEditTx(tx) ? async () => {
                          // Se fa parte di una serie ricorrente → dialog 3 scelte.
                          if (tx.seriesId) {
                            const futureIds = store.transactions
                              .filter(
                                (o) =>
                                  o.seriesId === tx.seriesId && isPending(o)
                              )
                              .map((o) => o.id);
                            setSeriesDelete({ tx, futureIds });
                            return;
                          }
                          if (
                            await askConfirm(
                              t("tx.confirmDeleteRow", {
                                vendor: tx.vendor || t("tx.noVendorInline"),
                              })
                            )
                          ) {
                            await store.deleteTransaction(tx.id);
                            toast.success(t("tx.deleted"));
                          }
                        } : undefined}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      </>
      )}

      {/* DIALOG di modifica bulk */}
      <BulkEditDialog
        open={bulkEditOpen}
        onOpenChange={setBulkEditOpen}
        count={selectedIds.size}
        accounts={bulkLists.accounts}
        categories={bulkLists.categories}
        vendors={bulkLists.vendors}
        onApply={handleBulkEdit}
      />

      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setEditing(null);
            // Il precompilato vale per UNA apertura: senza questo, il prossimo
            // "nuovo movimento" toccato a mano riproporrebbe l'importo dettato
            // a Siri mezz'ora prima.
            setPrefill(null);
          }
        }}
      >
        <DialogContent
          // 🔴 Il movimento si chiude SOLO con ✕, «Annulla» o salvando: un
          // tocco fuori dalla finestra (anche involontario, mentre si sceglieva
          // categoria o fornitore) la chiudeva e si perdeva tutto (22 novembre,
          // una volta su venti). Come per le altre finestre di Radix, l'esterno
          // al tocco arriva col «click» dopo il dito alzato, e fra le tendine e
          // le finestre figlie qualche volta il conto non tornava.
          onInteractOutside={(e) => e.preventDefault()}
          // Sul computer più larga (fissa, non secondo il nome: ogni movimento
          // si apre della stessa misura, col testo della stessa grandezza), così
          // categoria e fornitore lunghi stanno su una riga (26 novembre).
          className="md:max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>
              {editing ? t("tx.editTitle") : t("dashboard.newTransaction")}
            </DialogTitle>
            <DialogDescription>{t("tx.dialogDesc")}</DialogDescription>
          </DialogHeader>
          <TransactionForm
            initial={editing ?? prefill ?? undefined}
            categories={mine.categories}
            accounts={mine.accounts}
            vendors={mine.vendors}
            defaultAccountId={newTx.defaultAccountFor(selectedAccountId)}
            onSubmit={handleSubmit}
            onSubmitPlanned={handleSubmitPlanned}
            onCreateCategory={onCreateCategory}
            onCreateVendor={onCreateVendor}
            onCancel={() => {
              setOpen(false);
              setEditing(null);
            }}
            submitLabel={editing ? t("tx.update") : t("common.add")}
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
            <DialogTitle>{t("tx.dupTitle")}</DialogTitle>
            <DialogDescription>
              {pendingDup
                ? t(
                    pendingDup.matches.length === 1
                      ? "tx.dupDesc_one"
                      : "tx.dupDesc_other",
                    { n: pendingDup.matches.length }
                  )
                : null}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[40vh] overflow-y-auto rounded-lg border border-border/60 divide-y divide-border/40 text-xs">
            {pendingDup?.matches.map((tx) => {
              const cat = tx.categoryId
                ? mine.categories.find((c) => c.id === tx.categoryId)
                : null;
              const parent = cat?.parentId
                ? mine.categories.find((c) => c.id === cat.parentId)
                : null;
              const catLabel = cat
                ? parent
                  ? `${parent.name} > ${cat.name}`
                  : cat.name
                : t("txrow.noCategory");
              const ven = tx.vendorId
                ? mine.vendors.find((v) => v.id === tx.vendorId)
                : null;
              const acc = mine.accounts.find((a) => a.id === tx.accountId);
              return (
                <div key={tx.id} className="px-3 py-2 font-numeric">
                  {describeTransaction(tx, ven?.name, catLabel, acc?.name)}
                </div>
              );
            })}
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPendingDup(null)}>
              {t("tx.dupCancel")}
            </Button>
            <Button onClick={handleConfirmDuplicate}>{t("tx.dupConfirm")}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog elimina movimento ricorrente (serie) */}
      <Dialog
        open={!!seriesDelete}
        onOpenChange={(o) => {
          if (!o) setSeriesDelete(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("tx.deleteSeriesTitle")}</DialogTitle>
            <DialogDescription>{t("tx.deleteSeriesDesc")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="outline"
              onClick={async () => {
                const target = seriesDelete;
                setSeriesDelete(null);
                if (!target) return;
                await store.deleteTransaction(target.tx.id);
                toast.success(t("tx.deleted"));
              }}
            >
              {t("tx.deleteThisOnly")}
            </Button>
            <Button
              className="text-expense border-expense/40 hover:bg-expense-soft"
              variant="outline"
              onClick={async () => {
                const target = seriesDelete;
                setSeriesDelete(null);
                if (!target || target.futureIds.length === 0) return;
                const removed = await store.bulkDeleteTransactions(
                  target.futureIds
                );
                toast.success(t("tx.seriesDeleted", { n: removed }));
              }}
            >
              {t("tx.deleteSeriesFuture", {
                n: seriesDelete?.futureIds.length ?? 0,
              })}
            </Button>
            <Button variant="ghost" onClick={() => setSeriesDelete(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <BackToTop />
    </div>
  );
}
