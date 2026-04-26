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

  // Set di fornitori già visti nelle transactions, per validare "no nuovi
  // fornitori". Calcolato sulle transazioni correnti del DB.
  const knownVendors = React.useMemo(() => {
    const set = new Set<string>();
    for (const t of store.transactions) {
      if (t.vendor && t.vendor.trim()) {
        set.add(t.vendor.toLowerCase().trim());
      }
    }
    return set;
  }, [store.transactions]);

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
        accounts: store.accounts,
        categories: store.categories,
        knownVendors,
      });
      setValidatedRows(validated);
      const ok = validated.filter((r) => r.errors.length === 0).length;
      const ko = validated.length - ok;
      if (ko > 0) {
        toast.error(
          `${ko} righe con errori`,
          `${ok} valide. Risolvi gli errori prima di importare.`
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

  const handleImport = async () => {
    if (!validatedRows) return;
    const errs = validatedRows.filter((r) => r.errors.length > 0);
    if (errs.length > 0) {
      toast.error(
        `${errs.length} righe con errori`,
        "Sistema gli errori prima di importare. L'import strict NON crea nuove categorie/conti/fornitori."
      );
      return;
    }
    setImporting(true);
    try {
      let created = 0;
      for (const r of validatedRows) {
        if (!r.kind || !r.accountId || !r.date) continue; // safety
        await store.addTransaction({
          date: r.date,
          kind: r.kind,
          accountId: r.accountId,
          categoryId: r.categoryId,
          vendor: r.vendor,
          amount: r.amount,
          notes: r.notes || null,
          checked: false,
          receiptImage: null,
        });
        created++;
      }
      toast.success(
        "Import completato",
        `${created} movimenti aggiunti correttamente.`
      );
      setValidatedRows(null);
    } catch (e) {
      toast.error("Import fallito", String(e));
    } finally {
      setImporting(false);
    }
  };

  const validCount = validatedRows?.filter((r) => r.errors.length === 0).length ?? 0;
  const errorCount = validatedRows ? validatedRows.length - validCount : 0;

  return (
    <div>
      <PageHeader
        title="Importa movimenti"
        description="Carica un file Excel/CSV con il formato esatto qui sotto. L'import è rigoroso: se trova categorie/conti/fornitori sconosciuti dà errore (così non crea duplicati per maiuscole/minuscole)."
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

      {/* SPECIFICA DEL FORMATO — sempre visibile in cima */}
      <Card className="mb-4">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            Formato richiesto
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Il file deve avere ESATTAMENTE queste colonne (l&apos;header è
            case-insensitive). Fornitore può essere vuoto, Note è opzionale.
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
                  <td className="px-3 py-2 font-mono text-xs">Esselunga</td>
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
              <strong className="text-foreground">Data</strong>: gg/mm/aaaa
              oppure aaaa-mm-gg (anche cella formattata come data Excel).
            </li>
            <li>
              <strong className="text-foreground">Tipo</strong>: solo{" "}
              <code>Entrata</code> o <code>Uscita</code> (anche minuscolo).
            </li>
            <li>
              <strong className="text-foreground">Conto</strong> e{" "}
              <strong className="text-foreground">Categoria</strong>: devono
              corrispondere a uno già esistente (case-insensitive). Se sbagli
              capitalizzazione o spazi, ti dico quale intendevi.
            </li>
            <li>
              <strong className="text-foreground">Fornitore</strong>: deve
              essere stato già usato in qualche movimento esistente, sennò
              errore (così non crei doppioni{" "}
              <code>esselunga</code>/<code>Esselunga</code>).
            </li>
            <li>
              <strong className="text-foreground">Importo</strong>: numero
              positivo (la natura entrata/uscita è data dalla colonna Tipo).
              Virgola o punto come separatore decimale.
            </li>
            <li className="flex items-center gap-1.5 text-foreground/70 pt-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Niente viene creato in automatico: zero rischio di duplicati
              tipo <code>alimentari</code> / <code>Alimentari</code>.
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* HEADER MANCANTI — fix evidente */}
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
          {/* RIASSUNTO */}
          <Card className="mb-3">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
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
                <span className="text-xs text-muted-foreground">
                  {validatedRows.length} righe totali
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setValidatedRows(null)}
                >
                  Annulla
                </Button>
                <Button
                  size="lg"
                  onClick={handleImport}
                  disabled={importing || errorCount > 0 || validCount === 0}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {importing
                    ? "Importazione..."
                    : errorCount > 0
                      ? `Risolvi ${errorCount} errori`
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
                  <thead className="bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground sticky top-0">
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
                              <span className="text-expense">{r.raw.Data || "—"}</span>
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
                            {acc ? (
                              <span className="flex items-center gap-1.5">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ background: acc.color }}
                                />
                                {acc.name}
                              </span>
                            ) : (
                              <span className="text-expense">
                                {r.raw.Conto || "—"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-xs">
                            {cat ? (
                              <span className="flex items-center gap-1.5">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{
                                    background: cat.color ?? "currentColor",
                                  }}
                                />
                                {cat.name}
                              </span>
                            ) : (
                              <span className="text-expense">
                                {r.raw.Categoria || "—"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-xs truncate max-w-[160px]">
                            {r.vendor || (
                              <span className="text-muted-foreground">—</span>
                            )}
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
                              <ul className="text-[11px] text-expense space-y-0.5">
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
