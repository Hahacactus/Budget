"use client";

import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import {
  SearchPicker,
  type SearchPickerItemBase,
} from "@/components/ui/search-picker";
import { pickColor } from "@/components/charts/colors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { byName, cn, formatDate } from "@/lib/utils";
import { todayISO } from "@/lib/analytics/pending";
import { TOUR_TX_DEMO, type TourTxDemo } from "@/lib/onboarding/steps";
import { getSystemVendorId, localizedVendorName } from "@/lib/seed";
import { getCurrency } from "@/lib/i18n/runtime";
import { useT } from "@/lib/i18n/locale-context";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useQuickCreate } from "@/components/transactions/use-quick-create";
import {
  QuickCreateCategoryButton,
  QuickCreateVendorButton,
  type CreateCategoryInput,
  type CreateVendorInput,
} from "@/components/transactions/quick-create";
import {
  generateOccurrenceDates,
  countOccurrencesUntil,
  MAX_OCCURRENCES,
  type RecurrenceFrequency,
} from "@/lib/recurrence";
import type {
  Account,
  Category,
  Transaction,
  TransactionKind,
  Vendor,
} from "@/lib/types";

export interface TransactionFormValues {
  date: string;
  kind: TransactionKind;
  accountId: string;
  categoryId: string | null;
  /** Foreign key al vendor selezionato. Sempre valorizzato (default = sistema
   *  "Sconosciuto") perché il fornitore è obbligatorio. */
  vendorId: string;
  /** Nome denormalizzato derivato dal vendor selezionato. Non più editabile
   *  direttamente da un Input testuale: deriva sempre da vendorId. */
  vendor: string;
  amount: number;
  notes: string;
  checked: boolean;
  /** True = movimento pianificato (futuro). Vedi `onSubmitPlanned`. */
  planned: boolean;
  receiptImage?: string | null;
}

interface TransactionFormProps {
  initial?: Partial<TransactionFormValues> | Transaction;
  categories: Category[];
  accounts: Account[];
  vendors: Vendor[];
  defaultAccountId: string;
  onSubmit: (values: TransactionFormValues) => Promise<void> | void;
  /** Se presente, abilita la sezione **Pianificato + Ricorrenza** (solo in
   *  creazione, non in modifica).
   *
   *  `recurrence` null = un singolo movimento pianificato nel futuro (una riga
   *  sola, `planned: true`). Valorizzato = un RICORRENTE, e allora il chiamante
   *  salva una REGOLA: i movimenti nasceranno uno alla volta quando la loro
   *  data arriva, mai in anticipo. `endDate` null = senza fine. */
  onSubmitPlanned?: (
    values: TransactionFormValues,
    recurrence: {
      frequency: RecurrenceFrequency;
      endDate: string | null;
    } | null
  ) => Promise<void> | void;
  onCreateCategory?: (input: CreateCategoryInput) => Promise<Category>;
  /** Crea al volo un nuovo fornitore dal popover inline. Se assente, l'icona
   *  "+" accanto al selettore non compare. Deve restituire l'oggetto Vendor
   *  appena creato così possiamo auto-selezionarlo nel form. */
  onCreateVendor?: (input: CreateVendorInput) => Promise<Vendor>;
  onCancel?: () => void;
  submitLabel?: string;
}

// Il giorno del calendario locale: toISOString() darebbe quello di Greenwich
// (in Italia «ieri» dopo mezzanotte, negli USA «domani» la sera).
const todayIso = todayISO;

function defaults(
  initial: Partial<TransactionFormValues> | Transaction | undefined,
  defaultAccountId: string,
  defaultVendorId: string
): TransactionFormValues {
  const initialVendorId =
    (initial as Partial<TransactionFormValues>)?.vendorId ??
    (initial as Transaction)?.vendorId ??
    defaultVendorId;
  return {
    date: initial?.date ?? todayIso(),
    kind: (initial?.kind as TransactionKind) ?? "expense",
    accountId: initial?.accountId ?? defaultAccountId,
    categoryId: initial?.categoryId ?? null,
    vendorId: initialVendorId ?? defaultVendorId,
    vendor: initial?.vendor ?? "",
    amount: typeof initial?.amount === "number" ? initial.amount : 0,
    notes: initial?.notes ?? "",
    checked: initial?.checked ?? false,
    planned: (initial as Transaction)?.planned ?? false,
    receiptImage: initial?.receiptImage ?? null,
  };
}

