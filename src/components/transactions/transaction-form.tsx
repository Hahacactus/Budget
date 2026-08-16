"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import {
  ArrowDownRight,
  ArrowUpRight,
  Plus,
  FolderPlus,
  Store as StoreIcon,
} from "lucide-react";
import {
  SearchPicker,
  type SearchPickerItemBase,
} from "@/components/ui/search-picker";
import { nextAvailableColor } from "@/lib/color-picker";
import { pickColor } from "@/components/charts/colors";
import { IconPicker } from "@/components/ui/icon-picker";
import { AlertTriangle } from "lucide-react";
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
import { cn, formatDate, isCoarsePointer } from "@/lib/utils";
import { ChevronDown, Palette } from "lucide-react";
import { CATEGORY_PALETTE } from "@/components/charts/colors";
import { getSystemVendorId, localizedVendorName } from "@/lib/seed";
import { getCurrency } from "@/lib/i18n/runtime";
import { useT } from "@/lib/i18n/locale-context";
import { useSharedScope } from "@/lib/groups/scope-context";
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
  onCreateCategory?: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId?: string | null;
  }) => Promise<Category>;
  /** Crea al volo un nuovo fornitore dal popover inline. Se assente, l'icona
   *  "+" accanto al selettore non compare. Deve restituire l'oggetto Vendor
   *  appena creato così possiamo auto-selezionarlo nel form. */
  onCreateVendor?: (input: {
    name: string;
    color?: string;
    icon?: string | null;
    notes?: string;
  }) => Promise<Vendor>;
  onCancel?: () => void;
  submitLabel?: string;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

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
  // Sistema-vendor dell'utente corrente: usato come fallback quando il
  // movimento non ha un fornitore esplicito. È specifico per utente (in
  // multi-tenant ognuno ha il suo "Sconosciuto" con uuid diverso).
  const systemVendorId = React.useMemo(
    () => getSystemVendorId(vendors),
    [vendors]
  );
  const [values, setValues] = React.useState<TransactionFormValues>(() =>
    defaults(initial, defaultAccountId, systemVendorId)
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Conti CONDIVISI con permesso modifica (dal gruppo): selezionabili solo in
  // CREAZIONE. Selezionandone uno il form si adatta: categorie del
  // proprietario (senza le nascoste), niente fornitore/verificato/ricorrenza
  // (il movimento nasce sul suo conto via RPC — vedi il routing nel chiamante).
  const shareCtx = useSharedScope();
  const sharedEditable = React.useMemo(
    () =>
      !isEditing && shareCtx.enabled && shareCtx.shared
        ? shareCtx.shared.accounts.filter((s) =>
            shareCtx.editableAccountIds.has(s.account.id)
          )
        : [],
    [isEditing, shareCtx]
  );
  const isSharedTarget = sharedEditable.some(
    (s) => s.account.id === values.accountId
  );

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
  // filtrate dalle nascoste lato server).
  const sourceCategories = isSharedTarget
    ? shareCtx.categoriesByEditableAccount.get(values.accountId) ?? []
    : categories;
  const visibleCategories = sourceCategories.filter(
    (c) => c.kind === values.kind
  );
  const selectedAccount =
    accounts.find((a) => a.id === values.accountId) ??
    sharedEditable.find((s) => s.account.id === values.accountId)?.account;
  const selectedVendor = vendors.find((v) => v.id === values.vendorId);

  const groupedCategories = React.useMemo(() => {
    const tops = visibleCategories.filter((c) => !c.parentId);
    const result: Array<{ category: Category; depth: number }> = [];
    for (const top of tops) {
      result.push({ category: top, depth: 0 });
      const children = visibleCategories.filter((c) => c.parentId === top.id);
      for (const child of children) {
        result.push({ category: child, depth: 1 });
      }
    }
    const visibleIds = new Set(visibleCategories.map((c) => c.id));
    const orphans = visibleCategories.filter(
      (c) => c.parentId && !visibleIds.has(c.parentId)
    );
    for (const o of orphans) {
      result.push({ category: o, depth: 0 });
    }
    return result;
  }, [visibleCategories]);

  // Ordina i vendor: sistema in fondo, gli altri per nome.
  const sortedVendors = React.useMemo(() => {
    const list = vendors.slice();
    list.sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [vendors]);

  const selectedCategory = visibleCategories.find(
    (c) => c.id === values.categoryId
  );
  const selectedCategoryParent = selectedCategory?.parentId
    ? visibleCategories.find((c) => c.id === selectedCategory.parentId)
    : null;

  React.useEffect(() => {
    if (!values.categoryId) return;
    const cat = categories.find((c) => c.id === values.categoryId);
    // Azzera SOLO su cambio Entrata/Uscita (categoria esiste ma di kind
    // diverso). Se la categoria non è in lista può essere appena creata dal
    // "+" e non ancora propagata dallo store: azzerarla qui perderebbe la
    // selezione automatica post-creazione.
    if (cat && cat.kind !== values.kind) {
      setValues((v) => ({ ...v, categoryId: null }));
    }
  }, [values.kind, values.categoryId, categories]);

  React.useEffect(() => {
    if (
      !accounts.find((a) => a.id === values.accountId) &&
      !sharedEditable.find((s) => s.account.id === values.accountId)
    ) {
      setValues((v) => ({ ...v, accountId: defaultAccountId }));
    }
  }, [accounts, sharedEditable, values.accountId, defaultAccountId]);

  // Se il vendor selezionato non esiste più (es. eliminato in un'altra tab),
  // ritorniamo sul "Sconosciuto" dell'utente senza bloccare l'utente.
  // NB: scatta solo quando cambia la LISTA (values letto via updater, non
  // nelle deps): se fosse legato anche a vendorId, il fornitore appena creato
  // col "+" verrebbe resettato prima che la lista aggiornata arrivi in prop.
  React.useEffect(() => {
    setValues((v) =>
      vendors.find((x) => x.id === v.vendorId)
        ? v
        : { ...v, vendorId: systemVendorId }
    );
  }, [vendors, systemVendorId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.amount || values.amount <= 0) return;
    // Sui conti condivisi il fornitore non esiste (è del proprietario).
    if (!isSharedTarget && !values.vendorId) return; // safety: obbligatorio
    if (!values.categoryId) return; // safety: anche la categoria è obbligatoria
    setSubmitting(true);
    try {
      // Denormalizza il nome dal vendor selezionato così il chiamante non
      // deve preoccuparsi di mantenerli sincronizzati.
      const vendorName =
        vendors.find((v) => v.id === values.vendorId)?.name ?? "";
      const finalValues = { ...values, vendor: vendorName };
      // Path pianificato (solo creazione): il chiamante genera le N occorrenze.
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
    !!values.categoryId;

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
      {accounts.length > 1 || sharedEditable.length > 0 ? (
        <div className="space-y-1.5">
          <Label>{t("txform.account")}</Label>
          <Select
            value={values.accountId}
            onValueChange={(val) =>
              setValues((v) => ({ ...v, accountId: val }))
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
              {accounts.map((a) => (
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
              {t("sharing.sharedAddNote")}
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
            value={values.amount === 0 ? "" : values.amount}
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
            <SelectTrigger className="flex-1">
              <SelectValue placeholder={t("txform.selectCategory")}>
                {selectedCategory ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        background: pickColor(
                          selectedCategory.id,
                          selectedCategory.color ?? undefined
                        ),
                      }}
                    />
                    {selectedCategoryParent ? (
                      <span className="text-muted-foreground">
                        {selectedCategoryParent.name} ›{" "}
                      </span>
                    ) : null}
                    {selectedCategory.name}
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
                      className="flex items-center gap-2"
                      style={{ paddingLeft: depth * 14 }}
                    >
                      {depth > 0 ? (
                        <span className="text-muted-foreground text-xs">↳</span>
                      ) : null}
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: pickColor(c.id, c.color ?? undefined) }}
                      />
                      {c.name}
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
          {onCreateCategory && !isSharedTarget ? (
            // Il "+" crea categorie MIE: su un conto condiviso le categorie
            // sono del proprietario → niente quick-create.
            <QuickCreateCategoryButton
              kind={values.kind}
              categories={categories}
              onCreateCategory={onCreateCategory}
              onSelected={(c) =>
                setValues((v) => ({ ...v, categoryId: c.id }))
              }
            />
          ) : null}
        </div>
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

      {/* Fornitore — Select obbligatorio (non sui conti condivisi: i
          fornitori sono del proprietario, il movimento nasce senza) */}
      <div className={isSharedTarget ? "hidden" : "space-y-1.5"}>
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
            <SelectTrigger className="flex-1">
              <SelectValue placeholder={t("txform.selectVendor")}>
                {selectedVendor ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        background: pickColor(
                          selectedVendor.id,
                          selectedVendor.color ?? undefined
                        ),
                      }}
                    />
                    {localizedVendorName(selectedVendor.name)}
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
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: pickColor(v.id, v.color ?? undefined) }}
                      />
                      {localizedVendorName(v.name)}
                      {v.isSystem ? (
                        <span className="ml-1 text-[10px] text-muted-foreground">
                          ({t("vendors.system")})
                        </span>
                      ) : null}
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
          {onCreateVendor ? (
            <QuickCreateVendorButton
              vendors={vendors}
              onCreateVendor={onCreateVendor}
              onSelected={(v) =>
                setValues((vals) => ({ ...vals, vendorId: v.id }))
              }
            />
          ) : null}
        </div>
        {onCreateVendor ? (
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

      {isSharedTarget ? null : (
        <label className="flex items-center gap-3 rounded-xl bg-secondary/50 px-3 py-2.5 cursor-pointer">
          <Checkbox
            checked={values.checked}
            onCheckedChange={(c) =>
              setValues((v) => ({ ...v, checked: Boolean(c) }))
            }
          />
          <span className="text-sm">{t("txform.verify")}</span>
        </label>
      )}

      {/* Pianificato + ricorrenza — solo in creazione (onSubmitPlanned) */}
      {showPlanned && !isSharedTarget ? (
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

// -----------------------------------------------------------------------------
// QuickCreateCategoryButton: stesso popover di prima per creare categoria al
// volo dal form. Eredita il kind dal movimento e supporta creazione di un
// nuovo padre + figlia in un solo passo.
// -----------------------------------------------------------------------------

const QUICK_NO_PARENT = "__none__";

/** Classi del pannello di creazione al volo, condivise dai due gemelli.
 *
 *  🔴 **`side="bottom"` e contenuto CORTO sono la stessa correzione.** Radix
 *  ribalta il pannello quando non ci sta: da sopra copriva il campo su cui si
 *  stava scrivendo, da sotto usciva dallo schermo e chiedeva uno scorrimento
 *  interno che dentro il blocco dello scroll del dialog non funziona sempre.
 *  Tutti e tre i sintomi segnalati («va sopra, va sotto, non scorre») nascono
 *  dall'ALTEZZA: accorciato, il pannello ci sta e il problema non si pone.
 *
 *  ⚠️ NIENTE `Popover.Portal`: dentro un Dialog il contenuto portato fuori dal
 *  DOM non è scorribile al tocco (`react-remove-scroll` blocca il `touchmove`
 *  fuori dal nodo che tiene il lock). Inline resta dentro il lock. */
const QC_CONTENT_CLASS = cn(
  "z-50 w-[min(20rem,calc(100vw-1.5rem))] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-soft-lg",
  "max-h-[min(28rem,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain",
  "data-[state=open]:animate-in data-[state=closed]:animate-out",
  "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
);

/** Colore e icona, richiudibili.
 *
 *  🔴 **Sul telefono partono CHIUSI.** Otto pallini e una griglia di icone
 *  spingevano «Crea e usa» sotto la piega: si arrivava a un pannello dove la
 *  cosa da fare non si vedeva, e per trovarla bisognava scorrere dentro un
 *  contenitore che a volte non scorreva. Sono due scelte facoltative — un
 *  colore c'è già, scelto fra quelli liberi — e vanno dietro un tocco, non
 *  davanti al bottone che serve a tutti.
 *  Col mouse restano aperti: lì lo spazio c'è e il pannello non si ribalta. */
function ColoreEIcona({
  color,
  onColor,
  icon,
  onIcon,
  size = "normale",
}: {
  color: string;
  onColor: (c: string) => void;
  icon: string | null;
  onIcon: (i: string | null) => void;
  size?: "normale" | "compatto";
}) {
  const t = useT();
  const [aperto, setAperto] = React.useState(() => !isCoarsePointer());
  const pallino = size === "compatto" ? "h-5 w-5" : "h-6 w-6";

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => setAperto((a) => !a)}
        aria-expanded={aperto}
        className="flex w-full items-center gap-1.5 rounded-lg py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <Palette className="h-3.5 w-3.5" />
        {t("txform.qcColorIcon")}
        {/* L'anteprima accanto all'etichetta: a pannello chiuso è l'unica cosa
            che dice quale colore verrà usato, e toglie la voglia di aprirlo. */}
        <span
          className="h-3 w-3 rounded-full border border-border"
          style={{ background: color }}
        />
        <ChevronDown
          className={cn(
            "ml-auto h-3.5 w-3.5 transition-transform",
            aperto && "rotate-180"
          )}
        />
      </button>
      {aperto ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_PALETTE.slice(0, 8).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onColor(c)}
                className={cn(
                  pallino,
                  "rounded-full border-2 transition-transform",
                  color.toLowerCase() === c.toLowerCase()
                    ? "border-foreground scale-110"
                    : "border-transparent hover:scale-105"
                )}
                style={{ background: c }}
                aria-label={t("txform.colorAria", { c })}
              />
            ))}
          </div>
          <IconPicker value={icon} onChange={onIcon} />
        </div>
      ) : null}
    </div>
  );
}

/** I due bottoni in fondo al pannello.
 *
 *  ⚠️ Larghezza uguale e affiancati sul telefono: allineati a destra, «Crea e
 *  usa» finiva in un angolo mentre il pollice sta al centro. */
function QuickCreateAzioni({
  onConferma,
  disabled,
  etichetta,
}: {
  onConferma: () => void;
  disabled: boolean;
  etichetta: string;
}) {
  const t = useT();
  return (
    <div className="flex gap-2 pt-1">
      <Popover.Close asChild>
        <Button type="button" size="sm" variant="outline" className="flex-1">
          {t("common.cancel")}
        </Button>
      </Popover.Close>
      <Button
        type="button"
        size="sm"
        className="flex-1"
        onClick={onConferma}
        disabled={disabled}
      >
        {etichetta}
      </Button>
    </div>
  );
}

export function QuickCreateCategoryButton({
  kind,
  categories,
  onCreateCategory,
  onSelected,
}: {
  kind: TransactionKind;
  categories: Category[];
  onCreateCategory: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId?: string | null;
  }) => Promise<Category>;
  onSelected: (c: Category) => void;
}) {
  const t = useT();
  const [open, setOpen] = React.useState(false);
  // Colori già usati dalle categorie esistenti dello stesso kind → preset
  // automatico su un colore libero invece del solito CATEGORY_PALETTE[0] (blu).
  const usedColorsByKind = React.useMemo(
    () => categories.filter((c) => c.kind === kind).map((c) => c.color),
    [categories, kind]
  );
  const usedColorsByKindParents = React.useMemo(
    () =>
      categories
        .filter((c) => c.kind === kind && !c.parentId)
        .map((c) => c.color),
    [categories, kind]
  );
  const initialColor = nextAvailableColor(usedColorsByKind, categories.length);
  const initialParentColor = nextAvailableColor(
    usedColorsByKindParents,
    categories.length
  );
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState<string>(initialColor);
  const [icon, setIcon] = React.useState<string | null>(null);
  const [parentId, setParentId] = React.useState<string | null>(null);
  const [newParentMode, setNewParentMode] = React.useState(false);
  const [newParentName, setNewParentName] = React.useState("");
  const [newParentColor, setNewParentColor] = React.useState<string>(
    initialParentColor
  );
  const [newParentIcon, setNewParentIcon] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const parentCandidates = categories.filter(
    (c) => c.kind === kind && !c.parentId
  );

  // Pannello duplicati: prima di creare, se esiste già una categoria con lo
  // stesso nome+kind+padre, chiediamo conferma.
  const [confirmDup, setConfirmDup] = React.useState<Category[] | null>(null);

  const reset = () => {
    setName("");
    setColor(nextAvailableColor(usedColorsByKind, categories.length));
    setParentId(null);
    setNewParentMode(false);
    setNewParentName("");
    setNewParentColor(
      nextAvailableColor(usedColorsByKindParents, categories.length)
    );
    setNewParentIcon(null);
    setSubmitting(false);
    setConfirmDup(null);
  };

  React.useEffect(() => {
    if (parentId && !parentCandidates.find((c) => c.id === parentId)) {
      setParentId(null);
    }
  }, [parentId, parentCandidates]);

  const findDuplicates = (
    n: string,
    parent: string | null
  ): Category[] => {
    const needle = n.toLowerCase().trim();
    return categories.filter(
      (c) =>
        c.kind === kind &&
        (c.parentId ?? null) === parent &&
        c.name.toLowerCase().trim() === needle
    );
  };

  const doCreate = async (effectiveParentId: string | null) => {
    setSubmitting(true);
    try {
      let resolvedParentId = effectiveParentId;
      if (newParentMode) {
        const parent = await onCreateCategory({
          name: newParentName.trim(),
          kind,
          color: newParentColor,
          icon: newParentIcon,
          parentId: null,
        });
        // Sotto-categoria opzionale: se non indicata, creiamo SOLO la categoria
        // (il padre) e la usiamo — niente figlia forzata.
        if (!name.trim()) {
          onSelected(parent);
          reset();
          setOpen(false);
          return;
        }
        resolvedParentId = parent.id;
      }
      const created = await onCreateCategory({
        name: name.trim(),
        kind,
        color,
        icon,
        parentId: resolvedParentId,
      });
      onSelected(created);
      reset();
      setOpen(false);
    } catch {
      setSubmitting(false);
    }
  };

  // NB: NON è un submit di <form>. Il popover è renderizzato INLINE (senza
  // Popover.Portal, per lo scroll su iOS) dentro il <form> del movimento: un
  // <form> annidato è HTML invalido e il submit interno faceva collassare il
  // form esterno chiudendo il dialog SENZA creare nulla. Qui è un <div> e la
  // creazione parte da onClick/Enter.
  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (newParentMode) {
      // In modalità nuovo padre serve solo il nome del padre; la sotto-cat è
      // opzionale. Non controlliamo i duplicati (il padre non esiste ancora).
      if (!newParentName.trim()) return;
    } else {
      if (!trimmed) return;
      const dups = findDuplicates(trimmed, parentId);
      if (dups.length > 0) {
        setConfirmDup(dups);
        return;
      }
    }
    await doCreate(parentId);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl border border-input bg-card shadow-inset shrink-0",
            "hover:bg-secondary transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          )}
          aria-label={t("txform.qcCreateCategory")}
          title={t("txform.qcCreateCategory")}
        >
          <Plus className="h-4 w-4 text-muted-foreground" />
        </button>
      </Popover.Trigger>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className={QC_CONTENT_CLASS}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FolderPlus className="h-3.5 w-3.5 text-primary" />
              {t("txform.qcNewCategory")}
              <span className="ml-auto text-[11px] font-normal text-muted-foreground">
                {kind === "income"
                  ? t("common.typeIncome")
                  : t("common.typeExpense")}
              </span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-cat-name" className="text-xs">
                {newParentMode ? t("txform.qcSubName") : t("common.name")}{" "}
                {newParentMode ? (
                  <span className="text-muted-foreground">
                    {t("txform.optional")}
                  </span>
                ) : null}
              </Label>
              <Input
                id="quick-cat-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  newParentMode
                    ? t("txform.qcSubNamePlaceholder")
                    : t("txform.qcCatNamePlaceholder")
                }
                // 🔴 Niente autofocus al tocco. Apriva la tastiera nell'istante
                // in cui il pannello si posizionava: l'altezza disponibile si
                // dimezzava, Radix lo ribaltava sopra al bottone e finiva a
                // coprire proprio il campo da compilare. È la stessa regola già
                // applicata in category-form, vendor-form e new-portfolio —
                // qui era l'unico posto rimasto senza.
                autoFocus={!isCoarsePointer()}
                // In modalità "nuovo padre" la sotto-categoria è OPZIONALE:
                // si può creare la categoria (il padre) da sola.
                required={!newParentMode}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    void handleSubmit();
                  }
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">
                {t("txform.parentCategory")}{" "}
                <span className="text-muted-foreground">
                  {t("txform.optional")}
                </span>
              </Label>
              <div className="flex items-center gap-1.5">
                <Select
                  value={parentId ?? QUICK_NO_PARENT}
                  onValueChange={(v) => {
                    setNewParentMode(false);
                    setParentId(v === QUICK_NO_PARENT ? null : v);
                  }}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={QUICK_NO_PARENT}>
                      {t("txform.noneTopLevel")}
                    </SelectItem>
                    {parentCandidates.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <span className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: pickColor(p.id, p.color ?? undefined) }}
                          />
                          {p.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {parentCandidates.length > 0 ? (
                  <SearchPicker
                    items={parentCandidates.map<SearchPickerItemBase>(
                      (p) => ({
                        id: p.id,
                        name: p.name,
                        color: p.color ?? undefined,
                      })
                    )}
                    currentId={parentId ?? ""}
                    placeholder={t("txform.searchParentPlaceholder")}
                    title={t("txform.searchParentTitle")}
                    ariaLabel={t("txform.searchParentAria")}
                    emptyText={t("txform.noParentMatch")}
                    triggerSize="compact"
                    onSelect={(id) => {
                      setNewParentMode(false);
                      setParentId(id);
                    }}
                  />
                ) : null}
                {/* "+" per creare un NUOVO padre — coerente col resto dell'app,
                    al posto della vecchia voce blu "Crea nuovo padre". */}
                <button
                  type="button"
                  onClick={() =>
                    setNewParentMode((m) => {
                      const next = !m;
                      if (next) setParentId(null);
                      return next;
                    })
                  }
                  aria-pressed={newParentMode}
                  aria-label={t("txform.createNewParent")}
                  title={t("txform.createNewParent")}
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                    "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 focus:ring-offset-background",
                    newParentMode
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-card text-muted-foreground hover:bg-secondary"
                  )}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
            {newParentMode ? (
              <div className="space-y-2 rounded-lg border border-primary/30 bg-accent/40 p-2.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-primary">
                  {t("txform.newParent")}
                </p>
                <Input
                  value={newParentName}
                  onChange={(e) => setNewParentName(e.target.value)}
                  placeholder={t("txform.newParentPlaceholder")}
                  required
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleSubmit();
                    }
                  }}
                />
                <ColoreEIcona
                  color={newParentColor}
                  onColor={setNewParentColor}
                  icon={newParentIcon}
                  onIcon={setNewParentIcon}
                  size="compatto"
                />
              </div>
            ) : null}
            <ColoreEIcona
              color={color}
              onColor={setColor}
              icon={icon}
              onIcon={setIcon}
            />
            {confirmDup && confirmDup.length > 0 ? (
              <div className="rounded-lg border border-warn/40 bg-warn-soft/60 px-2 py-2 text-[11px] space-y-1.5">
                <p className="flex items-center gap-1 font-medium">
                  <AlertTriangle className="h-3 w-3 text-warn" />
                  {t("txform.dupCatTitle")}
                </p>
                <p className="text-muted-foreground">
                  {t("txform.dupCatBody")}
                </p>
                <div className="flex justify-end gap-1.5 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmDup(null)}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setConfirmDup(null);
                      void doCreate(parentId);
                    }}
                    disabled={submitting}
                  >
                    {t("txform.createAnyway")}
                  </Button>
                </div>
              </div>
            ) : null}
            <QuickCreateAzioni
              onConferma={() => void handleSubmit()}
              disabled={
                submitting ||
                (newParentMode ? !newParentName.trim() : !name.trim()) ||
                !!confirmDup
              }
              etichetta={
                submitting
                  ? t("txform.creating")
                  : newParentMode
                    ? name.trim()
                      ? t("txform.createParentChild")
                      : t("txform.createAndUse")
                    : parentId
                      ? t("txform.createSubAndUse")
                      : t("txform.createAndUse")
              }
            />
          </div>
        </Popover.Content>
    </Popover.Root>
  );
}

