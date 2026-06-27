# Fase 2 — Pagine & liste · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.
> Gate di progetto: `node_modules/.bin/tsc --noEmit -p .` + `npm run build` +
> verifica visiva (no unit test in questo repo). Commit per task, push/deploy a
> fine fase.

**Goal:** #11 pagina Conti in nav · #9 template fornitori · #10 export
categorie/fornitori · #8 cerca categorie (parità fornitori) · #3 card dashboard
cliccabili → report.

**Architecture:** Modifiche additive a pagine/lib esistenti. Nessun cambio
schema/DB. Riuso `exportWorkbook`-style (xlsx) e i pattern già presenti
(search Card dei fornitori, downloadCategoriesTemplate).

Spec: `docs/superpowers/specs/2026-06-27-app-fixes-batch2-design.md` (Fase 2).

---

### Task 1 — #11 Pagina Conti in nav

**Files:** Modify `src/components/layout/nav-items.ts`

`/accounts` è già una pagina CRUD completa (verificato). Manca solo la voce nav
(sidebar + drawer mobile montano `NAV_ITEMS`).

- [ ] Importare `Landmark` da lucide-react (Wallet è già usato da Budget) e
  inserire dopo Budget:
  `{ href: "/accounts", label: "Conti", icon: Landmark, short: "Conti" }`.
- [ ] `tsc` + commit `feat(nav): pagina Conti visibile nel menu (#11)`.

---

### Task 2 — #9 Template fornitori

**Files:** Modify `src/lib/import.ts`, `src/app/(main)/vendors/page.tsx`

- [ ] In `import.ts` aggiungere `downloadVendorsTemplate()` sul modello di
  `downloadCategoriesTemplate` (colonne import fornitori = `Fornitore, Colore,
  Note`):

```ts
export function downloadVendorsTemplate(): void {
  const aoa = [
    ["Fornitore", "Colore", "Note"],
    ["Esselunga", "#ef4444", "Supermercato"],
    ["Enel", "#3b82f6", "Bolletta luce"],
    ["Datore di lavoro", "#22c55e", "Stipendio mensile"],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [{ wch: 24 }, { wch: 12 }, { wch: 28 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Fornitori");
  XLSX.writeFile(wb, "iVault_template_fornitori.xlsx");
}
```

- [ ] In `vendors/page.tsx`: importare `downloadVendorsTemplate` e `Download`
  (lucide) e aggiungere nel `PageHeader actions`, prima di "Importa", un bottone
  `variant="outline"` con icona `Download` → "Scarica template".
- [ ] `tsc` + commit `feat(vendors): bottone Scarica template (#9)`.

---

### Task 3 — #10 Export categorie / fornitori

**Files:** Modify `src/lib/export.ts`, `src/app/(main)/categories/page.tsx`,
`src/app/(main)/vendors/page.tsx`

- [ ] In `export.ts` aggiungere due funzioni focalizzate (header = formato
  import, così l'export è ri-importabile; +Icona informativa che l'import
  ignora):

