"use client";

import * as React from "react";
import Link from "next/link";
import {
  Upload,
  AlertCircle,
  CheckCircle2,
  ArrowDownRight,
  ArrowUpRight,
  FileSpreadsheet,
  Download,
  ShieldCheck,
  Wand2,
  ArrowRight,
  Apple,
  ChevronUp,
  ChevronDown,
  Trash2,
  Loader2,
  Landmark,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTip } from "@/components/onboarding/page-tip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { FieldCell, NameSelect, CategorySelect } from "@/components/import/review-cells";
import { useStore } from "@/lib/store";
import { BANK_IMPORT_ENABLED } from "@/lib/features";
import { useToast } from "@/components/ui/toaster";
import {
  parseStrictFile,
  validateStrictRows,
  applyRowSuggestion,
  applyManualOverride,
  downloadTemplate,
  REQUIRED_HEADERS,
  OPTIONAL_HEADERS,
  type StrictRow,
} from "@/lib/import-strict";
import { errorMessage, formatMoney, formatDate } from "@/lib/utils";
import { useT, useLocale } from "@/lib/i18n/locale-context";
import {
  analyzeBatchForDuplicates,
  duplicateKeyOf,
  type DuplicateCandidate,
} from "@/lib/duplicates";

// Mappa nome-colonna canonico (interno, italiano) → chiave di traduzione, per
// mostrare le intestazioni nella lingua scelta (i nomi interni restano IT).
const HEADER_KEY: Record<string, string> = {
  Data: "import.colDate",
  Tipo: "import.colType",
  Conto: "import.colAccount",
  Categoria: "import.colCategory",
  Fornitore: "import.colVendor",
  Importo: "import.colAmount",
  Note: "import.colNotes",
  "Categoria padre": "import.colParentCategory",
};

// Per ogni proposta, ricostruisco riga + campo + da → a così posso renderla
// nella modale di conferma e poi applicarla in bulk.
interface PendingCorrection {
  rowIndex: number;
  field: "Conto" | "Categoria" | "Fornitore";
  from: string;
  to: string;
  /** Solo per Categoria: nome della categoria padre per disambiguare.
   *  Stringa vuota = top-level (rimuove eventuale padre). undefined =
   *  non toccare il padre già presente sulla riga. */
  toParent?: string;
}

