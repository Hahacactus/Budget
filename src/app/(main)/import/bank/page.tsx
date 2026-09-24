"use client";

// =============================================================================
// Import di un estratto conto bancario.
// =============================================================================
// Pagina separata da `/import` di proposito: quella pretende le NOSTRE colonne
// e valida contro categorie e fornitori esistenti. Qui il file lo scrive la
// banca, non c'è niente da validare e non c'è nessuna categoria — il
// riconoscimento sta tutto in `lib/bank-csv.ts`, e questa pagina si limita a
// mostrare cosa ha capito e a farlo confermare.
// =============================================================================

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Upload, AlertTriangle, Check, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useT } from "@/lib/i18n/locale-context";
import { useToast } from "@/components/ui/toaster";
import { formatMoney, errorMessage } from "@/lib/utils";
import { parseBankCsv, type BankParseResult, type BankRow } from "@/lib/bank-csv";
import { analyzeBatchForDuplicates } from "@/lib/duplicates";
import { guessForBankRows, type BankGuess } from "@/lib/bank-categorize";
import { getSystemVendorId } from "@/lib/seed";

/** Quante righe si mostrano in anteprima. Un estratto conto annuale ne ha
 *  centinaia: disegnarle tutte impalla la pagina e non le legge nessuno. Il
 *  conteggio vero resta scritto in cima, e si importa tutto. */
const PREVIEW_MAX = 60;