// -----------------------------------------------------------------------------
// QuickCreateVendorButton: popover gemello del category. Crea un nuovo Vendor
// al volo e lo seleziona automaticamente nel form.
// -----------------------------------------------------------------------------

export function QuickCreateVendorButton({
  vendors,
  onCreateVendor,
  onSelected,
}: {
  vendors: Vendor[];
  onCreateVendor: (input: {
    name: string;
    color?: string;
    icon?: string | null;
    notes?: string;
  }) => Promise<Vendor>;
  onSelected: (v: Vendor) => void;
}) {
  const t = useT();
  const [open, setOpen] = React.useState(false);
  // Auto-color: primo colore palette non usato tra i fornitori esistenti.
  // Evita il "tutto blu" su creazioni successive.
  const usedColors = React.useMemo(
    () => vendors.map((v) => v.color),
    [vendors]
  );
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState<string>(() =>
    nextAvailableColor(usedColors, vendors.length)
  );
  const [icon, setIcon] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  // Confirm dialog inline per duplicati: prima bloccava, ora chiede conferma.
  const [confirmDup, setConfirmDup] = React.useState<Vendor[] | null>(null);

  const reset = () => {
    setName("");
    setColor(nextAvailableColor(usedColors, vendors.length));
    setSubmitting(false);
    setError(null);
    setConfirmDup(null);
  };

  const findDuplicates = (n: string): Vendor[] => {
    const needle = n.toLowerCase().trim();
    if (!needle) return [];
    return vendors.filter(
      (v) => v.name.toLowerCase().trim() === needle
    );
  };

  const doCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      const created = await onCreateVendor({ name: trimmed, color, icon });
      onSelected(created);
      reset();
      setOpen(false);
    } catch (err) {
      setError(String((err as Error)?.message ?? err));
      setSubmitting(false);
    }
  };

  // Come per la categoria: NON è un submit di <form> (form annidato invalido
  // dentro il form del movimento) — parte da onClick/Enter su un <div>.
  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const dups = findDuplicates(trimmed);
    if (dups.length > 0) {
      setConfirmDup(dups);
      return;
    }
    await doCreate();
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl border border-input bg-card shadow-inset shrink-0",
            "hover:bg-secondary transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          )}
          aria-label={t("txform.qcCreateVendor")}
          title={t("txform.qcCreateVendor")}
        >
          <Plus className="h-4 w-4 text-muted-foreground" />
        </button>
      </Popover.Trigger>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className={QC_CONTENT_CLASS}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <StoreIcon className="h-3.5 w-3.5 text-primary" />
              {t("vendors.new")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-vendor-name" className="text-xs">
                {t("common.name")}
              </Label>
              <Input
                id="quick-vendor-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("txform.qcVendorNamePlaceholder")}
                autoFocus={!isCoarsePointer()}
                required
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    void handleSubmit();
                  }
                }}
              />
              {error ? (
                <p className="text-[11px] text-expense">{error}</p>
              ) : null}
            </div>
            <ColoreEIcona
              color={color}
              onColor={setColor}
              icon={icon}
              onIcon={setIcon}
            />
            {confirmDup && confirmDup.length > 0 ? (
              <div className="rounded-lg border border-warn/40 bg-warn-soft/60 px-2 py-2 text-[11px] space-y-1.5">
                <p className="flex items-center gap-1 font-medium">
                  <AlertTriangle className="h-3 w-3 text-warn" />
                  {t("txform.dupVenExists", { name: confirmDup[0].name })}
                  {confirmDup[0].isSystem ? ` (${t("vendors.system")})` : ""}
                </p>
                <p className="text-muted-foreground">{t("txform.dupVenBody")}</p>
                <div className="flex justify-end gap-1.5 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmDup(null)}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setConfirmDup(null);
                      void doCreate();
                    }}
                    disabled={submitting}
                  >
                    {t("txform.createAnyway")}
                  </Button>
                </div>
              </div>
            ) : null}
            <QuickCreateAzioni
              onConferma={() => void handleSubmit()}
              disabled={submitting || !name.trim() || !!error || !!confirmDup}
              etichetta={
                submitting ? t("txform.creating") : t("txform.createAndUse")
              }
            />
          </div>
        </Popover.Content>
    </Popover.Root>
  );
}

// -----------------------------------------------------------------------------
// SearchPicker estratto in src/components/ui/search-picker.tsx (shared)
// per riusarlo in /categories, /vendors e in coerenza con il resto dell'app.
// -----------------------------------------------------------------------------

