# Fase 3 — Report su telefono · Implementation Plan

> REQUIRED SUB-SKILL: superpowers:executing-plans. Gate: `tsc --noEmit` + `build`
> + verifica visiva. Commit per task, push/deploy a fine fase. **Desktop (`md+`)
> deve restare identico** in tutti i task.

**Goal:** #14 dettaglio uscite/entrate si apre solo cliccando la torta (mobile) ·
#15 "Dettaglio mese per mese" a tendina (mobile) + niente overflow · #16 Confronto
con toggle Trimestri|Annuale (uno alla volta).

**Architecture:** Un piccolo wrapper `MobileCollapsibleCard` (header tappabile +
chevron solo su mobile; body sempre visibile su desktop) riusato per le 4 card
dettaglio e per il mese-per-mese. I donut (già con `onSliceClick` dalla Fase 1)
aprono la card dettaglio corrispondente e ne evidenziano la categoria via
`focusId`. Il confronto usa uno stato locale `compareMode`.

Spec: `docs/superpowers/specs/2026-06-27-app-fixes-batch2-design.md` (Fase 3).

---

### Task 1 — `MobileCollapsibleCard` (componente riusabile)

**Files:** Create `src/components/reports/mobile-collapsible-card.tsx`

```tsx
"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Card che su MOBILE è collassabile (header tappabile + chevron), su DESKTOP
// (md+) è sempre aperta e l'header non è interattivo → desktop invariato.
export function MobileCollapsibleCard({
  title,
  open,
  onToggle,
  className,
  children,
}: {
  title: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={className}>
      <CardHeader className="py-3 md:py-4">
        <button
          type="button"
          onClick={onToggle}
          className="flex w-full items-center justify-between gap-2 text-left md:pointer-events-none"
          aria-expanded={open}
        >
          <CardTitle>{title}</CardTitle>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted-foreground transition-transform md:hidden",
              open && "rotate-180"
            )}
          />
        </button>
      </CardHeader>
      <CardContent className={cn(open ? "block" : "hidden", "md:block")}>
        {children}
      </CardContent>
    </Card>
  );
}
```

- [ ] `tsc`. (Nessun commit ancora — usato dai task seguenti; commit insieme al Task 2.)

---

### Task 2 — #14 Dettaglio si apre dalla torta (mese + anno)

**Files:** Modify `src/app/(main)/reports/page.tsx`,
`src/components/reports/category-breakdown.tsx`

- [ ] `category-breakdown.tsx`: aggiungere prop opzionale `focusId?: string | null`
  a `CategoryHierarchyList` e un effetto che espande quel padre quando cambia:

```tsx
// nella firma: focusId,
// dopo lo state `expanded`:
React.useEffect(() => {
  if (focusId) setExpanded((prev) => new Set(prev).add(focusId));
}, [focusId]);
```

(aggiungere `focusId?: string | null;` al tipo dei props.)

- [ ] `reports/page.tsx`: importare `MobileCollapsibleCard`. Aggiungere stato:

```tsx
const [openDetail, setOpenDetail] = React.useState<Set<string>>(new Set());
const [focusCat, setFocusCat] = React.useState<Record<string, string | null>>({});
const openDetailCard = (key: string, catId?: string | null) => {
  setOpenDetail((s) => new Set(s).add(key));
  if (catId !== undefined) setFocusCat((f) => ({ ...f, [key]: catId }));
};
const toggleDetailCard = (key: string) =>
  setOpenDetail((s) => {
    const n = new Set(s);
    n.has(key) ? n.delete(key) : n.add(key);
    return n;
  });
```

- [ ] Mese: dare `onSliceClick` ai due donut e sostituire le due `<Card>`
  dettaglio con `MobileCollapsibleCard` (keys `m-exp`, `m-inc`):

```tsx
// donut uscite mese:
<CategoryDonut data={expenseBreakdown} centerLabel="Uscite"
  centerValue={monthSummary.expense}
  onSliceClick={(id) => openDetailCard("m-exp", id)} />
// + sotto al donut, hint mobile:
<p className="mt-2 text-center text-[11px] text-muted-foreground md:hidden">
  Tocca una fetta per il dettaglio
</p>
```