export default function BankImportPage() {
  const store = useStore();
  // Si importa nei MIEI conti: il selettore in alto, guardando un altro
  // membro, può puntare un conto suo, e quelle righe finirebbero nei miei dati
  // con l'id di un conto non mio.
  const accounts = store.accounts;
  const { selectedAccountId } = useAccount();
  const t = useT();
  const toast = useToast();

  const [fileName, setFileName] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<BankParseResult | null>(null);
  const [accountId, setAccountId] = React.useState<string>("");
  const [importing, setImporting] = React.useState(false);
  const [skipDuplicates, setSkipDuplicates] = React.useState(true);

  // Il conto non arriva dal file — un estratto conto sa di essere di UN conto e
  // non lo scrive da nessuna parte. Si parte da quello selezionato in alto.
  React.useEffect(() => {
    if (!accountId)
      setAccountId(
        accounts.find((a) => a.id === selectedAccountId)?.id ?? accounts[0]?.id ?? ""
      );
  }, [selectedAccountId, accounts, accountId]);

  const onFile = async (file: File) => {
    setFileName(file.name);
    try {
      setResult(parseBankCsv(await file.text()));
    } catch (e) {
      toast.error(t("bank.readFailed"), errorMessage(e));
      setResult(null);
    }
  };

  /** Fornitore e categoria indovinati dalla causale. Il motore è lo stesso
   *  degli scontrini: la memoria delle correzioni batte lo storico, che batte
   *  il dizionario delle insegne. */
  const guesses = React.useMemo<BankGuess[]>(() => {
    if (!result?.rows.length) return [];
    return guessForBankRows(result.rows, {
      vendors: store.vendors,
      categories: store.categories,
      accounts: store.accounts,
      transactions: store.transactions,
      scanMemory: store.scanMemory,
    });
  }, [result, store.vendors, store.categories, store.accounts, store.transactions, store.scanMemory]);

  const categorizzate = React.useMemo(
    () => guesses.filter((g) => g.categoryId).length,
    [guesses]
  );

  const nomeCategoria = React.useCallback(
    (id: string | null) => store.categories.find((c) => c.id === id)?.name ?? null,
    [store.categories]
  );

  /** Quali righe esistono già fra i movimenti veri. Un estratto conto si
   *  riscarica volentieri con qualche giorno di sovrapposizione: senza questo
   *  controllo si raddoppia mezzo mese a ogni import. */
  const duplicates = React.useMemo(() => {
    if (!result?.rows.length || !accountId) return new Set<number>();
    const candidati = result.rows.map((r) => ({
      date: r.date,
      amount: r.amount,
      kind: (r.income ? "income" : "expense") as "income" | "expense",
      accountId,
      // La chiave del doppione guarda anche categoria e fornitore: un
      // estratto conto non li ha, e i movimenti che nascono da qui li lasciano
      // vuoti allo stesso modo. Passare gli stessi valori che verranno scritti
      // e' cio' che rende il confronto sensato.
      categoryId: null,
      vendorId: getSystemVendorId(store.vendors),
    }));
    const analisi = analyzeBatchForDuplicates(candidati, store.transactions);
    const out = new Set<number>();
    analisi.reasons.forEach((info, i) => {
      if (info.existingMatches.length > 0) out.add(i);
    });
    return out;
  }, [result, accountId, store.transactions, store.vendors]);

  const daImportare = React.useMemo(() => {
    if (!result) return [] as { row: BankRow; guess: BankGuess }[];
    return result.rows
      .map((row, i) => ({ row, guess: guesses[i], i }))
      .filter(({ i }) => !(skipDuplicates && duplicates.has(i)));
  }, [result, guesses, duplicates, skipDuplicates]);

  const doImport = async () => {
    if (!daImportare.length || !accountId) return;
    setImporting(true);
    try {
      const sconosciuto = getSystemVendorId(store.vendors);
      const n = await store.bulkAddTransactions(
        daImportare.map(({ row, guess }) => ({
          date: row.date,
          kind: row.income ? ("income" as const) : ("expense" as const),
          accountId,
          categoryId: guess?.categoryId ?? null,
          // Solo fornitori che ESISTONO già. Il motore sa riconoscere anche
          // insegne che l'utente non ha in anagrafica, ma crearne quaranta di
          // colpo durante un import è un effetto collaterale che va deciso
          // guardandoli, non subìto: sta nella revisione dell'import.
          vendorId: guess?.vendorId ?? sconosciuto,
          // La causale intera resta nelle NOTE: è l'unico posto dove non si
          // perde, e serve a ritrovare il movimento cercandolo.
          vendor: "",
          amount: row.amount,
          notes: row.description,
          checked: false,
        }))
      );
      toast.success(t("bank.imported", { n }));
      setResult(null);
      setFileName(null);
    } catch (e) {
      toast.error(t("bank.importFailed"), errorMessage(e));
    } finally {
      setImporting(false);
    }
  };

  const layout = result?.layout;

  return (
    <div className="pb-10">
      <Link
        href="/import"
        className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {t("bank.back")}
      </Link>

      <Card className="mb-4">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t("bank.title")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{t("bank.intro")}</p>
          <input
            type="file"
            accept=".csv,.txt,text/csv"
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
            }}
          />
          {fileName ? (
            <p className="text-xs text-muted-foreground">{fileName}</p>
          ) : null}
        </CardContent>
      </Card>

      {result?.error ? (
        <Card className="mb-4 border-expense/40 bg-expense-soft/40">
          <CardContent className="flex items-start gap-3 p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-expense" />
            <div className="text-sm">
              <p className="font-medium">{t(`bank.err.${result.error === "file vuoto" ? "empty" : result.error === "intestazione non trovata" ? "noHeader" : "noColumns"}`)}</p>
              <p className="mt-1 text-muted-foreground">{t("bank.err.hint")}</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {result && !result.error && layout ? (
        <>
          <Card className="mb-4">
            <CardContent className="space-y-4 p-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Check className="h-4 w-4 text-income" />
                  {layout.preset
                    ? t("bank.recognizedBank", { bank: layout.preset })
                    : t("bank.recognized")}
                </span>
                <span className="text-muted-foreground">
                  {t("bank.foundRows", { n: result.rows.length })}
                </span>
                {result.skipped.length ? (
                  <span className="text-muted-foreground">
                    {t("bank.skippedRows", { n: result.skipped.length })}
                  </span>
                ) : null}
                <span className="text-muted-foreground">
                  {t("bank.categorized", {
                    n: categorizzate,
                    total: result.rows.length,
                  })}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>{t("bank.account")}</Label>
                  <Select value={accountId} onValueChange={(v) => v && setAccountId(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {accounts.map((a) => (
                        <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("bank.accountHint")}
                  </p>
                </div>
                <div>
                  <Label>{t("bank.dateFormat")}</Label>
                  <p className="mt-2 font-numeric text-sm tabular-nums">{layout.dateFormat}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("bank.dateFormatHint")}
                  </p>
                </div>
              </div>

              {duplicates.size ? (
                <label className="flex items-start gap-2 rounded-md bg-muted/50 p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  <span>
                    {t("bank.dupFound", { n: duplicates.size })}{" "}
                    <span className="text-muted-foreground">{t("bank.dupHint")}</span>
                  </span>
                </label>
              ) : null}

              <Button
                onClick={() => void doImport()}
                disabled={importing || !daImportare.length || !accountId}
                className="w-full sm:w-auto"
              >
                {importing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                {t("bank.import", { n: daImportare.length })}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">{t("import.colDate")}</th>
                      <th className="px-3 py-2">{t("bank.colDescription")}</th>
                      <th className="px-3 py-2">{t("bank.colGuess")}</th>
                      <th className="px-3 py-2 text-right">{t("import.colAmount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.slice(0, PREVIEW_MAX).map((r, i) => (
                      <tr
                        key={r.line}
                        className={`border-b last:border-0 ${
                          duplicates.has(i) && skipDuplicates ? "opacity-40" : ""
                        }`}
                      >
                        <td className="whitespace-nowrap px-3 py-2 font-numeric tabular-nums">
                          {r.date}
                        </td>
                        <td className="px-3 py-2">
                          {r.description || <span className="text-muted-foreground">—</span>}
                          {duplicates.has(i) ? (
                            <span className="ml-2 text-xs text-muted-foreground">
                              {t("bank.alreadyThere")}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2">
                          {guesses[i]?.categoryId || guesses[i]?.vendorId ? (
                            <span className="text-xs">
                              {guesses[i]?.vendorId ? (
                                <span className="font-medium">
                                  {guesses[i]?.vendorName}
                                </span>
                              ) : null}
                              {guesses[i]?.vendorId && guesses[i]?.categoryId ? " · " : ""}
                              {nomeCategoria(guesses[i]?.categoryId ?? null) ?? ""}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-2 text-right font-numeric tabular-nums ${
                            r.income ? "text-income" : ""
                          }`}
                        >
                          {r.income ? "+" : "−"}
                          {formatMoney(r.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t px-3 py-2 text-xs text-muted-foreground">
                {t("bank.guessHint")}
              </p>
              {result.rows.length > PREVIEW_MAX ? (
                <p className="border-t px-3 py-2 text-xs text-muted-foreground">
                  {t("bank.previewLimit", {
                    shown: PREVIEW_MAX,
                    total: result.rows.length,
                  })}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {/* Le righe scartate si mostrano SEMPRE, chiuse. Chi importa un
              estratto conto lo confronta col PDF della banca: se tre righe
              spariscono senza dirlo, i conti non tornano e non si sa dove
              guardare. */}
          {result.skipped.length ? (
            <details className="mt-4 rounded-lg border p-3 text-sm">
              <summary className="cursor-pointer text-muted-foreground">
                {t("bank.skippedTitle", { n: result.skipped.length })}
              </summary>
              <ul className="mt-2 space-y-1">
                {result.skipped.map((s) => (
                  <li key={s.line} className="text-xs text-muted-foreground">
                    <span className="font-numeric tabular-nums">
                      {t("bank.lineNo", { n: s.line })}
                    </span>{" "}
                    · {s.reason} · <span className="opacity-70">{s.preview}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