```ts
export function exportCategories(categories: Category[]): void {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const rows = categories
    .slice()
    .sort((a, b) => {
      const ap = a.parentId ?? a.id;
      const bp = b.parentId ?? b.id;
      if (ap !== bp) return ap.localeCompare(bp);
      return (a.parentId ? 1 : -1) - (b.parentId ? 1 : -1);
    })
    .map((c) => ({
      Categoria: c.name,
      Tipo: c.kind === "income" ? "Entrata" : "Uscita",
      Colore: c.color ?? "",
      Padre: c.parentId ? (byId.get(c.parentId)?.name ?? "") : "",
      Icona: c.icon ?? "",
    }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [{ wch: 24 }, { wch: 10 }, { wch: 10 }, { wch: 24 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, "Categorie");
  XLSX.writeFile(wb, `iVault_categorie_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportVendors(vendors: Vendor[], transactions: Transaction[] = []): void {
  const count = new Map<string, number>();
  for (const t of transactions) if (t.vendorId) count.set(t.vendorId, (count.get(t.vendorId) ?? 0) + 1);
  const rows = vendors
    .slice()
    .sort((a, b) => {
      if (a.isSystem && !b.isSystem) return 1;
      if (!a.isSystem && b.isSystem) return -1;
      return a.name.localeCompare(b.name);
    })
    .map((v) => ({
      Fornitore: v.name,
      Colore: v.color ?? "",
      Note: v.notes ?? "",
      Icona: v.icon ?? "",
      Movimenti: count.get(v.id) ?? 0,
    }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [{ wch: 24 }, { wch: 10 }, { wch: 28 }, { wch: 12 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, ws, "Fornitori");
  XLSX.writeFile(wb, `iVault_fornitori_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
```

- [ ] `categories/page.tsx`: importare `exportCategories`; aggiungere bottone
  "Esporta" (icona `Download` o `FileDown`) negli actions; onClick →
  `exportCategories(store.categories)` (toast opzionale se lista vuota).
- [ ] `vendors/page.tsx`: importare `exportVendors`; bottone "Esporta" →
  `exportVendors(store.vendors, store.transactions)`.
- [ ] `tsc` + commit `feat(cat/vendors): esporta categorie/fornitori in Excel (#10)`.

---

### Task 4 — #8 Cerca categorie (parità con Fornitori)

**Files:** Modify `src/app/(main)/categories/page.tsx`

La pagina Fornitori ha una Card con barra ricerca + "Seleziona tutti"; la pagina
Categorie no (ha solo il toggle "Seleziona" nell'header e "Seleziona tutto"
dentro la bulk-bar). Aggiungere la barra ricerca + un "Seleziona tutte" sempre
visibile, e filtrare l'albero.

- [ ] Stato: `const [search, setSearch] = React.useState("");` + import `Search`.
- [ ] Helper filtro che tiene l'albero coerente (include padri dei figli che
  matchano e figli dei padri che matchano):

```tsx
const q = search.trim().toLowerCase();
const directMatch = React.useMemo(
  () => new Set(store.categories.filter((c) => c.name.toLowerCase().includes(q)).map((c) => c.id)),
  [store.categories, q]
);
const bySearch = React.useCallback(
  (cats: Category[]) =>
    !q
      ? cats
      : cats.filter(
          (c) =>
            directMatch.has(c.id) ||
            (c.parentId != null && directMatch.has(c.parentId)) ||
            cats.some((ch) => ch.parentId === c.id && directMatch.has(ch.id))
        ),
  [q, directMatch]
);
```

- [ ] Applicare `bySearch(...)` alle liste passate ai tre `CategoriesTree`
  (`bySearch(store.categories)`, `bySearch(expenseCats)`, `bySearch(incomeCats)`).
- [ ] Inserire dopo il `PageHeader` una Card ricerca come nei fornitori (input
  con icona Search) + bottone "Seleziona tutte/Deseleziona tutte" che opera su
  `bySearch(store.categories)`:

```tsx
const searched = bySearch(store.categories);
const allSearchedSelected =
  searched.length > 0 && searched.every((c) => selectedIds.has(c.id));
// bottone: onClick → se allSearchedSelected → clearSelection();
//   else { setSelectionMode(true); setSelectedIds(new Set(searched.map(c=>c.id))); }
```

- [ ] `tsc` + commit `feat(categorie): barra ricerca + seleziona tutte (parità fornitori) (#8)`.

---

### Task 5 — #3 Card dashboard cliccabili → report

**Files:** Modify `src/components/dashboard/stat-card.tsx`,
`src/app/(main)/page.tsx`, `src/app/(main)/reports/page.tsx`

- [ ] `StatCard`: aggiungere prop opzionale `href?: string`. Se presente,
  wrappare in `next/link` `Link`, aggiungere `cursor-pointer` e un'affordance
  chiara (riga in basso con `ChevronRight` + "Vedi report"). Mantenere il hover-
  lift esistente. Firma + render:

```tsx
import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
// prop: href?: string;
// in fondo alla card, se href:
//   <div className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">
//     Vedi report <ChevronRight className="h-3.5 w-3.5" />
//   </div>
// e: se href → <Link href={href} className={cardClasses}>...</Link> altrimenti <div className={cardClasses}>
```

- [ ] `page.tsx` (dashboard): aggiungere `href="/reports?tab=month"` alle card
  "Entrate {mese}" e "Uscite {mese}"; `href="/reports?tab=year"` a
  "Entrate {anno}" e "Uscite {anno}". (Saldo netto/saldo anno restano senza href.)
- [ ] `reports/page.tsx`: effetto al mount che legge `?tab=` e setta la tab
  (client-only, no Suspense necessario con `window.location`):

```tsx
React.useEffect(() => {
  const t = new URLSearchParams(window.location.search).get("tab");
  if (t === "month" || t === "year" || t === "compare" || t === "budget") {
    setReportsUI((s) => ({ ...s, tab: t }));
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);
```

- [ ] `tsc` + commit `feat(dashboard): card entrate/uscite cliccabili → report (#3)`.

---

### Task 6 — Validazione finale + deploy

- [ ] `npm run build` (OK).
- [ ] `git push origin main`.
- [ ] Marcare Fase 2 ✅ nello spec + commit.

## Self-review (copertura spec Fase 2)
- #11 nav Conti → Task 1 · #9 template fornitori → Task 2 · #10 export → Task 3 ·
  #8 cerca categorie → Task 4 · #3 card cliccabili → Task 5. Nessun placeholder;
  `exportCategories/exportVendors` e `downloadVendorsTemplate` definiti per intero.