export function TransactionForm({
  initial,
  categories,
  accounts,
  vendors,
  defaultAccountId,
  onSubmit,
  onSubmitPlanned,
  onCreateCategory,
  onCreateVendor,
  onCancel,
  submitLabel,
}: TransactionFormProps) {
  const t = useT();
  // È modifica (non creazione) quando `initial` è una Transaction completa
  // (ha un id). La ricorrenza è disponibile SOLO in creazione.
  const isEditing = !!(initial as Transaction)?.id;

  // 🔴 Sul conto di un altro membro, col permesso di modifica, il modulo è LO
  // STESSO: categorie e fornitori sono i SUOI (senza i nascosti), il «+» li
  // crea nei suoi dati, e ci sono verificato, pianificato e ricorrente. Il
  // movimento nasce sul suo conto via RPC — vedi `useNewTransaction`.
  const shareCtx = useSharedScope();
  const initialTx = isEditing ? (initial as Transaction) : null;
  // Modifica di una riga ALTRUI: la si prende com'è nei dati del proprietario.
  // Nella vista Insieme categorie e fornitori sono rimappati sui MIEI (per i
  // grafici), e con quegli id il modulo non troverebbe niente da mostrare.
  const editingShared =
    initialTx && shareCtx.editableAccountIds.has(initialTx.accountId)
      ? shareCtx.shared?.transactions.find((s) => s.tx.id === initialTx.id)?.tx ??
        initialTx
      : null;
  // Conti condivisi selezionabili: tutti quelli modificabili quando si crea; in
  // modifica di una riga altrui solo quelli dello STESSO proprietario (la riga
  // resta nei suoi dati); in modifica di una riga mia nessuno.
  const sharedEditable = React.useMemo(() => {
    if (!shareCtx.enabled || !shareCtx.shared) return [];
    const all = shareCtx.shared.accounts.filter((s) =>
      shareCtx.editableAccountIds.has(s.account.id)
    );
    if (!isEditing) return all;
    if (!editingShared) return [];
    const owner = all.find((s) => s.account.id === editingShared.accountId)?.ownerUid;
    return all.filter((s) => s.ownerUid === owner);
  }, [isEditing, editingShared, shareCtx]);
  const ownAccounts = React.useMemo(
    () => (editingShared ? [] : accounts),
    [editingShared, accounts]
  );

  /** Le categorie e i fornitori fra cui si sceglie su un conto: i miei, o
   *  quelli del proprietario se il conto è di un altro. */
  const listsFor = React.useCallback(
    (accountId: string) => {
      if (!shareCtx.editableAccountIds.has(accountId)) {
        return { categories, vendors, unnamed: 0 };
      }
      const p = shareCtx.pickablesByEditableAccount.get(accountId);
      return {
        categories: p?.categories ?? [],
        vendors: p?.vendors ?? [],
        unnamed: p?.unnamed ?? 0,
      };
    },
    [shareCtx.editableAccountIds, shareCtx.pickablesByEditableAccount, categories, vendors]
  );

  const [values, setValues] = React.useState<TransactionFormValues>(() => {
    const base = editingShared ?? initial;
    const accountId = base?.accountId ?? defaultAccountId;
    return defaults(
      base,
      defaultAccountId,
      // Il fornitore di sistema di chi possiede il conto: ognuno ha il suo
      // «Sconosciuto», con un id diverso.
      getSystemVendorId(listsFor(accountId).vendors)
    );
  });
  const [submitting, setSubmitting] = React.useState(false);

  // Il tutorial sceglie conto, categoria e fornitore del primo movimento
  // (tour-provider), uno alla volta perché si veda. Solo in creazione.
  React.useEffect(() => {
    if (isEditing) return;
    const onDemo = (e: Event) => {
      const d = (e as CustomEvent<TourTxDemo>).detail;
      setValues((v) => ({
        ...v,
        kind: "expense",
        accountId: d.accountId ?? v.accountId,
        categoryId: d.categoryId ?? v.categoryId,
        vendorId: d.vendorId ?? v.vendorId,
      }));
    };
    window.addEventListener(TOUR_TX_DEMO, onDemo);
    return () => window.removeEventListener(TOUR_TX_DEMO, onDemo);
  }, [isEditing]);

  const isSharedTarget = sharedEditable.some(
    (s) => s.account.id === values.accountId
  );
  const lists = React.useMemo(
    () => listsFor(values.accountId),
    [listsFor, values.accountId]
  );
  const sourceVendors = lists.vendors;
  // Sistema-vendor di chi possiede il conto: usato come fallback quando il
  // movimento non ha un fornitore esplicito.
  const systemVendorId = React.useMemo(
    () => getSystemVendorId(sourceVendors),
    [sourceVendors]
  );
  // Il «+» crea nei dati di chi possiede il conto scelto. Il chiamante decide
  // SE si può creare (passando i gestori); per un conto altrui il come è qui.
  const sharedQuick = useQuickCreate(isSharedTarget ? values.accountId : undefined);
  const createCategory =
    onCreateCategory && isSharedTarget ? sharedQuick.onCreateCategory : onCreateCategory;
  const createVendor =
    onCreateVendor && isSharedTarget ? sharedQuick.onCreateVendor : onCreateVendor;

  // Ricorrenza — stato locale (non in TransactionFormValues: serve solo a
  // generare le date alla creazione). Visibile solo in creazione e quando il
  // chiamante fornisce `onSubmitPlanned`.
  const showPlanned = !!onSubmitPlanned && !isEditing;
  const [recurFreq, setRecurFreq] = React.useState<"none" | RecurrenceFrequency>(
    "none"
  );
  // Si parte da "entro la data": è il modo in cui si ragiona su un abbonamento
  // ("fino a quando"), non "quante volte". "Senza fine" è possibile solo da
  // quando il ricorrente è una regola: prima avrebbe voluto dire righe infinite.
  const [endMode, setEndMode] = React.useState<"never" | "count" | "until">(
    "until"
  );
  const [recurCount, setRecurCount] = React.useState(12);
  const [recurUntil, setRecurUntil] = React.useState("");

  /** Data di fine proposta quando l'utente non ne ha ancora scelta una: un anno
   *  dalla partenza. Serve a non lasciare il campo vuoto sotto un'etichetta che
   *  promette una data — con la casella vuota "entro la data" non finirebbe mai. */
  const suggestedUntil = React.useMemo(
    () =>
      values.date
        ? generateOccurrenceDates(values.date, "yearly", 2)[1] ?? values.date
        : "",
    [values.date]
  );
  const effectiveUntil = recurUntil || suggestedUntil;

  /** La ricorrenza scelta, o null se è un pianificato singolo. La data di fine
   *  si deriva: con "N volte" è la data dell'ultima occorrenza. */
  const recurrence = React.useMemo(() => {
    if (!values.planned || recurFreq === "none") return null;
    let endDate: string | null = null;
    if (endMode === "count") {
      const dates = generateOccurrenceDates(
        values.date,
        recurFreq,
        Math.max(1, recurCount)
      );
      endDate = dates[dates.length - 1] ?? null;
    } else if (endMode === "until") {
      endDate = effectiveUntil;
    }
    return { frequency: recurFreq, endDate };
  }, [
    values.planned,
    values.date,
    recurFreq,
    endMode,
    recurCount,
    effectiveUntil,
  ]);

  /** Anteprima: quante occorrenze e fino a quando. Solo testo — niente viene
   *  scritto prima del tempo. */
  const previewCount = React.useMemo(() => {
    if (!recurrence) return 1;
    if (endMode === "count") return Math.max(1, recurCount);
    if (endMode === "until")
      return countOccurrencesUntil(
        values.date,
        recurrence.frequency,
        effectiveUntil
      );
    return 0; // senza fine
  }, [recurrence, endMode, recurCount, effectiveUntil, values.date]);

  // Su un conto condiviso le categorie sono quelle del PROPRIETARIO (già
  // filtrate dalle nascoste lato server), e solo quelle col nome: le altre si
  // contano e si dice che arrivano.
  const sourceCategories = lists.categories;
  const sharedOwner = sharedEditable.find((s) => s.account.id === values.accountId)?.ownerLabel;
  // In ordine alfabetico: padri fra loro e figlie dentro ogni padre.
  const visibleCategories = sourceCategories
    .filter((c) => c.kind === values.kind)
    .sort(byName);
  const selectedAccount =
    ownAccounts.find((a) => a.id === values.accountId) ??
    sharedEditable.find((s) => s.account.id === values.accountId)?.account;
  const selectedVendor = sourceVendors.find((v) => v.id === values.vendorId);

  const groupedCategories = React.useMemo(() => {
    // Una figlia il cui padre qui non c'è (di un altro tipo, o nascosto) sta
    // fra i padri AL SUO POSTO alfabetico: messa in coda finiva sotto «Treno»
    // (4 novembre).
    const visibleIds = new Set(visibleCategories.map((c) => c.id));
    const tops = visibleCategories.filter(
      (c) => !c.parentId || !visibleIds.has(c.parentId)
    );
    const result: Array<{ category: Category; depth: number }> = [];
    for (const top of tops) {
      result.push({ category: top, depth: 0 });
      const children = visibleCategories.filter((c) => c.parentId === top.id);
      for (const child of children) {
        result.push({ category: child, depth: 1 });
      }
    }
    return result;
  }, [visibleCategories]);

  // Ordina i vendor: sistema in fondo, gli altri per nome.
  const sortedVendors = React.useMemo(() => {
    const list = sourceVendors.slice();
    list.sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return byName(a, b);
    });
    return list;
  }, [sourceVendors]);

  const selectedCategory = visibleCategories.find(
    (c) => c.id === values.categoryId
  );
  const selectedCategoryParent = selectedCategory?.parentId
    ? visibleCategories.find((c) => c.id === selectedCategory.parentId)
    : null;

  React.useEffect(() => {
    if (!values.categoryId) return;
    const cat = sourceCategories.find((c) => c.id === values.categoryId);
    // Azzera SOLO su cambio Entrata/Uscita (categoria esiste ma di kind
    // diverso). Se la categoria non è in lista può essere appena creata dal
    // "+" e non ancora propagata dallo store: azzerarla qui perderebbe la
    // selezione automatica post-creazione.
    if (cat && cat.kind !== values.kind) {
      setValues((v) => ({ ...v, categoryId: null }));
    }
  }, [values.kind, values.categoryId, sourceCategories]);

  React.useEffect(() => {
    // ⚠️ Solo se il conto è sparito davvero. I conti condivisi arrivano dopo
    // (lettura del gruppo): in modifica di una riga altrui si aspettano, invece
    // di spostarla su un conto mio che non può raggiungere.
    if (editingShared && sharedEditable.length === 0) return;
    if (
      !ownAccounts.find((a) => a.id === values.accountId) &&
      !sharedEditable.find((s) => s.account.id === values.accountId)
    ) {
      setValues((v) => ({ ...v, accountId: defaultAccountId }));
    }
  }, [ownAccounts, sharedEditable, editingShared, values.accountId, defaultAccountId]);

  // Se il vendor selezionato non è nell'elenco (eliminato in un'altra tab, o
  // il conto è passato a un altro proprietario), si torna sullo «Sconosciuto»
  // di chi possiede il conto, senza bloccare l'utente.
  // NB: scatta solo quando cambia la LISTA (values letto via updater, non
  // nelle deps): se fosse legato anche a vendorId, il fornitore appena creato
  // col "+" verrebbe resettato prima che la lista aggiornata arrivi in prop.
  React.useEffect(() => {
    // Elenco non ancora arrivato (conto altrui, gruppo in lettura): niente da
    // confrontare, e azzerare perderebbe il fornitore della riga in modifica.
    if (sourceVendors.length === 0) return;
    setValues((v) =>
      sourceVendors.find((x) => x.id === v.vendorId)
        ? v
        : { ...v, vendorId: systemVendorId }
    );
  }, [sourceVendors, systemVendorId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.amount || values.amount <= 0) return;
    if (!values.vendorId) return; // safety: obbligatorio
    if (!values.categoryId) return; // safety: anche la categoria è obbligatoria
    if (isSharedTarget && !visibleCategories.some((c) => c.id === values.categoryId)) return;
    setSubmitting(true);
    try {
      // Denormalizza il nome dal vendor selezionato così il chiamante non
      // deve preoccuparsi di mantenerli sincronizzati. Dall'elenco di chi
      // possiede il conto: su quello di un altro è il SUO fornitore.
      const vendorName =
        sourceVendors.find((v) => v.id === values.vendorId)?.name ?? "";
      const finalValues = { ...values, vendor: vendorName };
      // Path pianificato (solo creazione): il chiamante salva la regola o il
      // pianificato, sul conto giusto (`useNewTransaction.addPlanned`).
      if (showPlanned && values.planned && onSubmitPlanned) {
        await onSubmitPlanned(finalValues, recurrence);
      } else {
        await onSubmit(finalValues);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit =
    !!values.amount &&
    values.amount > 0 &&
    // La data può arrivare vuota dalla scansione quando lo scontrino non la
    // mostra: senza questo controllo si salverebbe un movimento senza data.
    !!values.date &&
    !!values.vendorId &&
    !!values.categoryId &&
    // Sul conto di un altro membro solo una SUA categoria e un SUO fornitore,
    // fra quelli visibili (arrivati precompilati dalla scansione sono miei).
    (!isSharedTarget ||
      (visibleCategories.some((c) => c.id === values.categoryId) &&
        sourceVendors.some((v) => v.id === values.vendorId)));

  // Items per SearchPicker categoria — stessa visualizzazione del Select
  // (rispetta filtro per kind + ordina padre→figlia + mostra path).
  const categorySearchItems = React.useMemo<SearchPickerItemBase[]>(
    () =>
      groupedCategories.map(({ category: c, depth }) => {
        const parent = c.parentId
          ? visibleCategories.find((p) => p.id === c.parentId)
          : null;
        return {
          id: c.id,
          name: c.name,
          color: c.color ?? undefined,
          parentName: parent?.name ?? undefined,
          depth,
        };
      }),
    [groupedCategories, visibleCategories]
  );

  // Items per SearchPicker fornitori — sistema in fondo come nel Select.
  const vendorSearchItems = React.useMemo<SearchPickerItemBase[]>(
    () =>
      sortedVendors.map((v) => ({
        id: v.id,
        name: localizedVendorName(v.name),
        color: v.color ?? undefined,
        sublabel: v.isSystem ? `(${t("vendors.system")})` : undefined,
      })),
    // `t` è la funzione di modulo (riferimento stabile): dep inerte, zitta il lint.
    [sortedVendors, t]
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Kind toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary/70 p-1">
        <button
          type="button"
          onClick={() => setValues((v) => ({ ...v, kind: "expense" }))}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-all duration-200",
            values.kind === "expense"
              ? "bg-card shadow-soft text-expense-foreground"
              : "text-muted-foreground"
          )}
        >
          <ArrowDownRight className="h-4 w-4" />
          {t("common.typeExpense")}
        </button>
        <button
          type="button"
          onClick={() => setValues((v) => ({ ...v, kind: "income" }))}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-all duration-200",
            values.kind === "income"
              ? "bg-card shadow-soft text-income-foreground"
              : "text-muted-foreground"
          )}
        >
          <ArrowUpRight className="h-4 w-4" />
          {t("common.typeIncome")}
        </button>
      </div>

      {/* Conto (inclusi i conti condivisi con permesso modifica) */}
      {ownAccounts.length > 1 || sharedEditable.length > 0 ? (
        <div className="space-y-1.5">
          <Label>{t("txform.account")}</Label>
          <Select
            value={values.accountId}
            onValueChange={(val) =>
              setValues((v) => {
                // 🔴 Categorie e fornitori cambiano col PROPRIETARIO del conto:
                // una mia su un conto di un altro membro non esiste (il server
                // la rifiuta), e una sua su un conto mio finirebbe nei miei
                // dati. Restava scelta ma invisibile, e partiva col movimento.
                const next = listsFor(val);
                return {
                  ...v,
                  accountId: val,
                  categoryId: next.categories.some((c) => c.id === v.categoryId)
                    ? v.categoryId
                    : null,
                  vendorId: next.vendors.some((x) => x.id === v.vendorId)
                    ? v.vendorId
                    : getSystemVendorId(next.vendors),
                };
              })
            }
          >
            <SelectTrigger>
              <SelectValue>
                {selectedAccount ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: selectedAccount.color }}
                    />
                    {selectedAccount.name}
                  </span>
                ) : (
                  t("txform.selectAccount")
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {ownAccounts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: a.color }}
                    />
                    {a.name}
                  </span>
                </SelectItem>
              ))}
              {sharedEditable.length > 0 ? (
                <>
                  <div className="px-2 pt-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    {t("sharing.sharedAccountGroup")}
                  </div>
                  {sharedEditable.map((s) => (
                    <SelectItem key={s.account.id} value={s.account.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: s.account.color }}
                        />
                        {s.account.name}
                        {/* `ownerLabel` è già l'etichetta da mostrare — nome
                            utente se c'è, altrimenti l'email tagliata alla
                            chiocciola. Il taglio lo fa `shared-data`, in un
                            punto solo: qui lo si stampa e basta. */}
                        <span className="max-w-[10rem] truncate text-xs text-muted-foreground">
                          · {s.ownerLabel}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </>
              ) : null}
            </SelectContent>
          </Select>
          {isSharedTarget ? (
            <p className="text-xs text-muted-foreground">
              {t("sharing.sharedAddNote", { name: sharedOwner ?? "" })}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="amount">
            {t("txform.amount")} ({getCurrency()})
          </Label>
          <Input
            id="amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            // Non controllato: col valore legato al numero, lo «0» di «0,50»
            // valeva 0 = campo vuoto, e spariva mentre lo si scriveva. Il
            // valore iniziale arriva una volta sola (scansione, modifica); il
            // tutorial scrive col setter nativo + `input`, che passa da onChange.
            defaultValue={values.amount || ""}
            onChange={(e) =>
              setValues((v) => ({
                ...v,
                amount: parseFloat(e.target.value) || 0,
              }))
            }
            placeholder="0,00"
            required
            className="font-numeric text-lg"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="date">{t("txform.date")}</Label>
          <Input
            id="date"
            type="date"
            value={values.date}
            onChange={(e) =>
              setValues((v) => ({ ...v, date: e.target.value }))
            }
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>
          {t("txform.category")} <span className="text-expense">*</span>
        </Label>
        <div className="flex items-center gap-2">
          <Select
            value={values.categoryId ?? ""}
            onValueChange={(val) => {
              // Radix Select emette "" quando il value controllato non
              // corrisponde (ancora) a nessun SelectItem: succede col
              // quick-create "+", quando l'id nuovo arriva PRIMA che le
              // categories aggiornate raggiungano le props. Nessun item ha
              // value "": non è mai una scelta reale → ignorala, o la
              // selezione appena creata viene azzerata.
              if (!val) return;
              setValues((v) => ({ ...v, categoryId: val }));
            }}
          >
            <SelectTrigger className="flex-1 [&>span]:line-clamp-none">
              <SelectValue placeholder={t("txform.selectCategory")}>
                {selectedCategory ? (
                  // Nome lungo: se padre e categoria non stanno su una riga,
                  // la categoria (quella che conta) va a capo e prende la
                  // riga intera, fino a due righe; il padre si accorcia sulla
                  // sua. Prima stavano in fila e uscivano dalla casella.
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                    <span className="flex min-w-0 max-w-full items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          background: pickColor(
                            selectedCategory.id,
                            selectedCategory.color ?? undefined
                          ),
                        }}
                      />
                      <span
                        className={cn(
                          "min-w-0",
                          selectedCategoryParent
                            // line-clamp, non truncate: una riga sola che
                            // non si spezza allargava il modulo intero, e
                            // lente e «+» finivano fuori dalla finestra.
                            ? "line-clamp-1 text-muted-foreground"
                            : "line-clamp-2"
                        )}
                      >
                        {selectedCategoryParent
                          ? `${selectedCategoryParent.name} ›`
                          : selectedCategory.name}
                      </span>
                    </span>
                    {selectedCategoryParent ? (
                      <span className="min-w-0 line-clamp-2">
                        {selectedCategory.name}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {groupedCategories.length === 0 ? (
                <div className="px-3 py-2 text-sm text-muted-foreground">
                  {t("txform.noCategories")}
                </div>
              ) : (
                groupedCategories.map(({ category: c, depth }) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span
                      className="flex min-w-0 items-start gap-2"
                      style={{ paddingLeft: depth * 14 }}
                    >
                      {depth > 0 ? (
                        <span className="shrink-0 text-muted-foreground text-xs">↳</span>
                      ) : null}
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        style={{ background: pickColor(c.id, c.color ?? undefined) }}
                      />
                      <span className="min-w-0 break-words">{c.name}</span>
                    </span>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          <SearchPicker
            items={categorySearchItems}
            currentId={values.categoryId ?? ""}
            placeholder={t("txform.searchCategoryPlaceholder")}
            title={t("txform.searchCategoryTitle")}
            ariaLabel={t("txform.searchCategoryAria")}
            emptyText={t("txform.noCategoryMatch")}
            onSelect={(id) =>
              setValues((v) => ({ ...v, categoryId: id }))
            }
          />
          {createCategory ? (
            // Il "+" crea nei dati di chi possiede il conto scelto.
            <QuickCreateCategoryButton
              kind={values.kind}
              categories={sourceCategories}
              onCreateCategory={createCategory}
              onSelected={(c) =>
                setValues((v) => ({ ...v, categoryId: c.id }))
              }
            />
          ) : null}
        </div>
        {lists.unnamed ? (
          <p className="text-[11px] text-muted-foreground">
            {t(lists.unnamed === 1 ? "sharing.namesPending_one" : "sharing.namesPending_other", {
              n: lists.unnamed,
              name: sharedOwner ?? "",
            })}
          </p>
        ) : null}
        {!values.categoryId ? (
          <p className="text-[11px] text-muted-foreground">
            {t("txform.catHintA")}
            <strong>{t("txform.lens")}</strong>
            {t("txform.catHintB")}
            <strong>+</strong>
            {t("txform.catHintC")}
          </p>
        ) : null}
      </div>

      {/* Fornitore — Select obbligatorio (su un conto altrui, fra i suoi) */}
      <div className="space-y-1.5">
        <Label>
          {t("txform.vendor")} <span className="text-expense">*</span>
        </Label>
        <div className="flex items-center gap-2">
          <Select
            value={values.vendorId}
            onValueChange={(val) => {
              // Come per la categoria: "" = reset spurio di Radix quando il
              // value (fornitore appena creato col "+") non ha ancora un item.
              if (!val) return;
              setValues((v) => ({ ...v, vendorId: val }));
            }}
          >
            <SelectTrigger className="flex-1 [&>span]:line-clamp-none">
              <SelectValue placeholder={t("txform.selectVendor")}>
                {selectedVendor ? (
                  <span className="flex min-w-0 items-start gap-2">
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                      style={{
                        background: pickColor(
                          selectedVendor.id,
                          selectedVendor.color ?? undefined
                        ),
                      }}
                    />
                    <span className="line-clamp-2 min-w-0">
                      {localizedVendorName(selectedVendor.name)}
                    </span>
                  </span>
                ) : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {sortedVendors.length === 0 ? (
                <div className="px-3 py-2 text-sm text-muted-foreground">
                  {t("txform.noVendors")}
                </div>
              ) : (
                sortedVendors.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    <span className="flex min-w-0 items-start gap-2">
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        style={{ background: pickColor(v.id, v.color ?? undefined) }}
                      />
                      <span className="min-w-0 break-words">
                        {localizedVendorName(v.name)}
                        {v.isSystem ? (
                          <span className="ml-1 text-[10px] text-muted-foreground">
                            ({t("vendors.system")})
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          <SearchPicker
            items={vendorSearchItems}
            currentId={values.vendorId}
            placeholder={t("txform.searchVendorPlaceholder")}
            title={t("txform.searchVendorTitle")}
            ariaLabel={t("txform.searchVendorAria")}
            emptyText={t("txform.noVendorMatch")}
            onSelect={(id) =>
              setValues((vals) => ({ ...vals, vendorId: id }))
            }
          />
          {createVendor ? (
            <QuickCreateVendorButton
              vendors={sourceVendors}
              onCreateVendor={createVendor}
              onSelected={(v) =>
                setValues((vals) => ({ ...vals, vendorId: v.id }))
              }
            />
          ) : null}
        </div>
        {createVendor ? (
          <p className="text-[11px] text-muted-foreground">
            {t("txform.venHintA")}
            <strong>{t("txform.lens")}</strong>
            {t("txform.venHintB")}
            <strong>+</strong>
            {t("txform.venHintC")}
            <strong>{t("txform.unknownName")}</strong>
            {t("txform.venHintD")}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">{t("common.notes")}</Label>
        <Textarea
          id="notes"
          value={values.notes}
          onChange={(e) =>
            setValues((v) => ({ ...v, notes: e.target.value }))
          }
          placeholder={t("txform.notesPlaceholder")}
        />
      </div>

      <label className="flex items-center gap-3 rounded-xl bg-secondary/50 px-3 py-2.5 cursor-pointer">
        <Checkbox
          checked={values.checked}
          onCheckedChange={(c) =>
            setValues((v) => ({ ...v, checked: Boolean(c) }))
          }
        />
        <span className="text-sm">{t("txform.verify")}</span>
      </label>

      {/* Pianificato + ricorrenza — solo in creazione (onSubmitPlanned) */}
      {showPlanned ? (
        <div className="space-y-3 rounded-xl border border-border/60 bg-secondary/30 p-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <Checkbox
              checked={values.planned}
              onCheckedChange={(c) =>
                setValues((v) => ({ ...v, planned: Boolean(c) }))
              }
            />
            <span className="text-sm font-medium">{t("txform.planned")}</span>
          </label>
          {values.planned ? (
            <div className="space-y-3 pl-1">
              <p className="text-[11px] text-muted-foreground">
                {t("txform.plannedHint")}
              </p>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("txform.repeat")}</Label>
                <Select
                  value={recurFreq}
                  onValueChange={(v) =>
                    setRecurFreq(v as "none" | RecurrenceFrequency)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      {t("txform.repeatNone")}
                    </SelectItem>
                    <SelectItem value="weekly">
                      {t("txform.freqWeekly")}
                    </SelectItem>
                    <SelectItem value="monthly">
                      {t("txform.freqMonthly")}
                    </SelectItem>
                    <SelectItem value="quarterly">
                      {t("txform.freqQuarterly")}
                    </SelectItem>
                    <SelectItem value="yearly">
                      {t("txform.freqYearly")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {recurFreq !== "none" ? (
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("txform.endMode")}</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={endMode}
                      onValueChange={(v) =>
                        v && setEndMode(v as "never" | "count" | "until")
                      }
                    >
                      <SelectTrigger className="w-48">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {/* Ordine voluto: si ragiona per "fino a quando", non
                            per "quante volte". */}
                        <SelectItem value="until">
                          {t("txform.endUntil")}
                        </SelectItem>
                        <SelectItem value="never">
                          {t("txform.endNever")}
                        </SelectItem>
                        <SelectItem value="count">
                          {t("txform.endCount")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    {endMode === "never" ? null : endMode === "count" ? (
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_OCCURRENCES}
                        value={recurCount}
                        onChange={(e) =>
                          setRecurCount(
                            Math.max(
                              1,
                              Math.min(
                                MAX_OCCURRENCES,
                                parseInt(e.target.value, 10) || 1
                              )
                            )
                          )
                        }
                        className="w-24 font-numeric"
                      />
                    ) : (
                      <Input
                        type="date"
                        value={effectiveUntil}
                        min={values.date}
                        onChange={(e) => setRecurUntil(e.target.value)}
                        className="flex-1"
                      />
                    )}
                  </div>
                </div>
              ) : null}
              {/* Anteprima onesta: dice quando arriverà il PRIMO movimento e
                  che gli altri nascono a loro tempo, non subito. */}
              <p className="text-[11px] text-primary">
                {!recurrence
                  ? t("txform.occurrencesPreviewOne", {
                      first: formatDate(values.date),
                    })
                  : recurrence.endDate
                    ? t("txform.recurrencePreview", {
                        n: previewCount,
                        first: formatDate(values.date),
                        last: formatDate(recurrence.endDate),
                      })
                    : t("txform.recurrencePreviewNoEnd", {
                        first: formatDate(values.date),
                      })}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
        ) : null}
        <Button
          type="submit"
          data-tour="tx-save"
          disabled={submitting || !canSubmit}
          variant="default"
          size="lg"
        >
          {submitting ? t("txform.saving") : submitLabel ?? t("txform.save")}
        </Button>
      </div>
    </form>
  );
}
