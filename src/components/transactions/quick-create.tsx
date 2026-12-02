"use client";

// Le due finestre del «+» del movimento: nuova categoria e nuovo fornitore,
// creati al volo e scelti subito nel modulo. Stavano in fondo a
// transaction-form.tsx; qui sono da sole, con le parti in comune scritte una
// volta (bottone, colore e icona, bottoni in fondo, avviso dei doppioni).
//
// 🔴 **Una FINESTRA al centro, sopra quella del movimento, non un pannello
// attaccato al «+».** Il dialog del movimento è centrato con un `transform`,
// che per i discendenti `position: fixed` diventa il riferimento, e il suo
// `overflow` li ritaglia: quando «Colore e icona» allungava il pannello, Radix
// lo ribaltava sopra al «+» e ne restava fuori un pezzo, bottoni compresi. Una
// finestra propria sta sempre tutta nello schermo e, se è più alta, scorre.
//
// 🔴 **Niente <form> qui dentro.** Per React la finestra sta DENTRO il <form>
// del movimento (i portali risalgono l'albero di React), e un submit interno
// arriverebbe fino a lui chiudendo il movimento senza creare nulla. La
// creazione parte da onClick e da Invio.
//
// Gli errori li mostra chi crea (`useQuickCreate`, con un avviso): qui si
// rimette solo il bottone com'era, per riprovare.

import * as React from "react";
import {
  AlertTriangle,
  ChevronDown,
  FolderPlus,
  Palette,
  Plus,
  Store as StoreIcon,
} from "lucide-react";
import { SearchPicker } from "@/components/ui/search-picker";
import { nextAvailableColor } from "@/lib/color-picker";
import { CATEGORY_PALETTE, pickColor } from "@/components/charts/colors";
import { IconPicker } from "@/components/ui/icon-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { byName, cn, isCoarsePointer } from "@/lib/utils";
import { useT } from "@/lib/i18n/locale-context";
import type { Category, TransactionKind, Vendor } from "@/lib/types";

export type CreateCategoryInput = {
  name: string;
  kind: TransactionKind;
  color?: string;
  icon?: string | null;
  parentId?: string | null;
};

export type CreateVendorInput = {
  name: string;
  color?: string;
  icon?: string | null;
  notes?: string;
};

const NO_PARENT = "__none__";

const DIALOG_CLASS =
  "w-[calc(100%-2rem-env(safe-area-inset-left)-env(safe-area-inset-right))] max-w-sm gap-3 rounded-2xl p-4";

/** Invio nel campo = crea. `stopPropagation`: il campo sta, per React, dentro
 *  il modulo del movimento, che altrimenti lo prenderebbe per un «Salva». */
function onEnter(run: () => void) {
  return (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    e.stopPropagation();
    run();
  };
}

