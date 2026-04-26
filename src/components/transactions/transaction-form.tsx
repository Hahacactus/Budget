"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { ArrowDownRight, ArrowUpRight, Plus, Sparkles } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { CATEGORY_PALETTE } from "@/components/charts/colors";
import type {
  Account,
  Category,
  Transaction,
  TransactionKind,
} from "@/lib/types";

export interface TransactionFormValues {
  date: string;
  kind: TransactionKind;
  accountId: string;
  categoryId: string | null;
  vendor: string;
  amount: number;
  notes: string;
  checked: boolean;
  receiptImage?: string | null;
}

interface TransactionFormProps {
  initial?: Partial<TransactionFormValues> | Transaction;
  categories: Category[];
  accounts: Account[];
  /** Conto suggerito quando il chiamante non ne fornisce uno via initial.
   *  Tipicamente l'accountId attualmente selezionato dal context, o il primo
   *  conto se siamo in modalità Complessivo. */
  defaultAccountId: string;
  onSubmit: (values: TransactionFormValues) => Promise<void> | void;
  /** Callback opzionale per creare al volo una nuova categoria dal popover
   *  inline. Se assente, l'icona "+" accanto al selettore non compare. Il
   *  kind viene ereditato dal kind del movimento corrente. Deve restituire
   *  l'oggetto Category creato così possiamo auto-selezionarla nel form. */
  onCreateCategory?: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
  }) => Promise<Category>;
  onCancel?: () => void;
  submitLabel?: string;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

function defaults(
  initial: Partial<TransactionFormValues> | Transaction | undefined,
  defaultAccountId: string
): TransactionFormValues {
  return {
    date: initial?.date ?? todayIso(),
    kind: (initial?.kind as TransactionKind) ?? "expense",
    accountId: initial?.accountId ?? defaultAccountId,
    categoryId: initial?.categoryId ?? null,
    vendor: initial?.vendor ?? "",
    amount: typeof initial?.amount === "number" ? initial.amount : 0,
    notes: initial?.notes ?? "",
    checked: initial?.checked ?? false,
    receiptImage: initial?.receiptImage ?? null,
  };
}

