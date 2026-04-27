"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Search, ListChecks } from "lucide-react";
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
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useToast } from "@/components/ui/toaster";
import { formatDate, formatMoney, monthKey, MONTHS_IT } from "@/lib/utils";
import type { Category, Transaction, TransactionKind } from "@/lib/types";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";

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
  // Solo due stati: spuntato → solo verificati. Non spuntato → solo NON verificati.
  // Niente "tutti": l'utente lo vuole come switch binario.
  const [showVerifiedOnly, setShowVerifiedOnly] =
    React.useState<boolean>(false);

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

  // Search "smart": tokenizza per spazi, ogni token deve matchare ALMENO UNO
  // dei campi (vendor, conto, categoria, categoria-padre, note, data, importo
  // sia in numero raw che formattato). Tutti i token devono matchare (AND su
  // token, OR sui campi). Esempi:
  //  - "esselunga"            → tutti i mov. con vendor Esselunga
  //  - "esselunga principale" → mov. di Esselunga sul conto Principale
  //  - "100 esselunga aprile" → Esselunga ad aprile per ~100€
  const searchableText = React.useCallback(
    (t: Transaction): string => {
      const acc = accountById.get(t.accountId);
      const cat = t.categoryId ? categoryById.get(t.categoryId) : null;
      const parent = cat?.parentId ? categoryById.get(cat.parentId) : null;
      const parts: string[] = [
        t.vendor,
        acc?.name ?? "",
        cat?.name ?? "",
        parent?.name ?? "",
        t.notes ?? "",
        t.date, // ISO yyyy-mm-dd
        formatDate(t.date), // testuale italiano
        String(t.amount), // numero raw
        formatMoney(t.amount), // formattato es. "24,50 €"
        t.kind === "income" ? "entrata" : "uscita",
        t.checked ? "verificato" : "da verificare",
      ];
      return parts.join(" ").toLowerCase();
    },
    [accountById, categoryById]
  );

  const filtered = React.useMemo(() => {
    const tokens = search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return store.transactions
      .filter((t) => !selectedAccountId || t.accountId === selectedAccountId)
      .filter((t) => kindFilter === "all" || t.kind === kindFilter)
      .filter((t) =>
        !allowedCategoryIds
          ? true
          : t.categoryId
            ? allowedCategoryIds.has(t.categoryId)
            : false
      )
      .filter((t) =>
        vendorFilter === "all" ? true : t.vendorId === vendorFilter
      )
      .filter((t) =>
        yearFilter === "all"
          ? true
          : new Date(t.date).getFullYear().toString() === yearFilter
      )
      .filter((t) => monthFilter === "all" || monthKey(t.date) === monthFilter)
      .filter((t) => (showVerifiedOnly ? t.checked : !t.checked))
      .filter((t) => {
        if (tokens.length === 0) return true;
        const hay = searchableText(t);
        return tokens.every((tok) => hay.includes(tok));
      });
  }, [
    store.transactions,
    selectedAccountId,
    kindFilter,
    allowedCategoryIds,
    vendorFilter,
    yearFilter,
    monthFilter,
    search,
    showVerifiedOnly,
    searchableText,
  ]);

  const totals = React.useMemo(() => {
    const income = filtered
      .filter((t) => t.kind === "income")
      .reduce((s, t) => s + t.amount, 0);
    const expense = filtered
      .filter((t) => t.kind === "expense")
      .reduce((s, t) => s + t.amount, 0);
    return { income, expense, balance: income - expense };
  }, [filtered]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of filtered) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    return Array.from(map.entries()).sort((a, b) =>
      a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0
    );
  }, [filtered]);

  const handleSubmit = async (values: any) => {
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

  return (
    <div>
      <PageHeader
        title="Movimenti"
        description={`Entrate e uscite di "${selectedLabel}", filtrabili per fornitore, categoria, anno, mese e stato.`}
        accountSwitcher={<AccountSwitcher />}
        actions={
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
        }
      />

      <Card className="mb-4">
        <CardContent className="p-4 md:p-5">
          {/* RIGA 1 — Search + tipo + checkbox verificati */}
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca: anche più parole insieme (fornitore, conto, categoria, note, data, importo)…"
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
              {/* Checkbox binaria: spuntato = solo verificati, non spuntato =
                  solo NON verificati. Niente "Tutti": l'utente vuole forzare
                  la scelta tra le due liste. */}
              <label
                className="flex h-full w-full items-center justify-start gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-secondary transition-colors cursor-pointer"
                title="Spuntato: vedi solo i verificati. Non spuntato: vedi solo i non verificati."
              >
                <Checkbox
                  checked={showVerifiedOnly}
                  onCheckedChange={(c) => setShowVerifiedOnly(Boolean(c))}
                />
                <span>Solo verificati</span>
              </label>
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
            <Badge variant="outline">{filtered.length} movimenti</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-2 md:p-3">
          {grouped.length === 0 ? (
            <EmptyState
              icon={ListChecks}
              title="Nessun movimento corrispondente"
              description="Prova a modificare i filtri oppure aggiungi un nuovo movimento."
              action={{
                label: "Nuovo movimento",
                onClick: () => {
                  setEditing(null);
                  setOpen(true);
                },
              }}
              className="m-2"
            />
          ) : (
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
                  {items.map((t) => (
                    <TransactionRow
                      key={t.id}
                      transaction={t}
                      category={
                        store.categories.find((c) => c.id === t.categoryId) ??
                        undefined
                      }
                      account={accountById.get(t.accountId)}
                      onToggle={() => store.toggleCheck(t.id)}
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
                  ))}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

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
    </div>
  );
}
