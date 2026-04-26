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
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/toaster";
import {
  parseStrictFile,
  validateStrictRows,
  applyRowSuggestion,
  downloadTemplate,
  REQUIRED_HEADERS,
  OPTIONAL_HEADERS,
  type StrictRow,
} from "@/lib/import-strict";
import { formatMoney, formatDate } from "@/lib/utils";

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

  const onPickFile = async (file: File) => {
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

  // Autocorrezione bulk: applica TUTTI i suggerimenti disponibili in una volta.
  // Utile quando l'utente ha 30 righe con typo similari ("Esselunga" vs "Esselunga ").
  const handleApplyAll = () => {
    if (!validatedRows) return;
    let applied = 0;
    let next = validatedRows.slice();
    for (let i = 0; i < next.length; i++) {
      const r = next[i];
      // Itera fino a esaurire i suggerimenti (alcune righe potrebbero avere
      // più di un campo correggibile).
      let cur = r;
      while (
        cur.suggestions.Conto ||
        cur.suggestions.Categoria ||
        cur.suggestions.Fornitore
      ) {
        const field: "Conto" | "Categoria" | "Fornitore" = cur.suggestions.Conto
          ? "Conto"
          : cur.suggestions.Categoria
            ? "Categoria"
            : "Fornitore";
        cur = applyRowSuggestion(cur, field, { rows: [cur], ...validateOpts });
        applied++;
      }
      next[i] = cur;
    }
    setValidatedRows(next);
    if (applied > 0) {
      toast.success(
        `${applied} correzioni applicate`,
        "Le righe ora dovrebbero essere valide."
      );
    } else {
      toast.info("Nessuna correzione disponibile");
    }
  };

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
    const skipped = toImport.length - valid.length;

    setImporting(true);
    try {
      let created = 0;
      for (const r of valid) {
        if (!r.kind || !r.accountId || !r.date || !r.vendorId) continue;
        await store.addTransaction({
          date: r.date,
          kind: r.kind,
          accountId: r.accountId,
          categoryId: r.categoryId,
          vendorId: r.vendorId,
          vendor: r.vendor,
          amount: r.amount,
          notes: r.notes || null,
          checked: false,
          receiptImage: null,
        });
        created++;
      }
      if (skipped > 0) {
        toast.success(
          `Import parziale completato`,
          `${created} importate, ${skipped} saltate per errori (correggibili o no).`
        );
        // Manteniamo le righe con errori in vista, così l'utente le può
        // sistemare e re-importare. Rimuoviamo le valide già importate.
        const remaining = validatedRows.filter((r) => r.errors.length > 0);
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
    }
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
              accept=".xlsx,.xls,.csv"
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
                  <Badge variant="expense" className="gap-1.5">
                    <AlertCircle className="h-3 w-3" />
                    {errorCount} con errori
                  </Badge>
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
                  <Button variant="outline" onClick={handleApplyAll}>
                    <Wand2 className="h-4 w-4" />
                    Correggi tutto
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
                          className={`border-t border-border/60 ${ok ? "" : "bg-expense-soft/30"}`}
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
                              resolved={cat?.name}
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
    </div>
  );
}

// =============================================================================
// FieldCell — mostra una cella con stato OK / errore + suggestion clickabile
// =============================================================================

function FieldCell({
  ok,
  raw,
  resolved,
  color,
  suggestion,
  onApply,
}: {
  ok: boolean;
  raw: string;
  resolved?: string;
  color?: string | null;
  suggestion?: { from: string; to: string; resolvedId: string };
  onApply: () => void;
}) {
  if (ok && resolved) {
    return (
      <span className="flex items-center gap-1.5">
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ background: color ?? "currentColor" }}
        />
        <span className="truncate max-w-[140px]">{resolved}</span>
      </span>
    );
  }
  if (suggestion) {
    return (
      <div className="space-y-1">
        <span className="text-expense block truncate max-w-[140px]">
          {raw || "—"}
        </span>
        <button
          type="button"
          onClick={onApply}
          className="inline-flex items-center gap-1 rounded-lg border border-warn/40 bg-warn-soft px-1.5 py-0.5 text-[10px] font-medium text-foreground/80 hover:bg-warn-soft/80 transition-colors"
          title={`Correggi: "${suggestion.from}" → "${suggestion.to}"`}
        >
          <Wand2 className="h-2.5 w-2.5" />
          {suggestion.from}
          <ArrowRight className="h-2.5 w-2.5" />
          <span className="font-semibold">{suggestion.to}</span>
        </button>
      </div>
    );
  }
  return (
    <span className="text-expense block truncate max-w-[140px]">
      {raw || "—"}
    </span>
  );
}