export function TransactionForm({
  initial,
  categories,
  accounts,
  defaultAccountId,
  onSubmit,
  onCreateCategory,
  onCancel,
  submitLabel = "Salva movimento",
}: TransactionFormProps) {
  const [values, setValues] = React.useState<TransactionFormValues>(() =>
    defaults(initial, defaultAccountId)
  );
  const [submitting, setSubmitting] = React.useState(false);

  const visibleCategories = categories.filter((c) => c.kind === values.kind);
  const selectedAccount = accounts.find((a) => a.id === values.accountId);

  // Ordina le categorie raggruppate per padre, così nel dropdown vediamo:
  //   Padre 1
  //     ↳ Figlia 1.1
  //     ↳ Figlia 1.2
  //   Padre 2
  // Le orfane (parentId che non esiste tra visibili) finiscono in coda come
  // top-level, per non essere "perse".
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
    // Eventuali orfane (parent eliminato in un'altra tab): in coda top-level
    const visibleIds = new Set(visibleCategories.map((c) => c.id));
    const orphans = visibleCategories.filter(
      (c) => c.parentId && !visibleIds.has(c.parentId)
    );
    for (const o of orphans) {
      result.push({ category: o, depth: 0 });
    }
    return result;
  }, [visibleCategories]);

  const selectedCategory = visibleCategories.find(
    (c) => c.id === values.categoryId
  );
  const selectedCategoryParent = selectedCategory?.parentId
    ? visibleCategories.find((c) => c.id === selectedCategory.parentId)
    : null;

  // Reset categoryId when kind changes if not compatible
  React.useEffect(() => {
    if (
      values.categoryId &&
      !visibleCategories.find((c) => c.id === values.categoryId)
    ) {
      setValues((v) => ({ ...v, categoryId: null }));
    }
  }, [values.kind, values.categoryId, visibleCategories]);

  // Se i conti cambiano (es. eliminato il conto attualmente selezionato),
  // riallineiamo all'accountId di default per non lasciare il form orfano.
  React.useEffect(() => {
    if (!accounts.find((a) => a.id === values.accountId)) {
      setValues((v) => ({ ...v, accountId: defaultAccountId }));
    }
  }, [accounts, values.accountId, defaultAccountId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.amount || values.amount <= 0) return;
    setSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Kind toggle — large, tactile */}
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
          Uscita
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
          Entrata
        </button>
      </div>

      {/* Conto — si può sempre scegliere, indipendentemente dal conto attivo
          a livello di pagina. Se c'è un solo conto, mostriamo solo l'etichetta
          per non sprecare spazio (e il valore è già fissato). */}
      {accounts.length > 1 ? (
        <div className="space-y-1.5">
          <Label>Conto</Label>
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
                  "Seleziona conto"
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
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="amount">Importo (EUR)</Label>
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
          <Label htmlFor="date">Data</Label>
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
        <Label>Categoria</Label>
        <div className="flex items-center gap-2">
          <Select
            value={values.categoryId ?? ""}
            onValueChange={(val) =>
              setValues((v) => ({ ...v, categoryId: val || null }))
            }
          >
            <SelectTrigger className="flex-1">
              <SelectValue placeholder="Seleziona categoria">
                {selectedCategory ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        background: selectedCategory.color ?? "currentColor",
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
                  Nessuna categoria disponibile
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
                        style={{ background: c.color ?? "currentColor" }}
                      />
                      {c.name}
                    </span>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          {onCreateCategory ? (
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
        {onCreateCategory ? (
          <p className="text-[11px] text-muted-foreground">
            Non trovi quella che ti serve? Click su <strong>+</strong> per
            crearla al volo.
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="vendor">Fornitore</Label>
        <Input
          id="vendor"
          type="text"
          value={values.vendor}
          onChange={(e) =>
            setValues((v) => ({ ...v, vendor: e.target.value }))
          }
          placeholder="es. Esselunga, Enel, Stipendio..."
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Note</Label>
        <Textarea
          id="notes"
          value={values.notes}
          onChange={(e) =>
            setValues((v) => ({ ...v, notes: e.target.value }))
          }
          placeholder="Aggiungi un dettaglio per ricordarti il contesto"
        />
      </div>

      <label className="flex items-center gap-3 rounded-xl bg-secondary/50 px-3 py-2.5 cursor-pointer">
        <Checkbox
          checked={values.checked}
          onCheckedChange={(c) =>
            setValues((v) => ({ ...v, checked: Boolean(c) }))
          }
        />
        <span className="text-sm">
          Verifica/Contabilizza questo movimento
        </span>
      </label>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Annulla
          </Button>
        ) : null}
        <Button type="submit" disabled={submitting} variant="default" size="lg">
          {submitting ? "Salvataggio..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Mini popover per creare una categoria al volo dal form di nuovo movimento.
// Pensato per: "sto inserendo una spesa, mi accorgo di non avere la categoria
// giusta, voglio crearla senza uscire dal flow". Eredita il kind dal movimento
// (sennò creerebbe categorie incompatibili) e usa una palette ridotta di colori.
// -----------------------------------------------------------------------------

// id sentinella per il Select padre (Radix non accetta value="")
const QUICK_NO_PARENT = "__none__";
// id sentinella che attiva la modalità "crea anche un nuovo padre"
const QUICK_NEW_PARENT = "__new__";

function QuickCreateCategoryButton({
  kind,
  categories,
  onCreateCategory,
  onSelected,
}: {
  kind: TransactionKind;
  categories: Category[];
  /** Crea una categoria e ritorna l'oggetto Category appena creato. */
  onCreateCategory: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    parentId?: string | null;
  }) => Promise<Category>;
  /** Categoria FINALE (la figlia, o l'unica se top-level): da selezionare. */
  onSelected: (c: Category) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState<string>(CATEGORY_PALETTE[0]);
  const [parentId, setParentId] = React.useState<string | null>(null);
  // Modalità "crea anche un nuovo padre al volo": l'utente non aveva il padre
  // tra le categorie esistenti e vuole crearli entrambi in un colpo solo.
  const [newParentMode, setNewParentMode] = React.useState(false);
  const [newParentName, setNewParentName] = React.useState("");
  const [newParentColor, setNewParentColor] = React.useState<string>(
    CATEGORY_PALETTE[1]
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Candidati come padre: solo top-level dello stesso kind del movimento.
  // Le sotto-categorie esistenti non possono essere padri (max 1 livello).
  const parentCandidates = categories.filter(
    (c) => c.kind === kind && !c.parentId
  );

  const reset = () => {
    setName("");
    setColor(CATEGORY_PALETTE[0]);
    setParentId(null);
    setNewParentMode(false);
    setNewParentName("");
    setNewParentColor(CATEGORY_PALETTE[1]);
    setSubmitting(false);
  };

  // Se cambia il kind del movimento esterno, il parentId scelto potrebbe non
  // essere più valido (kind incompatibile). Lo resettiamo.
  React.useEffect(() => {
    if (parentId && !parentCandidates.find((c) => c.id === parentId)) {
      setParentId(null);
    }
  }, [parentId, parentCandidates]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (newParentMode && !newParentName.trim()) return;
    setSubmitting(true);
    try {
      let effectiveParentId: string | null = parentId;
      // Step 1: se è in modalità "nuovo padre", lo creiamo PRIMA e ne usiamo
      // l'id come parentId della figlia.
      if (newParentMode) {
        const parent = await onCreateCategory({
          name: newParentName.trim(),
          kind,
          color: newParentColor,
          parentId: null,
        });
        effectiveParentId = parent.id;
      }
      // Step 2: creiamo la categoria principale (figlia se ha un parent, top-level sennò)
      const created = await onCreateCategory({
        name: trimmed,
        kind,
        color,
        parentId: effectiveParentId,
      });
      // Selezioniamo la categoria appena creata nel form esterno
      onSelected(created);
      reset();
      setOpen(false);
    } catch {
      setSubmitting(false);
    }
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
          aria-label="Crea nuova categoria al volo"
          title="Crea nuova categoria al volo"
        >
          <Plus className="h-4 w-4 text-muted-foreground" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className={cn(
            "z-50 w-72 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-soft-lg",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          )}
          // Evita che il click "fuori" propaghi e faccia chiudere anche il
          // Dialog padre (quando il form gira dentro un Dialog).
          onClick={(e) => e.stopPropagation()}
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Nuova categoria
              <span className="ml-auto text-[11px] font-normal text-muted-foreground">
                {kind === "income" ? "Entrata" : "Uscita"}
              </span>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-cat-name" className="text-xs">
                Nome
              </Label>
              <Input
                id="quick-cat-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="es. Carburante"
                autoFocus
                required
                onKeyDown={(e) => {
                  // L'Invio dentro al popover non deve far submit del form
                  // movimento esterno: il form interno cattura via onSubmit.
                  if (e.key === "Enter") e.stopPropagation();
                }}
              />
            </div>
            {/* Selettore padre: sempre visibile (anche con 0 candidati) per
                permettere di creare un nuovo padre al volo. La voce "Crea
                nuovo padre" attiva i campi inline qui sotto. */}
            <div className="space-y-1.5">
              <Label className="text-xs">
                Categoria padre{" "}
                <span className="text-muted-foreground">(opzionale)</span>
              </Label>
              <Select
                value={
                  newParentMode
                    ? QUICK_NEW_PARENT
                    : (parentId ?? QUICK_NO_PARENT)
                }
                onValueChange={(v) => {
                  if (v === QUICK_NEW_PARENT) {
                    setNewParentMode(true);
                    setParentId(null);
                  } else {
                    setNewParentMode(false);
                    setParentId(v === QUICK_NO_PARENT ? null : v);
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={QUICK_NO_PARENT}>
                    Nessuna (top-level)
                  </SelectItem>
                  {parentCandidates.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: p.color ?? "currentColor" }}
                        />
                        {p.name}
                      </span>
                    </SelectItem>
                  ))}
                  <SelectItem value={QUICK_NEW_PARENT}>
                    <span className="flex items-center gap-2 text-primary">
                      <Plus className="h-3 w-3" />
                      Crea nuovo padre…
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {/* Campi inline per creare il NUOVO PADRE in un colpo unico */}
            {newParentMode ? (
              <div className="space-y-2 rounded-lg border border-primary/30 bg-accent/40 p-2.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-primary">
                  Nuovo padre
                </p>
                <Input
                  value={newParentName}
                  onChange={(e) => setNewParentName(e.target.value)}
                  placeholder="Nome del nuovo padre, es. Casa"
                  required
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.stopPropagation();
                  }}
                />
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_PALETTE.slice(0, 8).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewParentColor(c)}
                      className={cn(
                        "h-5 w-5 rounded-full border-2 transition-transform",
                        newParentColor.toLowerCase() === c.toLowerCase()
                          ? "border-foreground scale-110"
                          : "border-transparent hover:scale-105"
                      )}
                      style={{ background: c }}
                      aria-label={`Colore ${c}`}
                    />
                  ))}
                </div>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label className="text-xs">Colore</Label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_PALETTE.slice(0, 8).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "h-6 w-6 rounded-full border-2 transition-transform",
                      color.toLowerCase() === c.toLowerCase()
                        ? "border-foreground scale-110"
                        : "border-transparent hover:scale-105"
                    )}
                    style={{ background: c }}
                    aria-label={`Colore ${c}`}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Popover.Close asChild>
                <Button type="button" size="sm" variant="ghost">
                  Annulla
                </Button>
              </Popover.Close>
              <Button
                type="submit"
                size="sm"
                disabled={
                  submitting ||
                  !name.trim() ||
                  (newParentMode && !newParentName.trim())
                }
              >
                {submitting
                  ? "Creo..."
                  : newParentMode
                    ? "Crea padre + figlia"
                    : parentId
                      ? "Crea sotto-cat. e usa"
                      : "Crea e usa"}
              </Button>
            </div>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