/** Il «+» accanto alla lente, uguale per categoria e fornitore. */
const PlusTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }
>(({ label, className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-label={label}
    title={label}
    className={cn(
      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card shadow-inset",
      "hover:bg-secondary transition-colors",
      "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background",
      className
    )}
    {...props}
  >
    <Plus className="h-4 w-4 text-muted-foreground" />
  </button>
));
PlusTrigger.displayName = "PlusTrigger";

/** Colore e icona, richiudibili.
 *
 *  🔴 **Sul telefono partono CHIUSI.** Otto pallini e una griglia di icone
 *  spingevano «Crea e usa» sotto la piega. Sono due scelte facoltative — un
 *  colore c'è già, scelto fra quelli liberi — e vanno dietro un tocco, non
 *  davanti al bottone che serve a tutti. Col mouse restano aperti. */
function ColorAndIcon({
  color,
  onColor,
  icon,
  onIcon,
  compact = false,
}: {
  color: string;
  onColor: (c: string) => void;
  icon: string | null;
  onIcon: (i: string | null) => void;
  compact?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = React.useState(() => !isCoarsePointer());
  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-1.5 rounded-lg py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        <Palette className="h-3.5 w-3.5" />
        {t("txform.qcColorIcon")}
        {/* A pannello chiuso è l'unica cosa che dice quale colore verrà usato. */}
        <span
          className="h-3 w-3 rounded-full border border-border"
          style={{ background: color }}
        />
        <ChevronDown
          className={cn("ml-auto h-3.5 w-3.5 transition-transform", open && "rotate-180")}
        />
      </button>
      {open ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_PALETTE.slice(0, 8).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onColor(c)}
                className={cn(
                  compact ? "h-5 w-5" : "h-6 w-6",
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

/** «Esiste già»: si può tornare indietro o creare lo stesso. */
function DuplicateWarning({
  title,
  body,
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useT();
  return (
    <div className="space-y-1.5 rounded-lg border border-warn/40 bg-warn-soft/60 px-2 py-2 text-[11px]">
      <p className="flex items-center gap-1 font-medium">
        <AlertTriangle className="h-3 w-3 shrink-0 text-warn" />
        {title}
      </p>
      <p className="text-muted-foreground">{body}</p>
      <div className="flex justify-end gap-1.5 pt-1">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="button" size="sm" onClick={onConfirm} disabled={busy}>
          {t("txform.createAnyway")}
        </Button>
      </div>
    </div>
  );
}

/** I due bottoni in fondo: larghezza uguale e affiancati, perché allineato a
 *  destra «Crea e usa» finiva in un angolo mentre il pollice sta al centro. */
function Actions({
  onConfirm,
  disabled,
  label,
}: {
  onConfirm: () => void;
  disabled: boolean;
  label: string;
}) {
  const t = useT();
  return (
    <div className="flex gap-2 pt-1">
      <DialogClose asChild>
        <Button type="button" size="sm" variant="outline" className="flex-1">
          {t("common.cancel")}
        </Button>
      </DialogClose>
      <Button type="button" size="sm" className="flex-1" onClick={onConfirm} disabled={disabled}>
        {label}
      </Button>
    </div>
  );
}

const sameName = (a: string, b: string) =>
  a.toLowerCase().trim() === b.toLowerCase().trim();

// -----------------------------------------------------------------------------
// Nuova categoria. Prende Entrata/Uscita dal movimento; si può mettere sotto un
// padre esistente o crearne uno nuovo nello stesso passo (la sotto-categoria
// allora è facoltativa: si crea anche il padre da solo).
// -----------------------------------------------------------------------------

export function QuickCreateCategoryButton({
  kind,
  categories,
  onCreateCategory,
  onSelected,
}: {
  kind: TransactionKind;
  categories: Category[];
  onCreateCategory: (input: CreateCategoryInput) => Promise<Category>;
  onSelected: (c: Category) => void;
}) {
  const t = useT();
  const sameKind = React.useMemo(
    () => categories.filter((c) => c.kind === kind),
    [categories, kind]
  );
  const parentCandidates = React.useMemo(
    () => sameKind.filter((c) => !c.parentId).sort(byName),
    [sameKind]
  );
  // Un colore libero fra quelli già usati, invece del solito primo (blu).
  const freeColor = () => nextAvailableColor(sameKind.map((c) => c.color), categories.length);
  const freeParentColor = () =>
    nextAvailableColor(parentCandidates.map((c) => c.color), categories.length);

  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState(freeColor);
  const [icon, setIcon] = React.useState<string | null>(null);
  const [parentId, setParentId] = React.useState<string | null>(null);
  const [newParent, setNewParent] = React.useState(false);
  const [parentName, setParentName] = React.useState("");
  const [parentColor, setParentColor] = React.useState(freeParentColor);
  const [parentIcon, setParentIcon] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [dupOf, setDupOf] = React.useState<Category | null>(null);
  // Il padre nuovo già creato, se poi la sotto-categoria non è riuscita:
  // riprovando si riusa, invece di crearne un secondo uguale.
  const madeParent = React.useRef<Category | null>(null);

  const reset = () => {
    setName("");
    setColor(freeColor());
    setIcon(null);
    setParentId(null);
    setNewParent(false);
    setParentName("");
    setParentColor(freeParentColor());
    setParentIcon(null);
    setBusy(false);
    setDupOf(null);
    madeParent.current = null;
  };

  // Il padre scelto non c'è più (eliminato altrove, o cambiato Entrata/Uscita).
  const parentGone = !!parentId && !parentCandidates.some((c) => c.id === parentId);
  const effectiveParentId = parentGone ? null : parentId;

  const create = async () => {
    setDupOf(null);
    setBusy(true);
    try {
      let underId = effectiveParentId;
      if (newParent) {
        const parent =
          madeParent.current ??
          (await onCreateCategory({
            name: parentName.trim(),
            kind,
            color: parentColor,
            icon: parentIcon,
            parentId: null,
          }));
        madeParent.current = parent;
        if (!name.trim()) {
          onSelected(parent);
          setOpen(false);
          reset();
          return;
        }
        underId = parent.id;
      }
      const created = await onCreateCategory({
        name: name.trim(),
        kind,
        color,
        icon,
        parentId: underId,
      });
      onSelected(created);
      setOpen(false);
      reset();
    } catch {
      setBusy(false);
    }
  };

  const canCreate = !busy && (newParent ? !!parentName.trim() : !!name.trim());

  const submit = () => {
    if (!canCreate) return;
    // Il padre nuovo non esiste ancora: niente doppioni da cercare.
    if (!newParent) {
      const dup = sameKind.find(
        (c) => (c.parentId ?? null) === effectiveParentId && sameName(c.name, name)
      );
      if (dup) {
        setDupOf(dup);
        return;
      }
    }
    void create();
  };

  const nameField = (
    <div className="space-y-1.5">
      <Label htmlFor="quick-cat-name" className="text-xs">
        {newParent ? (
          <>
            {t("txform.qcSubName")}{" "}
            <span className="text-muted-foreground">{t("txform.optional")}</span>
          </>
        ) : (
          t("common.name")
        )}
      </Label>
      <Input
        id="quick-cat-name"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setDupOf(null);
        }}
        placeholder={newParent ? t("txform.qcSubNamePlaceholder") : t("txform.qcCatNamePlaceholder")}
        // 🔴 Niente autofocus al tocco: la tastiera si apriva mentre la
        // finestra si posizionava e ne copriva il campo.
        autoFocus={!isCoarsePointer() && !newParent}
        onKeyDown={onEnter(submit)}
      />
    </div>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <PlusTrigger label={t("txform.qcCreateCategory")} />
      </DialogTrigger>
      <DialogContent
        className={DIALOG_CLASS}
        aria-describedby={undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-3">
          <DialogTitle className="flex items-center gap-2 pr-8 text-sm font-medium">
            <FolderPlus className="h-3.5 w-3.5 shrink-0 text-primary" />
            {t("txform.qcNewCategory")}
            <span className="ml-auto text-[11px] font-normal text-muted-foreground">
              {kind === "income" ? t("common.typeIncome") : t("common.typeExpense")}
            </span>
          </DialogTitle>

          {/* Il nome in alto quando si crea una categoria sola (il caso di
              tutti i giorni). Con un padre nuovo scende sotto di lui: prima
              si chiedeva la figlia e poi il padre, al contrario di come si
              ragiona. */}
          {newParent ? null : nameField}

          <div className="space-y-1.5">
            <Label className="text-xs">
              {t("txform.parentCategory")}{" "}
              <span className="text-muted-foreground">{t("txform.optional")}</span>
            </Label>
            <div className="flex items-center gap-1.5">
              <Select
                value={effectiveParentId ?? NO_PARENT}
                onValueChange={(v) => {
                  if (!v) return; // reset spurio di Radix, vedi skill interfaccia
                  setNewParent(false);
                  setParentId(v === NO_PARENT ? null : v);
                  setDupOf(null);
                }}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PARENT}>{t("txform.noneTopLevel")}</SelectItem>
                  {parentCandidates.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="flex min-w-0 items-start gap-2">
                        <span
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                          style={{ background: pickColor(p.id, p.color ?? undefined) }}
                        />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{p.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {parentCandidates.length > 0 ? (
                <SearchPicker
                  items={parentCandidates.map((p) => ({
                    id: p.id,
                    name: p.name,
                    color: p.color ?? undefined,
                  }))}
                  currentId={effectiveParentId ?? ""}
                  placeholder={t("txform.searchParentPlaceholder")}
                  title={t("txform.searchParentTitle")}
                  ariaLabel={t("txform.searchParentAria")}
                  emptyText={t("txform.noParentMatch")}
                  triggerSize="compact"
                  onSelect={(id) => {
                    setNewParent(false);
                    setParentId(id);
                    setDupOf(null);
                  }}
                />
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setNewParent((m) => !m);
                  setParentId(null);
                  setDupOf(null);
                }}
                aria-pressed={newParent}
                aria-label={t("txform.createNewParent")}
                title={t("txform.createNewParent")}
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                  "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 focus:ring-offset-background",
                  newParent
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-card text-muted-foreground hover:bg-secondary"
                )}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {newParent ? (
            <div className="space-y-2 rounded-lg border border-primary/30 bg-accent/40 p-2.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-primary">
                {t("txform.newParent")}
              </p>
              <Input
                value={parentName}
                onChange={(e) => {
                  setParentName(e.target.value);
                  // Nome cambiato: il padre già creato a un giro fallito non
                  // è più quello che si vuole.
                  madeParent.current = null;
                }}
                placeholder={t("txform.newParentPlaceholder")}
                autoFocus={!isCoarsePointer()}
                onKeyDown={onEnter(submit)}
              />
              <ColorAndIcon
                color={parentColor}
                onColor={setParentColor}
                icon={parentIcon}
                onIcon={setParentIcon}
                compact
              />
            </div>
          ) : null}

          {newParent ? nameField : null}

          <ColorAndIcon color={color} onColor={setColor} icon={icon} onIcon={setIcon} />

          {dupOf ? (
            <DuplicateWarning
              title={t("txform.dupCatTitle")}
              body={t("txform.dupCatBody")}
              busy={busy}
              onCancel={() => setDupOf(null)}
              onConfirm={() => void create()}
            />
          ) : null}

          <Actions
            onConfirm={submit}
            disabled={!canCreate || !!dupOf}
            label={
              busy
                ? t("txform.creating")
                : newParent
                  ? name.trim()
                    ? t("txform.createParentChild")
                    : t("txform.createAndUse")
                  : effectiveParentId
                    ? t("txform.createSubAndUse")
                    : t("txform.createAndUse")
            }
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

// -----------------------------------------------------------------------------
// Nuovo fornitore: gemello della categoria, senza padre.
// -----------------------------------------------------------------------------

export function QuickCreateVendorButton({
  vendors,
  onCreateVendor,
  onSelected,
}: {
  vendors: Vendor[];
  onCreateVendor: (input: CreateVendorInput) => Promise<Vendor>;
  onSelected: (v: Vendor) => void;
}) {
  const t = useT();
  const freeColor = () => nextAvailableColor(vendors.map((v) => v.color), vendors.length);

  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [color, setColor] = React.useState(freeColor);
  const [icon, setIcon] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [dupOf, setDupOf] = React.useState<Vendor | null>(null);

  const reset = () => {
    setName("");
    setColor(freeColor());
    setIcon(null);
    setBusy(false);
    setDupOf(null);
  };

  const create = async () => {
    setDupOf(null);
    setBusy(true);
    try {
      const created = await onCreateVendor({ name: name.trim(), color, icon });
      onSelected(created);
      setOpen(false);
      reset();
    } catch {
      setBusy(false);
    }
  };

  const canCreate = !busy && !!name.trim();

  const submit = () => {
    if (!canCreate) return;
    const dup = vendors.find((v) => sameName(v.name, name));
    if (dup) {
      setDupOf(dup);
      return;
    }
    void create();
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
        <PlusTrigger label={t("txform.qcCreateVendor")} />
      </DialogTrigger>
      <DialogContent
        className={DIALOG_CLASS}
        aria-describedby={undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-3">
          <DialogTitle className="flex items-center gap-2 pr-8 text-sm font-medium">
            <StoreIcon className="h-3.5 w-3.5 shrink-0 text-primary" />
            {t("vendors.new")}
          </DialogTitle>
          <div className="space-y-1.5">
            <Label htmlFor="quick-vendor-name" className="text-xs">
              {t("common.name")}
            </Label>
            <Input
              id="quick-vendor-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setDupOf(null);
              }}
              placeholder={t("txform.qcVendorNamePlaceholder")}
              autoFocus={!isCoarsePointer()}
              onKeyDown={onEnter(submit)}
            />
          </div>
          <ColorAndIcon color={color} onColor={setColor} icon={icon} onIcon={setIcon} />
          {dupOf ? (
            <DuplicateWarning
              title={
                t("txform.dupVenExists", { name: dupOf.name }) +
                (dupOf.isSystem ? ` (${t("vendors.system")})` : "")
              }
              body={t("txform.dupVenBody")}
              busy={busy}
              onCancel={() => setDupOf(null)}
              onConfirm={() => void create()}
            />
          ) : null}
          <Actions
            onConfirm={submit}
            disabled={!canCreate || !!dupOf}
            label={busy ? t("txform.creating") : t("txform.createAndUse")}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
