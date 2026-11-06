"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Category, TransactionKind } from "@/lib/types";
import { CATEGORY_PALETTE, pickColor } from "@/components/charts/colors";
import { nextAvailableColor } from "@/lib/color-picker";
import { IconPicker } from "@/components/ui/icon-picker";
import { EntityIcon } from "@/components/ui/entity-icon";
import {
  SearchPicker,
  type SearchPickerItemBase,
} from "@/components/ui/search-picker";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AlertTriangle } from "lucide-react";
import { cn, isCoarsePointer } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";

// Costante speciale per "nessun padre" nel Select (Radix non accetta value="")
const NO_PARENT = "__none__";

// -----------------------------------------------------------------------------
// Form di creazione/modifica con selettore padre.
// -----------------------------------------------------------------------------

export function CategoryForm({
  initial,
  presetParent,
  allCategories,
  onSubmit,
  onCreateCategory,
  onCancel,
}: {
  initial?: Category;
  presetParent?: Category;
  allCategories: Category[];
  onSubmit: (values: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId: string | null;
  }) => Promise<void>;
  /** Crea al volo una nuova categoria (usata dal bottone + accanto al Select
   *  padre per creare un padre on-the-fly senza chiudere il form). */
  onCreateCategory?: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId?: string | null;
  }) => Promise<Category>;
  onCancel: () => void;
}) {
  const t = useT();
  const [name, setName] = React.useState(initial?.name ?? "");
  // Se c'è un presetParent, eredita kind. Sennò, default = expense o existing.
  const initialKind = initial?.kind ?? presetParent?.kind ?? "expense";
  const [kind, setKind] = React.useState<TransactionKind>(initialKind);
  const initialParentId = initial?.parentId ?? presetParent?.id ?? null;
  const [parentId, setParentId] = React.useState<string | null>(initialParentId);
  // Helper: trova il colore effettivo del padre (può essere null/undefined).
  const parentColorOf = React.useCallback(
    (pid: string | null): string | undefined => {
      if (!pid) return undefined;
      const p = allCategories.find((c) => c.id === pid);
      return p?.color ?? undefined;
    },
    [allCategories]
  );
  // Default color:
  // - Se sto modificando una categoria esistente che ha già un colore → quello.
  // - Sennò se sto creando una sotto-cat (presetParent) → colore del padre.
  // - Sennò → primo colore della palette NON ancora usato (evita il "tutto blu").
  // Colori già usati dal kind CORRENTE (reattivo al toggle Uscita/Entrata), così
  // il default resta "un colore mai usato" anche cambiando tipo.
  const usedColorsByKind = React.useMemo(
    () => allCategories.filter((c) => c.kind === kind).map((c) => c.color),
    [allCategories, kind]
  );
  const defaultColor =
    initial?.color ??
    parentColorOf(initialParentId) ??
    nextAvailableColor(usedColorsByKind, allCategories.length);
  const [color, setColor] = React.useState<string>(defaultColor);
  const [icon, setIcon] = React.useState<string | null>(initial?.icon ?? null);
  // Tracciamo se l'utente ha esplicitamente toccato il colore: in tal caso
  // NON lo sovrascriviamo quando cambia il padre. Senza questa flag,
  // cambiando padre dopo aver scelto un colore custom, il colore tornerebbe
  // a quello del nuovo padre — controintuitivo.
  const [colorTouched, setColorTouched] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Reset parentId se cambia kind in modo incompatibile col padre selezionato
  React.useEffect(() => {
    if (parentId) {
      const parent = allCategories.find((c) => c.id === parentId);
      if (parent && parent.kind !== kind) {
        setParentId(null);
      }
    }
  }, [kind, parentId, allCategories]);

  // Quando l'utente seleziona/cambia padre E non ha ancora toccato il colore
  // a mano, eredita automaticamente il colore del nuovo padre. La pulsantiera
  // resta editabile, ma il default cambia in modo coerente.
  // Default colore per le NUOVE categorie (mai in modifica): col padre eredita
  // il suo colore, senza padre pesca il primo colore palette non usato dal kind
  // corrente. Reattivo a padre/tipo finché l'utente non sceglie a mano.
  React.useEffect(() => {
    if (initial || colorTouched) return;
    const inherited = parentColorOf(parentId);
    const next =
      inherited ?? nextAvailableColor(usedColorsByKind, allCategories.length);
    if (next && next !== color) setColor(next);
  }, [
    initial,
    parentId,
    kind,
    parentColorOf,
    colorTouched,
    color,
    usedColorsByKind,
    allCategories.length,
  ]);

  // Lista padri candidati: stesso kind, NO se stessi (no auto-padre), NO
  // categorie che sono già figli di qualcuno (max 1 livello).
  const parentCandidates = allCategories.filter(
    (c) =>
      c.kind === kind &&
      c.id !== initial?.id &&
      !c.parentId
  );

  // Se questa categoria è già padre di altre, non può diventare a sua volta
  // figlia (sennò creerei profondità >1). Lo segnaliamo.
  const isAlreadyParent = !!initial && allCategories.some(
    (c) => c.parentId === initial.id
  );

  // Stato per "esiste già una categoria con questo nome": prima del save
  // mostriamo un pannello inline che chiede "Aggiungi comunque" / "Annulla".
  const [pendingDup, setPendingDup] = React.useState<{
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId: string | null;
    /** Categorie esistenti che combaciano col nome (case-insensitive). */
    matches: Category[];
  } | null>(null);

  const findDuplicates = (
    candidateName: string,
    candidateKind: TransactionKind,
    candidateParentId: string | null
  ): Category[] => {
    const needle = candidateName.toLowerCase().trim();
    return allCategories.filter((c) => {
      if (initial && c.id === initial.id) return false; // self-edit non è duplicato
      if (c.kind !== candidateKind) return false;
      if (c.name.toLowerCase().trim() !== needle) return false;
      // Stesso parent → davvero duplicato
      if ((c.parentId ?? null) === candidateParentId) return true;
      return false;
    });
  };

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const effectiveParentId = isAlreadyParent ? null : parentId;
    const duplicates = findDuplicates(name, kind, effectiveParentId);
    if (duplicates.length > 0) {
      // Apri il warning inline. Il submit reale parte da actuallySave.
      setPendingDup({
        name: name.trim(),
        kind,
        color,
        icon,
        parentId: effectiveParentId,
        matches: duplicates,
      });
      return;
    }
    await actuallySave({
      name: name.trim(),
      kind,
      color,
      icon,
      parentId: effectiveParentId,
    });
  };

  const actuallySave = async (values: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId: string | null;
  }) => {
    setSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handle} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="cat-name">{t("common.name")}</Label>
        <Input
          id="cat-name"
          data-tour="fill-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("catform.namePlaceholder")}
          required
          autoFocus={!isCoarsePointer()}
        />
      </div>
      <div className="space-y-1.5">
        <Label>{t("catform.kindLabel")}</Label>
        <Select
          value={kind}
          onValueChange={(v) => setKind(v as TransactionKind)}
          disabled={!!presetParent || isAlreadyParent}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="expense">{t("common.typeExpense")}</SelectItem>
            <SelectItem value="income">{t("common.typeIncome")}</SelectItem>
          </SelectContent>
        </Select>
        {presetParent ? (
          <p className="text-xs text-muted-foreground">
            {t("catform.inheritsKind", { name: presetParent.name })}
          </p>
        ) : null}
      </div>

      {!isAlreadyParent ? (
        <div className="space-y-1.5">
          <Label>
            {t("txform.parentCategory")} {t("txform.optional")}
          </Label>
          <div className="flex items-center gap-2">
            <Select
              value={parentId ?? NO_PARENT}
              onValueChange={(v) => setParentId(v === NO_PARENT ? null : v)}
            >
              <SelectTrigger className="flex-1">
                <SelectValue placeholder={t("txform.noneTopLevel")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PARENT}>
                  {t("txform.noneTopLevel")}
                </SelectItem>
                {parentCandidates.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: p.color ?? pickColor(p.name) }}
                      />
                      {p.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <SearchPicker
              items={parentCandidates.map<SearchPickerItemBase>((p) => ({
                id: p.id,
                name: p.name,
                color: p.color ?? undefined,
              }))}
              currentId={parentId ?? ""}
              placeholder={t("txform.searchParentPlaceholder")}
              title={t("txform.searchParentTitle")}
              ariaLabel={t("txform.searchParentAria")}
              emptyText={t("txform.noParentMatch")}
              onSelect={(id) => setParentId(id)}
            />
            {onCreateCategory ? (
              <QuickCreateParentButton
                kind={kind}
                allCategories={allCategories}
                onCreateCategory={onCreateCategory}
                onCreated={(c) => setParentId(c.id)}
              />
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("catform.parentHintA")}
            <strong>{t("txform.lens")}</strong>
            {t("catform.parentHintB")}
            <strong>+</strong>
            {t("catform.parentHintC")}
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
          {t("catform.alreadyParent")}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label>{t("common.color")}</Label>
          {parentId && !colorTouched ? (
            <span className="text-[10px] text-muted-foreground">
              {t("catform.inheritedColor")}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                setColorTouched(true);
              }}
              className={`h-8 w-8 rounded-full border-2 transition-transform duration-200 hover:scale-110 ${color === c ? "border-foreground/60 scale-110" : "border-transparent"}`}
              style={{ background: c }}
              aria-label={t("txform.colorAria", { c })}
            />
          ))}
          {/* Mostra anche il colore corrente se non è nella palette (es.
              ereditato dal padre con un hex custom). */}
          {!CATEGORY_PALETTE.includes(color) ? (
            <button
              type="button"
              onClick={() => setColorTouched(true)}
              className="h-8 w-8 rounded-full border-2 border-foreground/60 scale-110"
              style={{ background: color }}
              aria-label={t("catform.currentColorAria", { color })}
              title={t("catform.customColorTitle")}
            />
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{t("common.icon")}</Label>
        <div className="flex items-start gap-3">
          <EntityIcon
            id={initial?.id ?? "preview"}
            name={name || "?"}
            icon={icon}
            color={color}
            kind={kind}
            size="lg"
          />
          <IconPicker value={icon} onChange={setIcon} />
        </div>
      </div>
      {pendingDup ? (
        <div className="rounded-xl border border-warn/40 bg-warn-soft px-3 py-3 space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-warn shrink-0 mt-0.5" />
            <div className="flex-1 text-xs space-y-1">
              <p className="font-medium text-foreground">
                {t("txform.dupCatTitle")}
              </p>
              <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
                {pendingDup.matches.map((m) => {
                  const parent = m.parentId
                    ? allCategories.find((c) => c.id === m.parentId)
                    : null;
                  return (
                    <li key={m.id}>
                      {parent ? `${parent.name} › ` : ""}
                      {m.name} (
                      {m.kind === "income"
                        ? t("common.typeIncome")
                        : t("common.typeExpense")}
                      )
                    </li>
                  );
                })}
              </ul>
              <p className="text-muted-foreground">{t("catform.dupBody")}</p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setPendingDup(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={async () => {
                const v = pendingDup;
                setPendingDup(null);
                await actuallySave({
                  name: v.name,
                  kind: v.kind,
                  color: v.color,
                  icon: v.icon,
                  parentId: v.parentId,
                });
              }}
            >
              {t("txform.createAnyway")}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" data-tour="dialog-create" disabled={submitting || !name.trim()}>
          {submitting ? t("txform.saving") : t("common.save")}
        </Button>
      </div>
    </form>
  );
}

// -----------------------------------------------------------------------------
// QuickCreateParentButton: popover compatto accanto al select padre per
// creare una categoria padre on-the-fly senza chiudere il form principale.
// Auto-color via nextAvailableColor + dup check inline.
// -----------------------------------------------------------------------------

function QuickCreateParentButton({
  kind,
  allCategories,
  onCreateCategory,
  onCreated,
}: {
  kind: TransactionKind;
  allCategories: Category[];
  onCreateCategory: (input: {
    name: string;
    kind: TransactionKind;
    color?: string;
    icon?: string | null;
    parentId?: string | null;
  }) => Promise<Category>;
  onCreated: (c: Category) => void;
}) {
  const t = useT();
  const [open, setOpen] = React.useState(false);
  const usedColors = React.useMemo(
    () =>
      allCategories
        .filter((c) => c.kind === kind && !c.parentId)
        .map((c) => c.color),
    [allCategories, kind]
  );
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState<string>(() =>
    nextAvailableColor(usedColors, allCategories.length)
  );
  const [icon, setIcon] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [confirmDup, setConfirmDup] = React.useState<Category[] | null>(null);

  const reset = () => {
    setName("");
    setColor(nextAvailableColor(usedColors, allCategories.length));
    setIcon(null);
    setSubmitting(false);
    setConfirmDup(null);
  };

  const findDups = (n: string): Category[] => {
    const needle = n.toLowerCase().trim();
    return allCategories.filter(
      (c) =>
        !c.parentId &&
        c.kind === kind &&
        c.name.toLowerCase().trim() === needle
    );
  };

  const doCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      const created = await onCreateCategory({
        name: trimmed,
        kind,
        color,
        icon,
        parentId: null,
      });
      onCreated(created);
      reset();
      setOpen(false);
    } catch {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!name.trim()) return;
    const dups = findDups(name);
    if (dups.length > 0) {
      setConfirmDup(dups);
      return;
    }
    await doCreate();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl border border-input bg-card shadow-inset shrink-0",
            "hover:bg-secondary transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          )}
          aria-label={t("catform.qcParentCreate")}
          title={t("catform.qcParentCreate")}
        >
          <Plus className="h-4 w-4 text-muted-foreground" />
        </button>
      </DialogTrigger>
        {/* Una finestra al centro, come la creazione al volo del movimento:
            un pannello attaccato al «+» si ribaltava e usciva dallo schermo. */}
        <DialogContent
          className="w-[calc(100%-2rem-env(safe-area-inset-left)-env(safe-area-inset-right))] max-w-sm gap-3 rounded-2xl p-4"
          aria-describedby={undefined}
          onClick={(e) => e.stopPropagation()}
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            <DialogTitle className="flex items-center gap-2 pr-8 text-sm font-medium">
              <Plus className="h-3.5 w-3.5 text-primary" />
              {t("catform.qcNewParent")}
              <span className="ml-auto text-[11px] font-normal text-muted-foreground">
                {kind === "income"
                  ? t("common.typeIncome")
                  : t("common.typeExpense")}
              </span>
            </DialogTitle>
            <div className="space-y-1.5">
              <Label htmlFor="quick-parent-name" className="text-xs">
                {t("common.name")}
              </Label>
              <Input
                id="quick-parent-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setConfirmDup(null);
                }}
                placeholder={t("catform.qcParentNamePlaceholder")}
                // Al tocco niente tastiera d'ufficio: dimezza lo spazio proprio
                // mentre la finestra si apre (stessa regola degli altri form).
                autoFocus={!isCoarsePointer()}
                required
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.stopPropagation();
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("common.color")}</Label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_PALETTE.slice(0, 8).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "h-5 w-5 rounded-full border-2 transition-transform",
                      color.toLowerCase() === c.toLowerCase()
                        ? "border-foreground scale-110"
                        : "border-transparent hover:scale-105"
                    )}
                    style={{ background: c }}
                    aria-label={t("txform.colorAria", { c })}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("common.icon")}</Label>
              <div className="flex items-start gap-2">
                <EntityIcon
                  id="quick-parent"
                  name={name}
                  icon={icon}
                  color={color}
                  kind={kind}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <IconPicker value={icon} onChange={setIcon} />
                </div>
              </div>
            </div>
            {confirmDup && confirmDup.length > 0 ? (
              <div className="rounded-lg border border-warn/40 bg-warn-soft/60 px-2 py-2 text-[11px] space-y-1.5">
                <p className="flex items-center gap-1 font-medium">
                  <AlertTriangle className="h-3 w-3 text-warn" />
                  {t("catform.dupParentExists", { name: confirmDup[0].name })}
                </p>
                <p className="text-muted-foreground">
                  {t("catform.dupParentBody")}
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
                      void doCreate();
                    }}
                    disabled={submitting}
                  >
                    {t("txform.createAnyway")}
                  </Button>
                </div>
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-1">
              <DialogClose asChild>
                <Button type="button" size="sm" variant="ghost">
                  {t("common.cancel")}
                </Button>
              </DialogClose>
              <Button
                type="submit"
                size="sm"
                disabled={submitting || !name.trim() || !!confirmDup}
              >
                {submitting ? t("txform.creating") : t("catform.createParent")}
              </Button>
            </div>
          </form>
        </DialogContent>
    </Dialog>
  );
}
