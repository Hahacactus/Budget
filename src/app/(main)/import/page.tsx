"use client";

import * as React from "react";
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
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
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
import { useStore } from "@/lib/store";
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
import { formatMoney, formatDate } from "@/lib/utils";
import {
  analyzeBatchForDuplicates,
  duplicateKeyOf,
  type DuplicateCandidate,
} from "@/lib/duplicates";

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

  const fileRef = React.useRef<HTMLInputElement>(null);
  const [validatedRows, setValidatedRows] = React.useState<StrictRow[] | null>(
    null
  );
  const [missingHeaders, setMissingHeaders] = React.useState<string[]>([]);
  const [importing, setImporting] = React.useState(false);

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
    try {
      const parsed = await parseStrictFile(file);
      if (!parsed.headersOk) {
        setMissingHeaders(parsed.missingHeaders);
        setValidatedRows(null);
        toast.error(
          "Header mancanti nel file",
          `Mancano: ${parsed.missingHeaders.join(", ")}`
        );
        return;
      }
      if (parsed.rows.length === 0) {
        toast.error(
          "File vuoto",
          "Nessuna riga di dati trovata sotto l'intestazione."
        );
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
          `${ok} righe valide, ${ko} con errori`,
          "Puoi importare solo le valide oppure correggere quelle con errori (suggerimenti su ogni riga)."
        );
      } else {
        toast.success(
          "File valido",
          `${validated.length} righe pronte all'import.`
        );
      }
    } catch (e) {
      toast.error("Lettura file non riuscita", String(e));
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
      toast.info("Nessuna correzione disponibile");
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
      toast.info("Nessuna correzione da applicare");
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
      `${applied} correzioni applicate`,
      "Le righe corrispondenti dovrebbero essere ora valide."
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
            `Import parziale completato`,
            `${created} importate, ${extraSkipped} saltate.`
          );
          // Manteniamo le righe con errori in vista, così l'utente le può
          // sistemare e re-importare. Rimuoviamo le valide già importate.
          const remaining =
            validatedRows?.filter((r) => r.errors.length > 0) ?? [];
          setValidatedRows(remaining.length > 0 ? remaining : null);
        } else {
          toast.success(
            "Import completato",
            `${created} movimenti aggiunti correttamente.`
          );
          setValidatedRows(null);
        }
      } catch (e) {
        toast.error("Import fallito", String(e));
      } finally {
        setImporting(false);
        setPendingImport(null);
      }
    },
    [store, toast, validatedRows]
  );

  const handleImport = async (onlyValid = false) => {
    if (!validatedRows) return;
    const toImport = onlyValid
      ? validatedRows.filter((r) => r.errors.length === 0)
      : validatedRows;
    if (toImport.length === 0) {
      toast.info("Nessuna riga da importare");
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
      toast.info("Nessuna riga importabile");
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
        title="Importa movimenti"
        description="Carica un file Excel/CSV con il formato esatto qui sotto. L'import è rigoroso: solo dati esistenti vengono accettati. Errori di battitura sono correggibili con un click."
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
                downloadTemplate({
                  accounts: store.accounts,
                  categories: store.categories,
                  vendors: store.vendors,
                })
              }
            >
              <Download className="h-4 w-4" />
              Scarica template
            </Button>
            <Button onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" />
              Carica file
            </Button>
          </>
        }
      />

      {/* SPECIFICA DEL FORMATO */}
      <Card className="mb-4">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            Formato richiesto
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Il file deve avere ESATTAMENTE queste colonne (l&apos;header è
            case-insensitive). Le righe con errori non bloccano: puoi importare
            solo quelle valide o correggere errori di battitura.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {REQUIRED_HEADERS.map((h) => (
                    <th key={h} className="px-3 py-2 text-left">
                      {h} <span className="text-expense">*</span>
                    </th>
                  ))}
                  {OPTIONAL_HEADERS.map((h) => (
                    <th key={h} className="px-3 py-2 text-left">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border/60">
                  <td className="px-3 py-2 font-mono text-xs">2026-04-26</td>
                  <td className="px-3 py-2 font-mono text-xs">Uscita</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {store.accounts[0]?.name ?? "Principale"}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {store.categories.find((c) => c.kind === "expense")?.name ??
                      "Spesa alimentare"}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {store.vendors.find((v) => !v.isSystem)?.name ??
                      "Sconosciuto"}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">24,50</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    Spesa settimanale
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul className="mt-4 space-y-1.5 text-xs text-muted-foreground">
            <li>
              <strong className="text-foreground">Data</strong>: gg/mm/aaaa o
              aaaa-mm-gg (anche cella formattata come data Excel).
            </li>
            <li>
              <strong className="text-foreground">Tipo</strong>:{" "}
              <code>Entrata</code> o <code>Uscita</code>.
            </li>
            <li>
              <strong className="text-foreground">Conto</strong> /{" "}
              <strong className="text-foreground">Categoria</strong> /{" "}
              <strong className="text-foreground">Fornitore</strong>: devono
              corrispondere a uno già esistente. Se sbagli capitalizzazione o
              hai un typo (es. <code>Esslunga</code> invece di{" "}
              <code>Esselunga</code>), ti propongo la correzione.
            </li>
            <li>
              <strong className="text-foreground">Importo</strong>: numero
              positivo. La natura entrata/uscita è data dalla colonna Tipo.
            </li>
            <li>
              <strong className="text-foreground">Categoria padre</strong>{" "}
              <em>(opzionale)</em>: serve solo se hai una categoria top-level e
              una sotto-categoria con lo <strong>stesso nome</strong> (es.{" "}
              <code>Vario</code> top-level + <code>Vario</code> sotto{" "}
              <code>Animali</code>). Senza questa colonna, l&apos;import preferisce
              la top-level. Puoi anche scrivere{" "}
              <code>Animali &gt; Vario</code> direttamente nella colonna
              Categoria.
            </li>
            <li className="flex items-center gap-1.5 text-foreground/70 pt-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Niente viene creato in automatico: zero rischio di duplicati.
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
              <p className="font-semibold">Header mancanti nel file</p>
              <p className="text-muted-foreground mt-0.5">
                Aggiungi queste colonne all&apos;intestazione:{" "}
                <strong>{missingHeaders.join(", ")}</strong>. Scarica il
                template per partire da uno schema corretto.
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
              title="Carica un file con il formato corretto"
              description="Suggerimento: scarica prima il template, riempilo e ricarica. Così le intestazioni sono garantite corrette."
              action={{
                label: "Scegli file",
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
                  {validCount} valide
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
                      title="Vai al primo errore (clicca per navigare)"
                      className="rounded-full focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1"
                    >
                      <Badge
                        variant="expense"
                        className="gap-1.5 cursor-pointer hover:opacity-90"
                      >
                        <AlertCircle className="h-3 w-3" />
                        {errorCount} con errori
                      </Badge>
                    </button>
                    {/* Freccia su: errore precedente. */}
                    <button
                      type="button"
                      onClick={() =>
                        goToError((errorCursor < 0 ? 0 : errorCursor) - 1)
                      }
                      disabled={errorCursor <= 0}
                      title="Errore precedente"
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
                      title="Errore successivo"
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
                    {correctableCount} correggibili
                  </Badge>
                ) : null}
                <span className="text-xs text-muted-foreground">
                  {validatedRows.length} righe totali
                </span>
              </div>
              <div className="flex gap-2 flex-wrap">
                {correctableCount > 0 ? (
                  <Button variant="outline" onClick={handleReviewAll}>
                    <Wand2 className="h-4 w-4" />
                    Rivedi e correggi tutto
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  onClick={() => setValidatedRows(null)}
                >
                  Annulla
                </Button>
                <Button
                  size="lg"
                  onClick={() => handleImport(true)}
                  disabled={importing || validCount === 0}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {importing
                    ? "Importazione..."
                    : errorCount > 0
                      ? `Importa solo ${validCount} valide`
                      : `Importa ${validCount} movimenti`}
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
                      <th className="px-3 py-2 text-left">Data</th>
                      <th className="px-3 py-2 text-left">Tipo</th>
                      <th className="px-3 py-2 text-left">Conto</th>
                      <th className="px-3 py-2 text-left">Categoria</th>
                      <th className="px-3 py-2 text-left">Fornitore</th>
                      <th className="px-3 py-2 text-right">Importo</th>
                      <th className="px-3 py-2 text-left">Stato / Errori</th>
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
                                {r.kind === "income" ? "Entr." : "Usc."}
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
                                ok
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
              File Apple Numbers
            </DialogTitle>
            <DialogDescription>
              I file{" "}
              <code className="rounded bg-secondary px-1 py-0.5 text-xs">
                .numbers
              </code>{" "}
              sono in formato proprietario Apple e non possono essere letti
              direttamente da un browser. In due passaggi puoi convertirlo in un
              formato compatibile (Excel o CSV) senza perdere nulla.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>
                Apri il file in <strong>Numbers</strong> sul Mac o su iCloud.
              </li>
              <li>
                Vai su <strong>File → Esporta in → Excel…</strong> (oppure{" "}
                <strong>CSV…</strong> per la massima compatibilità).
              </li>
              <li>
                Salva il file convertito sul desktop (<code>.xlsx</code> o{" "}
                <code>.csv</code>).
              </li>
              <li>
                Torna qui, click su <strong>Carica file</strong> e seleziona il
                file appena esportato.
              </li>
            </ol>
            <div className="rounded-lg bg-secondary/60 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground mb-0.5">Tip:</p>
              Il template scaricabile (bottone &quot;Scarica template&quot;) è
              già un <code>.xlsx</code> pronto. Se Numbers ti chiede il formato,
              tieni quello di default.
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setNumbersDialogOpen(false)}>OK ho capito</Button>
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
              Conferma correzioni
            </DialogTitle>
            <DialogDescription>
              Stai per applicare le seguenti modifiche al file caricato. Niente
              viene salvato finché non clicchi <strong>Conferma</strong>.
              Ricontrolla la lista qui sotto.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-border/60 divide-y divide-border/40">
            {pendingCorrections?.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                Hai rimosso tutte le correzioni. Clicca Annulla per tornare
                indietro o lascia vuoto e Conferma per non applicare nulla.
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
                    riga {p.rowIndex + 1}
                  </span>
                  <span className="col-span-2 text-xs text-muted-foreground">
                    {p.field}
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
                      label={`Modifica target Categoria riga ${p.rowIndex + 1}`}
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
                      label={`Modifica target ${p.field} riga ${p.rowIndex + 1}`}
                    />
                  )}
                  {/* Elimina questa correzione: la riga corrispondente non
                      verrà toccata. L'utente può poi aggiustarla a mano nella
                      tabella o saltarla importando solo le valide. */}
                  <button
                    type="button"
                    onClick={() => removeCorrection(i)}
                    aria-label={`Elimina correzione riga ${p.rowIndex + 1}`}
                    title="Salta questa correzione"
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
              Annulla
            </Button>
            <Button
              onClick={handleConfirmAll}
              disabled={(pendingCorrections?.length ?? 0) === 0}
            >
              <CheckCircle2 className="h-4 w-4" />
              Conferma {pendingCorrections?.length ?? 0} correzioni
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
              Trovati movimenti duplicati
            </DialogTitle>
            <DialogDescription>
              Alcuni movimenti del file combaciano con altri (stessa data,
              importo, conto, categoria e fornitore). Scegli come procedere.
            </DialogDescription>
          </DialogHeader>
          {pendingImport ? (
            <div className="space-y-3 text-sm">
              <ul className="rounded-lg border border-border/60 divide-y divide-border/40 text-xs">
                {pendingImport.existingDupCount > 0 ? (
                  <li className="px-3 py-2 flex items-center justify-between">
                    <span>Già presenti nel DB</span>
                    <strong className="font-numeric text-expense">
                      {pendingImport.existingDupCount}
                    </strong>
                  </li>
                ) : null}
                {pendingImport.batchDupCount > 0 ? (
                  <li className="px-3 py-2 flex items-center justify-between">
                    <span>Duplicati interni al file (dopo il primo)</span>
                    <strong className="font-numeric text-expense">
                      {pendingImport.batchDupCount}
                    </strong>
                  </li>
                ) : null}
                <li className="px-3 py-2 flex items-center justify-between bg-secondary/40">
                  <span>Movimenti unici da importare</span>
                  <strong className="font-numeric text-income">
                    {pendingImport.payload.length -
                      pendingImport.skippableIndices.size}
                  </strong>
                </li>
                {pendingImport.errorSkipped > 0 ? (
                  <li className="px-3 py-2 flex items-center justify-between text-muted-foreground">
                    <span>Righe scartate per errori</span>
                    <strong className="font-numeric">
                      {pendingImport.errorSkipped}
                    </strong>
                  </li>
                ) : null}
              </ul>
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">Salta duplicati</strong>:
                aggiunge solo i {pendingImport.payload.length -
                  pendingImport.skippableIndices.size}{" "}
                movimenti unici (consigliato).{" "}
                <strong className="text-foreground">
                  Importa tutto comunque
                </strong>
                : aggiunge tutti i {pendingImport.payload.length} movimenti,
                anche se duplicati di esistenti.
              </p>
            </div>
          ) : null}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setPendingImport(null)}
              disabled={importing}
            >
              Annulla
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
            >
              Importa tutto comunque ({pendingImport?.payload.length ?? 0})
            </Button>
            <Button
              onClick={() => {
                if (!pendingImport) return;
                // Salta i duplicati (tieni solo i non-skippable)
                const filtered = pendingImport.payload.filter(
                  (_, i) => !pendingImport.skippableIndices.has(i)
                );
                if (filtered.length === 0) {
                  toast.info(
                    "Tutti i movimenti erano duplicati: niente da importare."
                  );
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
            >
              <CheckCircle2 className="h-4 w-4" />
              Salta duplicati e importa{" "}
              {pendingImport
                ? pendingImport.payload.length -
                  pendingImport.skippableIndices.size
                : 0}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// =============================================================================
// FieldCell — mostra una cella con stato OK / errore + suggestion clickabile
// =============================================================================

function FieldCell({
  ok,
  raw,
  rawParent,
  resolved,
  resolvedParent,
  color,
  suggestion,
  onApply,
}: {
  ok: boolean;
  raw: string;
  /** Solo per Categoria: nome del padre nel file (raw.CategoriaPadre) se
   *  presente, per mostrare path "Padre > Figlia" anche prima della risoluzione. */
  rawParent?: string;
  resolved?: string;
  /** Solo per Categoria: nome del padre della categoria risolta, per
   *  mostrare path "Padre > Figlia" anche dopo il match riuscito. */
  resolvedParent?: string;
  color?: string | null;
  suggestion?: {
    from: string;
    to: string;
    resolvedId: string;
    toParent?: string;
  };
  onApply: () => void;
}) {
  const rawLabel = rawParent ? `${rawParent} > ${raw}` : raw;
  const resolvedLabel = resolvedParent
    ? `${resolvedParent} > ${resolved}`
    : resolved;
  if (ok && resolved) {
    return (
      <span className="flex items-center gap-1.5">
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ background: color ?? "currentColor" }}
        />
        <span className="truncate max-w-[180px]" title={resolvedLabel}>
          {resolvedLabel}
        </span>
      </span>
    );
  }
  if (suggestion) {
    const suggestionLabel = suggestion.toParent
      ? `${suggestion.toParent} > ${suggestion.to}`
      : suggestion.to;
    return (
      <div className="space-y-1">
        <span className="text-expense block truncate max-w-[180px]" title={rawLabel}>
          {rawLabel || "—"}
        </span>
        <button
          type="button"
          onClick={onApply}
          className="inline-flex items-center gap-1 rounded-lg border border-warn/40 bg-warn-soft px-1.5 py-0.5 text-[10px] font-medium text-foreground/80 hover:bg-warn-soft/80 transition-colors"
          title={`Correggi: "${suggestion.from}" → "${suggestionLabel}"`}
        >
          <Wand2 className="h-2.5 w-2.5" />
          {suggestion.from}
          <ArrowRight className="h-2.5 w-2.5" />
          <span className="font-semibold">{suggestionLabel}</span>
        </button>
      </div>
    );
  }
  return (
    <span className="text-expense block truncate max-w-[180px]" title={rawLabel}>
      {rawLabel || "—"}
    </span>
  );
}

// =============================================================================
// NameSelect — select semplice per Conto/Fornitore (lookup per nome univoco).
// =============================================================================

function NameSelect({
  targets,
  value,
  onChange,
  label,
}: {
  targets: string[];
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  // Garantisco che il valore corrente sia sempre presente (anche se non valido)
  // così l'UI non sembra "vuota" mostrando implicitamente la prima opzione.
  const opts = targets.includes(value) ? targets : [value, ...targets];
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="col-span-3 h-8 rounded-md border border-border/60 bg-background px-2 text-xs font-semibold text-income focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {opts.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}

// =============================================================================
// CategorySelect — select per Categoria con disambiguazione "Padre > Figlia".
// Usa category.id come value (univoco) per evitare collisioni di nome (es.
// top-level "Vario" + sotto "Animali > Vario") e ritorna (name, parentName)
// al chiamante. Filtra per kind quando la riga lo specifica.
// =============================================================================

function CategorySelect({
  categories,
  kindFilter,
  currentName,
  currentParent,
  onChange,
  currentLabel,
  label,
}: {
  categories: Array<{
    id: string;
    name: string;
    parentId?: string | null;
    kind?: "income" | "expense";
  }>;
  kindFilter: "income" | "expense" | null;
  currentName: string;
  currentParent: string;
  onChange: (name: string, parentName: string) => void;
  /** Etichetta human-readable corrente (es. "Animali > Vario") per fallback
   *  quando il valore corrente non corrisponde a nessuna categoria esistente. */
  currentLabel: string;
  label: string;
}) {
  const filtered = React.useMemo(
    () =>
      categories.filter((c) => !kindFilter || c.kind === kindFilter),
    [categories, kindFilter]
  );
  const catById = React.useMemo(
    () => new Map(filtered.map((c) => [c.id, c])),
    [filtered]
  );
  // Trovo l'id della categoria che corrisponde al (currentName, currentParent)
  // — se nessuno corrisponde, uso un sentinel "__custom__" per renderizzare
  // un'option fittizia col label originale.
  const currentId = React.useMemo(() => {
    const match = filtered.find((c) => {
      if (c.name !== currentName) return false;
      if (!c.parentId) return !currentParent;
      const p = catById.get(c.parentId);
      return p?.name === currentParent;
    });
    return match?.id ?? "__custom__";
  }, [filtered, catById, currentName, currentParent]);

  return (
    <select
      value={currentId}
      onChange={(e) => {
        const id = e.target.value;
        if (id === "__custom__") return;
        const cat = catById.get(id);
        if (!cat) return;
        const parent = cat.parentId ? catById.get(cat.parentId) : null;
        onChange(cat.name, parent?.name ?? "");
      }}
      aria-label={label}
      className="col-span-3 h-8 rounded-md border border-border/60 bg-background px-2 text-xs font-semibold text-income focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {currentId === "__custom__" ? (
        <option value="__custom__">{currentLabel} (custom)</option>
      ) : null}
      {filtered.map((c) => {
        const parent = c.parentId ? catById.get(c.parentId) : null;
        const optLabel = parent ? `${parent.name} > ${c.name}` : c.name;
        return (
          <option key={c.id} value={c.id}>
            {optLabel}
          </option>
        );
      })}
    </select>
  );
}