```tsx
<MobileCollapsibleCard
  title="Uscite per categoria — dettaglio"
  open={openDetail.has("m-exp")}
  onToggle={() => toggleDetailCard("m-exp")}
>
  <CategoryHierarchyList ...(props invariati)... focusId={focusCat["m-exp"]} />
</MobileCollapsibleCard>
```

  Stesso schema per entrate mese (`m-inc`, hint sotto al donut entrate).

- [ ] Anno: idem con keys `y-exp`, `y-inc` sui donut/dettaglio annuali e relativi
  hint mobile.

- [ ] `tsc` + commit
  `feat(report/mobile): dettaglio categorie si apre toccando la torta (#14)`
  (include `mobile-collapsible-card.tsx`).

---

### Task 3 — #15 Mese-per-mese a tendina + niente overflow (mobile)

**Files:** Modify `src/app/(main)/reports/page.tsx`,
`src/components/reports/year-months.tsx`

- [ ] reports/page.tsx: sostituire la `<Card>` "Dettaglio mese per mese"
  (tab Annuale) con `MobileCollapsibleCard` (key `y-mbm`, default chiuso su
  mobile):

```tsx
<MobileCollapsibleCard
  className="mt-4"
  title="Dettaglio mese per mese"
  open={openDetail.has("y-mbm")}
  onToggle={() => toggleDetailCard("y-mbm")}
>
  <YearMonthsExpandable year={year} yearly={yearly} accountId={selectedAccountId} />
</MobileCollapsibleCard>
```

- [ ] year-months.tsx: ridurre overflow su mobile nelle 3 griglie
  `grid grid-cols-12 gap-3` (riga mese, header, totale): `gap-3` →
  `gap-1.5 md:gap-3`; importi `text-sm` → `text-[11px] md:text-sm`; label mese
  `truncate` + cella con `min-w-0`. Non toccare la logica/`col-span`.

- [ ] `tsc` + commit `feat(report/mobile): mese-per-mese a tendina + fit su schermo (#15)`.

---

### Task 4 — #16 Confronto: toggle Trimestri | Annuale

**Files:** Modify `src/app/(main)/reports/page.tsx`

- [ ] Stato locale: `const [compareMode, setCompareMode] = React.useState<"quarter"|"year">("quarter");`
- [ ] In cima al `TabsContent value="compare"` (dentro `space-y-8`) aggiungere un
  toggle (riuso `Tabs`/`TabsList`/`TabsTrigger` già importati):

```tsx
<Tabs value={compareMode} onValueChange={(v) => setCompareMode(v as "quarter" | "year")}>
  <TabsList>
    <TabsTrigger value="quarter">Trimestri</TabsTrigger>
    <TabsTrigger value="year">Annuale</TabsTrigger>
  </TabsList>
</Tabs>
```

- [ ] Avvolgere la `<section>` trimestrale (≈ righe 885–1014) in
  `{compareMode === "quarter" ? (<section ...>…</section>) : null}` e la
  `<section>` annuale (≈ 1017–1261) in `{compareMode === "year" ? (…) : null}`.
  Così se ne vede **una alla volta** invece di entrambe impilate.
- [ ] `tsc` + commit `feat(report): confronto con toggle Trimestri | Annuale (#16)`.

---

### Task 5 — Validazione finale + deploy

- [ ] `npm run build` OK.
- [ ] `git push origin main`; verifica deploy Ready.
- [ ] Marcare Fase 3 ✅ nello spec + commit.

## Self-review
- #14 → Task 2 (donut apre il dettaglio via `MobileCollapsibleCard` + `focusId`).
- #15 → Task 3 (mese-per-mese a tendina + fix overflow griglie).
- #16 → Task 4 (toggle compareMode, una sezione alla volta).
- Desktop invariato: `MobileCollapsibleCard` ha body `md:block` e header
  `md:pointer-events-none`; il toggle confronto è utile anche su desktop ma non
  rompe il layout. `focusId` opzionale, non impatta i call-site esistenti.