export default function ImportPage() {
  const store = useStore();
  const toast = useToast();
  const t = useT();
  const { locale } = useLocale();

  const fileRef = React.useRef<HTMLInputElement>(null);
  const [validatedRows, setValidatedRows] = React.useState<StrictRow[] | null>(
    null
  );
  const [missingHeaders, setMissingHeaders] = React.useState<string[]>([]);
  const [importing, setImporting] = React.useState(false);
  // Lettura/validazione del file in corso: senza un segnale visivo, su file
  // grandi l'app sembrava bloccata.
  const [parsing, setParsing] = React.useState(false);

  const validateOpts = React.useMemo(
    () => ({
      accounts: store.accounts,
      categories: store.categories,
      vendors: store.vendors,
    }),
    [store.accounts, store.categories, store.vendors]
  );

  // Stato per modale "convertire .numbers" — l'utente Apple seleziona file
  // .numbers, lo intercettiamo e gli mostriamo le istruzioni per l'export.
  const [numbersDialogOpen, setNumbersDialogOpen] = React.useState(false);

  // Stato per modale di conferma correzioni bulk
  const [pendingCorrections, setPendingCorrections] = React.useState<
    PendingCorrection[] | null
  >(null);

  // Navigazione errori: cursor è l'indice (0-based) nella lista di rowIndex
  // che hanno errori. -1 = nessuna posizione attiva (badge non ancora cliccato).
  // Il primo click sul badge "X errori" porta al primo errore (cursor=0).
  // Le frecce ↑/↓ scorrono prev/next clampando agli estremi.
  const [errorCursor, setErrorCursor] = React.useState<number>(-1);
  // Ref-map: rowIndex → <tr> DOM. Popolato dal callback ref nella tabella.
  // Usato da goToError per scrollIntoView con highlight temporaneo.
  const rowRefs = React.useRef<Map<number, HTMLTableRowElement>>(new Map());

  // Lista degli rowIndex degli errori, in ordine di apparizione (top→bottom).
  // Riderivata via useMemo: cambia solo se cambia validatedRows.
  const errorRowIndexes = React.useMemo<number[]>(
    () =>
      (validatedRows ?? [])
        .filter((r) => r.errors.length > 0)
        .map((r) => r.rowIndex),
    [validatedRows]
  );

  // Reset cursor quando ricarichi un nuovo file o cambi lo stato delle righe.
  React.useEffect(() => {
    setErrorCursor(-1);
  }, [validatedRows]);

  // Naviga all'errore con indice `idx` nella lista degli errori. Clamp agli
  // estremi, scrollIntoView smooth + highlight ring per ~1.5s così l'utente
  // riconosce subito quale riga ha il fuoco.
  const goToError = React.useCallback(
    (idx: number) => {
      if (errorRowIndexes.length === 0) return;
      const clamped = Math.max(
        0,
        Math.min(errorRowIndexes.length - 1, idx)
      );
      setErrorCursor(clamped);
      const targetRowIndex = errorRowIndexes[clamped];
      const el = rowRefs.current.get(targetRowIndex);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        // Highlight temporaneo: aggiungo classi tailwind per ring colorato e
        // le rimuovo dopo 1.6s. Niente CSS animation per non sporcare le
        // utility classes globali — un set/clear basta.
        const ringClasses = ["ring-2", "ring-warn", "ring-offset-2", "ring-offset-background"] as const;
        for (const cls of ringClasses) el.classList.add(cls);
        window.setTimeout(() => {
          for (const cls of ringClasses) el.classList.remove(cls);
        }, 1600);
      }
    },
    [errorRowIndexes]
  );

  const onPickFile = async (file: File) => {
    // Apple Numbers (.numbers) non è leggibile in browser senza convertitori
    // proprietari. Detect dal nome file e proponiamo l'export. Pure .pages /
    // .key per coerenza, anche se non capitano spesso.
    const lowerName = file.name.toLowerCase();
    if (
      lowerName.endsWith(".numbers") ||
      lowerName.endsWith(".pages") ||
      lowerName.endsWith(".key")
    ) {
      setNumbersDialogOpen(true);
      return;
    }
    setParsing(true);
    try {
      const parsed = await parseStrictFile(file);
      if (!parsed.headersOk) {
        setMissingHeaders(parsed.missingHeaders);
        setValidatedRows(null);
        toast.error(
          t("import.missingHeaders"),
          t("import.missingHeadersList", {
            list: parsed.missingHeaders
              .map((h) => t(HEADER_KEY[h] ?? h))
              .join(", "),
          })
        );
        return;
      }
      if (parsed.rows.length === 0) {
        toast.error(t("import.emptyFile"), t("import.emptyFileDesc"));
        setValidatedRows(null);
        return;
      }
      setMissingHeaders([]);
      const validated = validateStrictRows({
        rows: parsed.rows,
        ...validateOpts,
      });
      setValidatedRows(validated);
      const ok = validated.filter((r) => r.errors.length === 0).length;
      const ko = validated.length - ok;
      if (ko > 0) {
        toast.info(
          t("import.someValid", { ok, ko }),
          t("import.someValidDesc")
        );
      } else {
        toast.success(
          t("import.fileValid"),
          t("import.fileValidDesc", { n: validated.length })
        );
      }
    } catch (e) {
      toast.error(t("import.readFailed"), errorMessage(e));
    } finally {
      setParsing(false);
    }
  };

  // Autocorrezione singola riga + campo: applica il suggerimento e rivalida.
  const handleApplyOne = (
    rowIndex: number,
    field: "Conto" | "Categoria" | "Fornitore"
  ) => {
    if (!validatedRows) return;
    const idx = validatedRows.findIndex((r) => r.rowIndex === rowIndex);
    if (idx < 0) return;
    const old = validatedRows[idx];
    const updated = applyRowSuggestion(old, field, {
      rows: [old],
      ...validateOpts,
    });
    const next = validatedRows.slice();
    next[idx] = updated;
    setValidatedRows(next);
  };

  // Autocorrezione bulk: SCANSIONA tutte le righe per estrarre i suggerimenti
  // disponibili e mostra la modale di conferma. Niente correzione automatica:
  // l'utente vede TUTTE le proposte (riga, campo, da → a) e clicca Conferma.
  const handleReviewAll = () => {
    if (!validatedRows) return;
    const proposals: PendingCorrection[] = [];
    for (const r of validatedRows) {
      // Tutti e tre i campi se presenti — Sono indipendenti, una riga può avere
      // typo su più campi insieme (es. Conto e Fornitore entrambi sbagliati).
      if (r.suggestions.Conto) {
        proposals.push({
          rowIndex: r.rowIndex,
          field: "Conto",
          from: r.suggestions.Conto.from,
          to: r.suggestions.Conto.to,
        });
      }
      if (r.suggestions.Categoria) {
        proposals.push({
          rowIndex: r.rowIndex,
          field: "Categoria",
          from: r.suggestions.Categoria.from,
          to: r.suggestions.Categoria.to,
          toParent: r.suggestions.Categoria.toParent,
        });
      }
      if (r.suggestions.Fornitore) {
        proposals.push({
          rowIndex: r.rowIndex,
          field: "Fornitore",
          from: r.suggestions.Fornitore.from,
          to: r.suggestions.Fornitore.to,
        });
      }
    }
    if (proposals.length === 0) {
      toast.info(t("import.noCorrections"));
      return;
    }
    setPendingCorrections(proposals);
  };

  // Modifica il target di una correzione (Select editabile in modale): l'utente
  // scavalca il suggerimento automatico con un'altra entità esistente.
  // `newToParent` opzionale serve per Categoria (disambigua sotto-categorie).
  const updateCorrectionTarget = (
    i: number,
    newTo: string,
    newToParent?: string
  ) => {
    setPendingCorrections((prev) => {
      if (!prev) return prev;
      const next = prev.slice();
      next[i] = {
        ...next[i],
        to: newTo,
        ...(newToParent !== undefined ? { toParent: newToParent } : {}),
      };
      return next;
    });
  };

  // Rimuove una correzione dalla lista pending: la riga corrispondente non
  // verrà toccata e resterà in errore — l'utente la sistemerà a mano in
  // tabella oppure la salterà importando solo le valide.
  const removeCorrection = (i: number) => {
    setPendingCorrections((prev) =>
      prev ? prev.filter((_, idx) => idx !== i) : prev
    );
  };

  // Conferma bulk: applica le correzioni (eventualmente modificate dall'utente)
  // e chiude la modale. Usa applyManualOverride così rispetta il target finale
  // scelto dall'utente, non quello originariamente suggerito.
  const handleConfirmAll = () => {
    if (!pendingCorrections || !validatedRows) return;
    if (pendingCorrections.length === 0) {
      setPendingCorrections(null);
      toast.info(t("import.noCorrectionsApply"));
      return;
    }
    const next = validatedRows.slice();
    let applied = 0;
    // Raggruppo le correzioni per riga (ogni applyManualOverride rivalida
    // l'intera riga, quindi vanno applicate in sequenza sulla stessa riga).
    const byRow = new Map<number, PendingCorrection[]>();
    for (const p of pendingCorrections) {
      const list = byRow.get(p.rowIndex) ?? [];
      list.push(p);
      byRow.set(p.rowIndex, list);
    }
    for (const [rowIndex, fixes] of byRow) {
      const idx = next.findIndex((r) => r.rowIndex === rowIndex);
      if (idx < 0) continue;
      let cur = next[idx];
      for (const fix of fixes) {
        cur = applyManualOverride(
          cur,
          fix.field,
          fix.to,
          { rows: [cur], ...validateOpts },
          fix.field === "Categoria" ? fix.toParent : undefined
        );
        applied++;
      }
      next[idx] = cur;
    }
    setValidatedRows(next);
    setPendingCorrections(null);
    toast.success(
      t("import.correctionsApplied", { n: applied }),
      t("import.correctionsAppliedDesc")
    );
  };

  // Stato per dialog "trovati N duplicati": payload pronto, statistiche del
  // dedup, e righe scartate per errori (non per duplicati). L'utente sceglie
  // se saltare i duplicati, importarli comunque, o annullare l'import.
  type ImportPayloadItem = DuplicateCandidate & {
    vendor: string;
    notes: string | null;
    checked: boolean;
    receiptImage: string | null;
  };
  const [pendingImport, setPendingImport] = React.useState<{
    payload: ImportPayloadItem[];
    /** Numero di righe valide ma con esistente già in DB. */
    existingDupCount: number;
    /** Numero di righe duplicate di altre righe della stessa batch. */
    batchDupCount: number;
    /** Indici nella batch che corrispondono a "saltabili" (= match esistenti
     *  o duplicati interni successivi al primo). */
    skippableIndices: Set<number>;
    /** Righe già scartate prima del check (errori di validazione). */
    errorSkipped: number;
  } | null>(null);

  const executeImport = React.useCallback(
    async (payload: ImportPayloadItem[], extraSkipped: number) => {
      setImporting(true);
      try {
        // Bulk insert atomico: una sola roundtrip multi-batch al DB invece di
        // N awaits in serie. Questo elimina la finestra di race in cui un
        // refresh-on-focus ricaricava lo state in mezzo all'import (causava
        // duplicati/perdite su file grandi). Vedi store.bulkAddTransactions.
        const created = await store.bulkAddTransactions(
          payload.map((p) => ({
            date: p.date,
            kind: p.kind,
            accountId: p.accountId,
            categoryId: p.categoryId,
            vendorId: p.vendorId as string,
            vendor: p.vendor,
            amount: p.amount,
            notes: p.notes,
            checked: p.checked,
            receiptImage: p.receiptImage,
          }))
        );
        if (extraSkipped > 0) {
          toast.success(
            t("import.partialDone"),
            t("import.partialDoneDesc", { created, skipped: extraSkipped })
          );
          // Manteniamo le righe con errori in vista, così l'utente le può
          // sistemare e re-importare. Rimuoviamo le valide già importate.
          const remaining =
            validatedRows?.filter((r) => r.errors.length > 0) ?? [];
          setValidatedRows(remaining.length > 0 ? remaining : null);
        } else {
          toast.success(
            t("import.done"),
            t("import.doneDesc", { created })
          );
          setValidatedRows(null);
        }
      } catch (e) {
        toast.error(t("import.failed"), errorMessage(e));
      } finally {
        setImporting(false);
        setPendingImport(null);
      }
    },
    // `t` è la funzione di modulo (riferimento stabile): dep inerte, zitta il lint.
    [store, toast, validatedRows, t]
  );

  const handleImport = async (onlyValid = false) => {
    if (!validatedRows) return;
    const toImport = onlyValid
      ? validatedRows.filter((r) => r.errors.length === 0)
      : validatedRows;
    if (toImport.length === 0) {
      toast.info(t("import.noRows"));
      return;
    }
    // Doppio-check: anche con onlyValid=false, importiamo solo le valide
    // (le invalide vengono saltate silenziosamente).
    const valid = toImport.filter((r) => r.errors.length === 0);
    const errorSkipped = toImport.length - valid.length;

    const payload: ImportPayloadItem[] = valid
      .filter((r) => r.kind && r.accountId && r.date && r.vendorId)
      .map((r) => ({
        date: r.date as string,
        kind: r.kind as "income" | "expense",
        accountId: r.accountId as string,
        categoryId: r.categoryId,
        vendorId: r.vendorId as string,
        vendor: r.vendor,
        amount: r.amount,
        notes: r.notes || null,
        checked: false,
        receiptImage: null,
      }));

    if (payload.length === 0) {
      toast.info(t("import.noImportable"));
      return;
    }

    // Analisi duplicati: contro DB esistente + intra-batch.
    const analysis = analyzeBatchForDuplicates(payload, store.transactions);
    // Calcolo gli indici "saltabili" se l'utente sceglie skip:
    //   - tutto ciò che ha match con esistenti
    //   - intra-batch: TIENI il primo, SALTA i successivi.
    const skippableIndices = new Set<number>();
    const seenBatchKeys = new Set<string>();
    let existingDupCount = 0;
    let batchDupCount = 0;
    payload.forEach((p, i) => {
      const reason = analysis.reasons[i];
      if (reason.existingMatches.length > 0) {
        skippableIndices.add(i);
        existingDupCount++;
        return;
      }
      const k = duplicateKeyOf(p);
      if (seenBatchKeys.has(k)) {
        skippableIndices.add(i);
        batchDupCount++;
      } else {
        seenBatchKeys.add(k);
      }
    });

    if (analysis.duplicateCount > 0) {
      // Apri il dialog di conferma — l'utente decide se saltare o importare tutto.
      setPendingImport({
        payload,
        existingDupCount,
        batchDupCount,
        skippableIndices,
        errorSkipped,
      });
      return;
    }
    // Nessun duplicato: procedi direttamente.
    return executeImport(payload, errorSkipped);
  };

  const validCount =
    validatedRows?.filter((r) => r.errors.length === 0).length ?? 0;
  const errorCount = validatedRows ? validatedRows.length - validCount : 0;
  const correctableCount =
    validatedRows?.filter(
      (r) =>
        r.errors.length > 0 &&
        (r.suggestions.Conto ||
          r.suggestions.Categoria ||
          r.suggestions.Fornitore)
    ).length ?? 0;

  return (
    <div>
      <PageHeader
        title={t("import.title")}
        description={t("import.description")}
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              // Accettiamo anche .numbers così l'utente Apple non viene rifiutato
              // dal sistema operativo. La nostra logica però rileva il formato
              // e mostra una modale con istruzioni di esportazione (xlsx /
              // .numbers parsing nativo non è supportato lato browser).
              accept=".xlsx,.xls,.csv,.numbers"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onPickFile(f);
                e.target.value = "";
              }}
            />
            <Button
              variant="outline"
              onClick={() =>
                void downloadTemplate({
                  accounts: store.accounts,
                  categories: store.categories,
                  vendors: store.vendors,
                }).catch((e) =>
                  toast.error(t("common.exportFailed"), errorMessage(e))
                )
              }
            >
              <Download className="h-4 w-4" />
              {t("common.downloadTemplate")}
            </Button>
            <Button onClick={() => fileRef.current?.click()} disabled={parsing}>
              {parsing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {parsing ? t("import.reading") : t("import.loadFile")}
            </Button>
          </>
        }
      />
      <PageTip pageKey="import" titleKey="onboarding.tip.import.title" bodyKey="onboarding.tip.import.body" />

      {/* Nascosto finché l'import dalla banca non torna (lib/features.ts).
          Vengono da qui anche quelli che hanno in mano l'estratto conto della
          banca, non un nostro modello: quel file NON passa da questa pagina —
          ha le colonne della banca — e senza un cartello si finisce a provare
          a caricarlo qui e a vedersi dire che mancano le intestazioni. */}
      {BANK_IMPORT_ENABLED ? (
      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="text-sm">
            <p className="font-medium">{t("import.bankTitle")}</p>
            <p className="text-muted-foreground">{t("import.bankIntro")}</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/import/bank">
              <Landmark className="h-4 w-4" />
              {t("import.bankCta")}
            </Link>
          </Button>
        </CardContent>
      </Card>
      ) : null}

      {/* SPECIFICA DEL FORMATO */}
      <Card className="mb-4">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            {t("import.formatTitle")}
          </CardTitle>
          <p className="text-sm text-muted-foreground">{t("import.formatIntro")}</p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {REQUIRED_HEADERS.map((h) => (
                    <th key={h} className="px-3 py-2 text-left">
                      {t(HEADER_KEY[h] ?? h)}{" "}
                      <span className="text-expense">*</span>
                    </th>
                  ))}
                  {OPTIONAL_HEADERS.map((h) => (
                    <th key={h} className="px-3 py-2 text-left">
                      {t(HEADER_KEY[h] ?? h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border/60">
                  <td className="px-3 py-2 font-mono text-xs">2026-04-26</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {t("common.typeExpense")}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {store.accounts[0]?.name ?? t("import.sampleAccount")}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {store.categories.find((c) => c.kind === "expense")?.name ??
                      t("import.sampleCategory")}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {store.vendors.find((v) => !v.isSystem)?.name ??
                      t("vendors.unknownName")}
                  </td>
                  {/* L'importo è un ESEMPIO DI CELLA, non un prezzo: va scritto
                      come lo scriverebbe il foglio di calcolo dell'utente —
                      «24,50» in italiano, «24.50» in inglese. Era fisso con la
                      virgola, e a un utente inglese diceva la cosa sbagliata. */}
                  <td className="px-3 py-2 font-mono text-xs">
                    {(24.5).toLocaleString(locale, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {t("import.sampleNote1")}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
            <li>{t("import.bulletDate")}</li>
            <li>{t("import.bulletType")}</li>
            <li>{t("import.bulletEntities")}</li>
            <li>{t("import.bulletAmount")}</li>
            <li>{t("import.bulletParent")}</li>
            <li className="flex items-center gap-1.5 text-foreground/70 pt-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t("import.bulletSafe")}
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* HEADER MANCANTI */}
      {missingHeaders.length > 0 ? (
        <Card className="mb-4 border-expense/40 bg-expense-soft/40">
          <CardContent className="flex items-start gap-3 p-4">
            <AlertCircle className="h-5 w-5 text-expense shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">{t("import.missingHeaders")}</p>
              <p className="text-muted-foreground mt-0.5">
                {t("import.missingHeadersHint", {
                  list: missingHeaders
                    .map((h) => t(HEADER_KEY[h] ?? h))
                    .join(", "),
                })}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {!validatedRows ? (
        <Card>
          <CardContent className="p-6">
            <EmptyState
              icon={FileSpreadsheet}
              title={t("import.emptyTitle")}
              description={t("import.emptyDesc")}
              action={{
                label: t("import.chooseFile"),
                onClick: () => fileRef.current?.click(),
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <>
          {/* RIASSUNTO + AZIONI */}
          <Card className="mb-3">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3 flex-wrap">
                <Badge variant="income" className="gap-1.5">
                  <CheckCircle2 className="h-3 w-3" />
                  {t("import.validBadge", { n: validCount })}
                </Badge>
                {errorCount > 0 ? (
                  <div className="flex items-center gap-1">
                    {/* Badge cliccabile: porta al primo errore se cursor è -1,
                        altrimenti riporta all'errore corrente (utile dopo aver
                        scrollato altrove a mano). */}
                    <button
                      type="button"
                      onClick={() =>
                        goToError(errorCursor < 0 ? 0 : errorCursor)
                      }
                      title={t("import.goFirstError")}
                      className="rounded-full focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1"
                    >
                      <Badge
                        variant="expense"
                        className="gap-1.5 cursor-pointer hover:opacity-90"
                      >
                        <AlertCircle className="h-3 w-3" />
                        {t("import.errorBadge", { n: errorCount })}
                      </Badge>
                    </button>
                    {/* Freccia su: errore precedente. */}
                    <button
                      type="button"
                      onClick={() =>
                        goToError((errorCursor < 0 ? 0 : errorCursor) - 1)
                      }
                      disabled={errorCursor <= 0}
                      title={t("import.prevError")}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-secondary disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    {/* Freccia giù: errore successivo. Se cursor è -1, il
                        primo click porta al primo (idx 0). */}
                    <button
                      type="button"
                      onClick={() =>
                        goToError((errorCursor < 0 ? -1 : errorCursor) + 1)
                      }
                      disabled={
                        errorCursor >= 0 &&
                        errorCursor >= errorRowIndexes.length - 1
                      }
                      title={t("import.nextError")}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-secondary disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                    {errorCursor >= 0 ? (
                      <span className="text-xs text-muted-foreground font-numeric tabular-nums">
                        {errorCursor + 1} / {errorRowIndexes.length}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {correctableCount > 0 ? (
                  <Badge variant="warn" className="gap-1.5">
                    <Wand2 className="h-3 w-3" />
                    {t("import.correctableBadge", { n: correctableCount })}
                  </Badge>
                ) : null}
                <span className="text-xs text-muted-foreground">
                  {t("import.totalRows", { n: validatedRows.length })}
                </span>
              </div>
              <div className="flex gap-2 flex-wrap">
                {correctableCount > 0 ? (
                  <Button variant="outline" onClick={handleReviewAll}>
                    <Wand2 className="h-4 w-4" />
                    {t("import.reviewAll")}
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  onClick={() => setValidatedRows(null)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  size="lg"
                  onClick={() => handleImport(true)}
                  disabled={importing || validCount === 0}
                >
                  {importing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {importing
                    ? t("import.importing")
                    : errorCount > 0
                      ? t("import.importOnlyValid", { n: validCount })
                      : t("import.importN", { n: validCount })}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* TABELLA RIGHE */}
          <Card>
            <CardContent className="p-0">
              <div className="max-h-[60vh] overflow-y-auto rounded-xl">
                <table className="w-full text-sm">
                  <thead className="bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2 text-right w-12">#</th>
                      <th className="px-3 py-2 text-left">{t("import.colDate")}</th>
                      <th className="px-3 py-2 text-left">{t("import.colType")}</th>
                      <th className="px-3 py-2 text-left">{t("import.colAccount")}</th>
                      <th className="px-3 py-2 text-left">{t("import.colCategory")}</th>
                      <th className="px-3 py-2 text-left">{t("import.colVendor")}</th>
                      <th className="px-3 py-2 text-right">{t("import.colAmount")}</th>
                      <th className="px-3 py-2 text-left">{t("import.colStatus")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validatedRows.map((r) => {
                      const ok = r.errors.length === 0;
                      const cat = r.categoryId
                        ? store.categories.find((c) => c.id === r.categoryId)
                        : null;
                      const acc = r.accountId
                        ? store.accounts.find((a) => a.id === r.accountId)
                        : null;
                      const ven = r.vendorId
                        ? store.vendors.find((v) => v.id === r.vendorId)
                        : null;
                      return (
                        <tr
                          key={r.rowIndex}
                          ref={(el) => {
                            // Memorizzo il <tr> nella ref-map così goToError
                            // può chiamare scrollIntoView. Pulizia su unmount.
                            if (el) rowRefs.current.set(r.rowIndex, el);
                            else rowRefs.current.delete(r.rowIndex);
                          }}
                          className={`border-t border-border/60 transition-shadow ${ok ? "" : "bg-expense-soft/30"}`}
                        >
                          <td className="px-3 py-2 text-right text-xs text-muted-foreground font-numeric">
                            {r.rowIndex + 1}
                          </td>
                          <td className="px-3 py-2 font-numeric text-xs whitespace-nowrap">
                            {r.date ? (
                              formatDate(r.date)
                            ) : (
                              <span className="text-expense">
                                {r.raw.Data || "—"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {r.kind ? (
                              <Badge
                                variant={
                                  r.kind === "income" ? "income" : "expense"
                                }
                              >
                                {r.kind === "income" ? (
                                  <ArrowUpRight className="h-3 w-3" />
                                ) : (
                                  <ArrowDownRight className="h-3 w-3" />
                                )}
                                {r.kind === "income"
                                  ? t("import.kindIncomeShort")
                                  : t("import.kindExpenseShort")}
                              </Badge>
                            ) : (
                              <span className="text-xs text-expense">
                                {r.raw.Tipo || "—"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-xs">
                            <FieldCell
                              ok={!!acc}
                              raw={r.raw.Conto}
                              resolved={acc?.name}
                              color={acc?.color}
                              suggestion={r.suggestions.Conto}
                              onApply={() =>
                                handleApplyOne(r.rowIndex, "Conto")
                              }
                            />
                          </td>
                          <td className="px-3 py-2 text-xs">
                            <FieldCell
                              ok={!!cat}
                              raw={r.raw.Categoria}
                              rawParent={r.raw.CategoriaPadre}
                              resolved={cat?.name}
                              resolvedParent={
                                cat?.parentId
                                  ? (store.categories.find(
                                      (c) => c.id === cat.parentId
                                    )?.name ?? undefined)
                                  : undefined
                              }
                              color={cat?.color ?? undefined}
                              suggestion={r.suggestions.Categoria}
                              onApply={() =>
                                handleApplyOne(r.rowIndex, "Categoria")
                              }
                            />
                          </td>
                          <td className="px-3 py-2 text-xs">
                            <FieldCell
                              ok={!!ven}
                              raw={r.raw.Fornitore}
                              resolved={ven?.name}
                              color={ven?.color ?? undefined}
                              suggestion={r.suggestions.Fornitore}
                              onApply={() =>
                                handleApplyOne(r.rowIndex, "Fornitore")
                              }
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-numeric text-xs">
                            {r.amount > 0 ? (
                              formatMoney(r.amount)
                            ) : (
                              <span className="text-expense">
                                {r.raw.Importo || "—"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {ok ? (
                              <Badge variant="income" className="gap-1">
                                <CheckCircle2 className="h-3 w-3" />
                                {t("import.statusOk")}
                              </Badge>
                            ) : (
                              <ul className="text-[11px] text-expense space-y-0.5 max-w-[260px]">
                                {r.errors.map((e, i) => (
                                  <li key={i}>• {e}</li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* ===== Modale: file Apple Numbers ===== */}
      <Dialog open={numbersDialogOpen} onOpenChange={setNumbersDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Apple className="h-5 w-5" />
              {t("import.numbersTitle")}
            </DialogTitle>
            <DialogDescription>{t("import.numbersDesc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>{t("import.numbersStep1")}</li>
              <li>{t("import.numbersStep2")}</li>
              <li>{t("import.numbersStep3")}</li>
              <li>{t("import.numbersStep4")}</li>
            </ol>
            <div className="rounded-lg bg-secondary/60 p-3 text-xs text-muted-foreground">
              {t("import.numbersTip")}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setNumbersDialogOpen(false)}>
              {t("import.gotIt")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== Modale: conferma correzioni bulk ===== */}
      <Dialog
        open={pendingCorrections !== null}
        onOpenChange={(o) => {
          if (!o) setPendingCorrections(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-primary" />
              {t("import.correctionsTitle")}
            </DialogTitle>
            <DialogDescription>{t("import.correctionsDesc")}</DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-border/60 divide-y divide-border/40">
            {pendingCorrections?.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                {t("import.correctionsEmpty")}
              </div>
            ) : null}
            {pendingCorrections?.map((p, i) => {
              // Trovo la riga di riferimento per filtrare le categorie per kind
              // (se la riga è "expense", non mostro categorie "income").
              const refRow = validatedRows?.find(
                (r) => r.rowIndex === p.rowIndex
              );
              // Etichetta corrente (mostrata sotto il select per chiarezza
              // visiva) — per Categoria mostra "Padre > Figlia" se p.toParent.
              const currentLabel =
                p.field === "Categoria" && p.toParent
                  ? `${p.toParent} > ${p.to}`
                  : p.to;
              return (
                <div
                  key={`${p.rowIndex}-${p.field}-${i}`}
                  className="grid grid-cols-12 gap-2 items-center px-3 py-2 text-sm"
                >
                  <span className="col-span-2 text-xs text-muted-foreground font-numeric">
                    {t("import.rowN", { n: p.rowIndex + 1 })}
                  </span>
                  <span className="col-span-2 text-xs text-muted-foreground">
                    {t(HEADER_KEY[p.field] ?? p.field)}
                  </span>
                  <span className="col-span-3 text-xs text-expense line-through truncate">
                    {p.from || "—"}
                  </span>
                  <span className="col-span-1 flex justify-center">
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                  </span>
                  {/* Select editabile. Per Categoria uso category.id come value
                      (univoco) e label "Padre > Figlia" per disambiguare nomi
                      duplicati. Per Conto/Fornitore tengo l'approccio per nome. */}
                  {p.field === "Categoria" ? (
                    <CategorySelect
                      categories={store.categories}
                      kindFilter={refRow?.kind ?? null}
                      currentName={p.to}
                      currentParent={p.toParent ?? ""}
                      onChange={(name, parentName) =>
                        updateCorrectionTarget(i, name, parentName)
                      }
                      currentLabel={currentLabel}
                      label={t("import.editTargetAria", {
                        field: t(HEADER_KEY[p.field] ?? p.field),
                        n: p.rowIndex + 1,
                      })}
                    />
                  ) : (
                    <NameSelect
                      targets={
                        p.field === "Conto"
                          ? store.accounts.map((a) => a.name)
                          : store.vendors.map((v) => v.name)
                      }
                      value={p.to}
                      onChange={(v) => updateCorrectionTarget(i, v)}
                      label={t("import.editTargetAria", {
                        field: t(HEADER_KEY[p.field] ?? p.field),
                        n: p.rowIndex + 1,
                      })}
                    />
                  )}
                  {/* Elimina questa correzione: la riga corrispondente non
                      verrà toccata. L'utente può poi aggiustarla a mano nella
                      tabella o saltarla importando solo le valide. */}
                  <button
                    type="button"
                    onClick={() => removeCorrection(i)}
                    aria-label={t("import.removeCorrectionAria", {
                      n: p.rowIndex + 1,
                    })}
                    title={t("import.skipCorrection")}
                    className="col-span-1 inline-flex h-8 w-8 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:text-expense hover:bg-expense-soft/50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setPendingCorrections(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleConfirmAll}
              disabled={(pendingCorrections?.length ?? 0) === 0}
            >
              <CheckCircle2 className="h-4 w-4" />
              {t("import.confirmN", { n: pendingCorrections?.length ?? 0 })}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== Modale: trovati duplicati durante l'import ===== */}
      <Dialog
        open={pendingImport !== null}
        onOpenChange={(o) => {
          if (!o && !importing) setPendingImport(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-warn" />
              {t("import.dupTitle")}
            </DialogTitle>
            <DialogDescription>{t("import.dupDesc")}</DialogDescription>
          </DialogHeader>
          {pendingImport ? (
            <div className="space-y-3 text-sm">
              <ul className="rounded-lg border border-border/60 divide-y divide-border/40 text-xs">
                {pendingImport.existingDupCount > 0 ? (
                  <li className="px-3 py-2 flex items-center justify-between">
                    <span>{t("import.dupExisting")}</span>
                    <strong className="font-numeric text-expense">
                      {pendingImport.existingDupCount}
                    </strong>
                  </li>
                ) : null}
                {pendingImport.batchDupCount > 0 ? (
                  <li className="px-3 py-2 flex items-center justify-between">
                    <span>{t("import.dupBatch")}</span>
                    <strong className="font-numeric text-expense">
                      {pendingImport.batchDupCount}
                    </strong>
                  </li>
                ) : null}
                <li className="px-3 py-2 flex items-center justify-between bg-secondary/40">
                  <span>{t("import.dupUnique")}</span>
                  <strong className="font-numeric text-income">
                    {pendingImport.payload.length -
                      pendingImport.skippableIndices.size}
                  </strong>
                </li>
                {pendingImport.errorSkipped > 0 ? (
                  <li className="px-3 py-2 flex items-center justify-between text-muted-foreground">
                    <span>{t("import.dupErrorSkipped")}</span>
                    <strong className="font-numeric">
                      {pendingImport.errorSkipped}
                    </strong>
                  </li>
                ) : null}
              </ul>
              <p className="text-xs text-muted-foreground">
                {t("import.dupExplain", {
                  unique:
                    pendingImport.payload.length -
                    pendingImport.skippableIndices.size,
                  total: pendingImport.payload.length,
                })}
              </p>
            </div>
          ) : null}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setPendingImport(null)}
              disabled={importing}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!pendingImport) return;
                // Importa TUTTO (anche duplicati)
                executeImport(
                  pendingImport.payload,
                  pendingImport.errorSkipped
                );
              }}
              disabled={importing}
              // Etichetta lunga: deve andare a capo (Button è nowrap di default
              // → su telefono il testo sfondava il dialog e risultava tagliato).
              className="h-auto min-h-10 whitespace-normal"
            >
              {t("import.importAllAnyway", {
                n: pendingImport?.payload.length ?? 0,
              })}
            </Button>
            <Button
              onClick={() => {
                if (!pendingImport) return;
                // Salta i duplicati (tieni solo i non-skippable)
                const filtered = pendingImport.payload.filter(
                  (_, i) => !pendingImport.skippableIndices.has(i)
                );
                if (filtered.length === 0) {
                  toast.info(t("import.allDuplicates"));
                  setPendingImport(null);
                  return;
                }
                executeImport(
                  filtered,
                  pendingImport.errorSkipped +
                    pendingImport.skippableIndices.size
                );
              }}
              disabled={importing}
              className="h-auto min-h-10 whitespace-normal"
            >
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {t("import.skipDupImport", {
                n: pendingImport
                  ? pendingImport.payload.length -
                    pendingImport.skippableIndices.size
                  : 0,
              })}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
