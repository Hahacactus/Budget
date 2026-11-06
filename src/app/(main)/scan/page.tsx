"use client";

import * as React from "react";
import {
  Camera,
  Image as ImageIcon,
  RotateCcw,
  CheckCircle2,
  Loader2,
  ScanLine,
  AlertCircle,
  BrainCircuit,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { findDuplicateTransactions } from "@/lib/duplicates";
import type { Transaction } from "@/lib/types";
import {
  TransactionForm,
  type TransactionFormValues,
} from "@/components/transactions/transaction-form";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useNewTransaction, useSharedScope } from "@/lib/groups/scope-context";
import { useToast } from "@/components/ui/toaster";
import {
  runOcr,
  suggestFromReceipt,
  vendorNameKey,
  type OcrResult,
  type ReceiptSuggestion,
} from "@/lib/ocr";
import { compressReceiptImage } from "@/lib/ocr/preprocess";
import { isAndroid } from "@/lib/native";
import { askChoice } from "@/components/ui/confirm";
import {
  cameraDenied,
  mlkitChoice,
  setMlkitChoice,
  openAppSettings,
  prewarmReceiptAi,
  readReceiptWithAi,
  receiptAiEnabled,
  receiptAiStatus,
  type AiReading,
} from "@/lib/ocr/native-ocr";
import { errorMessage, formatMoney } from "@/lib/utils";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { getSystemVendorId } from "@/lib/seed";
import { useT } from "@/lib/i18n/locale-context";

type Stage = "capture" | "preview" | "form";

export default function ScanPage() {
  const store = useStore();
  const { selectedAccountId } = useAccount();
  const newTx = useNewTransaction();
  const share = useSharedScope();

  // Guardando un altro membro lo scontrino va sul SUO conto, come «Nuovo
  // movimento» da lì — e allora anche i suggerimenti si cercano fra le SUE
  // categorie, i SUOI fornitori e i SUOI movimenti: i miei, su quel conto, non
  // esistono. La memoria degli esercenti invece resta mia e non si usa.
  const baseAccountId = newTx.defaultAccountFor(selectedAccountId);
  const sharedTarget = newTx.isShared(baseAccountId) ? baseAccountId : null;
  const targetLists = React.useMemo(() => {
    if (!sharedTarget) return null;
    const p = share.pickablesByEditableAccount.get(sharedTarget);
    return {
      vendors: p?.vendors ?? [],
      categories: p?.categories ?? [],
      transactions: (share.shared?.transactions ?? [])
        .filter((s) => s.tx.accountId === sharedTarget)
        .map((s) => s.tx),
    };
  }, [sharedTarget, share.pickablesByEditableAccount, share.shared]);
  const toast = useToast();
  const t = useT();

  const [stage, setStage] = React.useState<Stage>("capture");
  const [imageData, setImageData] = React.useState<string | null>(null);
  const [pendingDup, setPendingDup] = React.useState<{
    values: TransactionFormValues;
    matches: Transaction[];
  } | null>(null);
  const [ocr, setOcr] = React.useState<OcrResult | null>(null);
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  // Apple Intelligence: solo sugli iPhone che ce l'hanno, e se l'interruttore
  // delle Impostazioni è acceso. `aiPhase` = l'OCR ha finito e legge il modello.
  const [aiReady, setAiReady] = React.useState(false);
  const [aiPhase, setAiPhase] = React.useState(false);
  React.useEffect(() => {
    if (!receiptAiEnabled()) return;
    void receiptAiStatus().then((s) => setAiReady(s === "available"));
  }, []);

  const cameraInputRef = React.useRef<HTMLInputElement>(null);
  const galleryInputRef = React.useRef<HTMLInputElement>(null);

  // Fotocamera negata = `<input capture>` si apre tutta nera: si avvisa invece.
  // Il permesso si legge PRIMA del click (all'apertura e al tocco del bottone),
  // mai con un `await` dentro il click: WebKit può non considerarlo più un gesto
  // dell'utente, e allora non si aprirebbe niente nemmeno a chi ha il permesso.
  const cameraBlocked = React.useRef(false);
  const [cameraDialog, setCameraDialog] = React.useState(false);
  const refreshCamera = React.useCallback(() => {
    void cameraDenied().then((denied) => {
      cameraBlocked.current = denied;
    });
  }, []);
  React.useEffect(refreshCamera, [refreshCamera]);

  const handleFile = async (file: File) => {
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setImageData(reader.result as string);
      setStage("preview");
      // Il modello si carica mentre si guarda l'anteprima.
      if (aiReady) prewarmReceiptAi();
    };
    reader.onerror = () => setError(t("scan.readError"));
    reader.readAsDataURL(file);
  };

  // La ✕ annulla anche una lettura in corso: il risultato che arriva dopo
  // non deve riportare al modulo.
  const runId = React.useRef(0);

  const onConfirm = async () => {
    if (!imageData) return;
    const id = ++runId.current;
    setRunning(true);
    setError(null);
    try {
      // Android: ML Kit solo col consenso, chiesto qui la prima volta.
      if (isAndroid() && mlkitChoice() === null) {
        const yes = await askChoice(
          t("scanMlkit.ask"),
          t("scanMlkit.yes"),
          t("scanMlkit.no")
        );
        if (yes !== null) setMlkitChoice(yes ? "yes" : "no");
      }
      const result = await runOcr(imageData);
      let ai: AiReading | null = null;
      if (aiReady) {
        setAiPhase(true);
        ai = await readReceiptWithAi(result.rawText);
      }
      if (id !== runId.current) return;
      setOcr({ ...result, ai });
      setStage("form");
    } catch (e) {
      console.error(e);
      if (id !== runId.current) return;
      setError(t("scan.ocrError"));
      setOcr({
        rawText: "",
        amount: null,
        date: null,
        vendor: null,
        piva: null,
        engine: "tesseract",
      });
      setStage("form");
    } finally {
      setRunning(false);
      setAiPhase(false);
    }
  };

  const onRetake = () => {
    runId.current++;
    setRunning(false);
    setAiPhase(false);
    setImageData(null);
    setOcr(null);
    setStage("capture");
  };

  // Suggerimenti incrociati con TUTTI i dati dell'utente: memoria delle
  // correzioni (scan_memory) → storico del fornitore → regole merceologiche.
  // Calcolato QUI (non nel FormStage) perché il salvataggio usa le stesse
  // impronte per l'apprendimento.
  const suggestion = React.useMemo(
    () =>
      suggestFromReceipt(
        {
          rawText: ocr?.rawText ?? "",
          vendor: ocr?.vendor ?? null,
          piva: ocr?.piva ?? null,
          ai: ocr?.ai ?? null,
        },
        targetLists
          ? {
              vendors: targetLists.vendors,
              categories: targetLists.categories,
              accounts: [],
              transactions: targetLists.transactions,
              scanMemory: [],
            }
          : {
              vendors: store.vendors,
              categories: store.categories,
              accounts: store.accounts,
              transactions: store.transactions,
              scanMemory: store.scanMemory,
            }
      ),
    [
      ocr,
      targetLists,
      store.vendors,
      store.categories,
      store.accounts,
      store.transactions,
      store.scanMemory,
    ]
  );

  // Salvataggio effettivo, separato così possiamo interporre la conferma
  // duplicato (come nella pagina Movimenti).
  const persist = async (values: TransactionFormValues) => {
    try {
      // Sul conto di un ALTRO membro il movimento nasce sul suo conto (via
      // `useNewTransaction`), e due cose restano fuori: la foto, che vive su
      // questo dispositivo accanto ai MIEI movimenti, e l'apprendimento, che
      // insegnerebbe alla mia memoria una categoria sua.
      const onSharedAccount = newTx.isShared(values.accountId);
      // L'immagine viene COMPRESSA prima di entrare nello stato: la foto grezza
      // (3-7 MB base64) manderebbe in overflow il localStorage del WebView.
      // L'OCR gira già sull'immagine a piena qualità (imageData), qui tocchiamo
      // solo la copia archiviata.
      const stored =
        imageData && !onSharedAccount ? await compressReceiptImage(imageData) : null;
      // values contiene già accountId (dal form). Aggiungiamo solo l'immagine.
      await newTx.add({
        ...values,
        receiptImage: stored,
      });
      // APPRENDIMENTO (best-effort, non blocca il flusso): memorizza le scelte
      // FINALI dell'utente per questo esercente — conferme e correzioni
      // insegnano allo stesso modo, il prossimo scontrino si precompila.
      if (values.kind === "expense" && !onSharedAccount) {
        const sysId = getSystemVendorId(store.vendors);
        const chosenVendorId =
          values.vendorId && values.vendorId !== sysId ? values.vendorId : null;
        // Oltre alle impronte lette dallo scontrino (P.IVA/nome OCR), impara
        // anche quella del nome del fornitore SCELTO: così un futuro scontrino
        // dello stesso esercente aggancia la memoria anche se l'OCR legge
        // l'intestazione in modo diverso (memoria per tipologia, non per
        // scontrino identico).
        const fps = new Set(suggestion.fingerprints);
        if (chosenVendorId && values.vendor) {
          const key = vendorNameKey(values.vendor);
          if (key.length >= 3) fps.add(`name:${key}`);
        }
        if (fps.size) {
          store
            .learnScanChoice({
              fingerprints: Array.from(fps),
              vendorId: chosenVendorId,
              categoryId: values.categoryId ?? null,
              accountId: values.accountId || null,
            })
            .catch((e) => console.warn("[scan] apprendimento non salvato:", e));
        }
      }
      toast.success(t(onSharedAccount ? "sharing.movementAdded" : "scan.saved"));
      // Si torna DIRETTAMENTE alla schermata di scansione: il toast basta come
      // conferma, una schermata intermedia costringerebbe a un tap in più.
      setImageData(null);
      setOcr(null);
      setError(null);
      setStage("capture");
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    }
  };

  const onSave = async (values: TransactionFormValues) => {
    // Come la pagina Movimenti: se lo scontrino combacia con un movimento già
    // presente, chiediamo conferma invece di creare un doppione silenziosamente.
    const matches = findDuplicateTransactions(
      {
        date: values.date,
        amount: values.amount,
        accountId: values.accountId,
        categoryId: values.categoryId,
        vendorId: values.vendorId,
        kind: values.kind,
      },
      // Fra i movimenti di chi possiede il conto scelto.
      newTx.isShared(values.accountId)
        ? (share.shared?.transactions ?? []).map((s) => s.tx)
        : store.transactions
    );
    if (matches.length > 0) {
      setPendingDup({ values, matches });
      return;
    }
    await persist(values);
  };

  return (
    <div>
      <PageHeader
        title={t("scan.title")}
        description={t("scan.description")}
      />

      {stage === "capture" ? (
        <CaptureStage
          onCameraPress={refreshCamera}
          onCameraClick={() => {
            if (cameraBlocked.current) setCameraDialog(true);
            else cameraInputRef.current?.click();
          }}
          onGalleryClick={() => galleryInputRef.current?.click()}
        />
      ) : null}

      {stage === "preview" && imageData ? (
        <PreviewStage
          image={imageData}
          running={running}
          aiPhase={aiPhase}
          error={error}
          onRetake={onRetake}
          onConfirm={onConfirm}
        />
      ) : null}

      {stage === "form" && imageData ? (
        <FormStage
          image={imageData}
          ocr={ocr}
          suggestion={suggestion}
          error={error}
          onRetake={onRetake}
          onSave={onSave}
          categories={store.categories}
          accounts={store.accounts}
          vendors={store.vendors}
          suggestedFrom={targetLists ?? undefined}
          defaultAccountId={
            // Sul conto di un altro membro si resta lì. Altrimenti il conto
            // APPRESO/ABITUALE per questo esercente ha priorità sul conto
            // selezionato in giro per l'app.
            sharedTarget ?? suggestion.accountId ?? baseAccountId
          }
          onCreateCategory={async (input) => {
            try {
              const created = await store.addCategory(input);
              toast.success(
                t("scan.catCreated"),
                t("scan.catCreatedDesc", { name: created.name })
              );
              return created;
            } catch (err) {
              console.error("Creazione categoria fallita:", err);
              const msg = (err as Error)?.message ?? String(err);
              if (isSchemaMissingError(err)) {
                toast.error(t("tx.schemaTitle"), t("tx.schemaCatDesc"), {
                  label: t("tx.copySqlOpen"),
                  onClick: async () => {
                    const { copied } = await applySchemaFix();
                    toast.info(
                      copied ? t("tx.sqlCopied") : t("tx.sqlEditorOpen"),
                      copied ? t("tx.sqlPaste") : t("tx.sqlManual")
                    );
                  },
                });
              } else {
                toast.error(t("scan.catFailed"), msg);
              }
              throw err;
            }
          }}
          onCreateVendor={async (input) => {
            try {
              const created = await store.addVendor(input);
              toast.success(
                t("scan.venCreated"),
                t("scan.venCreatedDesc", { name: created.name })
              );
              return created;
            } catch (err) {
              console.error("Creazione fornitore fallita:", err);
              const msg = (err as Error)?.message ?? String(err);
              if (isSchemaMissingError(err)) {
                toast.error(t("tx.schemaTitle"), t("tx.schemaVenDesc"), {
                  label: t("tx.copySqlOpen"),
                  onClick: async () => {
                    const { copied } = await applySchemaFix();
                    toast.info(
                      copied ? t("tx.sqlCopied") : t("tx.sqlEditorOpen"),
                      copied ? t("tx.sqlPaste") : t("tx.sqlManual")
                    );
                  },
                });
              } else {
                toast.error(t("scan.venFailed"), msg);
              }
              throw err;
            }
          }}
        />
      ) : null}

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />

      <Dialog open={cameraDialog} onOpenChange={setCameraDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("scan.cameraDeniedTitle")}</DialogTitle>
            <DialogDescription>{t("scan.cameraDeniedDesc")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setCameraDialog(false);
                galleryInputRef.current?.click();
              }}
            >
              <ImageIcon className="h-4 w-4" />
              {t("scan.fromGallery")}
            </Button>
            <Button
              onClick={() => {
                setCameraDialog(false);
                openAppSettings();
              }}
            >
              {t("scan.openSettings")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Conferma duplicato: lo scontrino combacia con un movimento esistente */}
      <Dialog
        open={!!pendingDup}
        onOpenChange={(o) => {
          if (!o) setPendingDup(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("tx.dupTitle")}</DialogTitle>
            <DialogDescription>
              {pendingDup
                ? t(
                    pendingDup.matches.length === 1
                      ? "tx.dupDesc_one"
                      : "tx.dupDesc_other",
                    { n: pendingDup.matches.length }
                  )
                : null}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPendingDup(null)}>
              {t("tx.dupCancel")}
            </Button>
            <Button
              onClick={() => {
                const values = pendingDup?.values;
                setPendingDup(null);
                if (values) void persist(values);
              }}
            >
              {t("tx.dupConfirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CaptureStage({
  onCameraPress,
  onCameraClick,
  onGalleryClick,
}: {
  onCameraPress: () => void;
  onCameraClick: () => void;
  onGalleryClick: () => void;
}) {
  const t = useT();
  return (
    <Card>
      <CardContent className="p-6 md:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-accent text-primary shadow-soft">
            <ScanLine className="h-9 w-9" strokeWidth={1.75} />
          </div>
          <h2 className="mt-5 text-xl font-semibold">
            {t("scan.captureTitle")}
          </h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            {t("scan.captureDesc")}
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-2">
            <Button
              size="xl"
              data-tour="page-scan-cta"
              onPointerDown={onCameraPress}
              onClick={onCameraClick}
              className="min-w-[180px]"
            >
              <Camera className="h-5 w-5" />
              {t("scan.openCamera")}
            </Button>
            <Button
              size="xl"
              variant="outline"
              data-tour="page-scan-cta-alt"
              onClick={onGalleryClick}
              className="min-w-[180px]"
            >
              <ImageIcon className="h-5 w-5" />
              {t("scan.fromGallery")}
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            {t("scan.onDevice")}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

/** ✕ in alto a destra sullo scontrino: si torna alla scelta della foto senza
 *  salvare niente, anche mentre la lettura è in corso. */
function CancelScan({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("common.cancel")}
      className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-border/60 bg-background/90 text-foreground shadow-soft backdrop-blur-sm"
    >
      <X className="h-5 w-5" />
    </button>
  );
}

function PreviewStage({
  image,
  running,
  aiPhase,
  error,
  onRetake,
  onConfirm,
}: {
  image: string;
  running: boolean;
  aiPhase: boolean;
  error: string | null;
  onRetake: () => void;
  onConfirm: () => void;
}) {
  const t = useT();
  return (
    <Card>
      <CardContent className="p-3 md:p-4">
        <div className="relative mx-auto max-w-2xl overflow-hidden rounded-2xl bg-foreground/5 border border-border/60">
          <CancelScan onClick={onRetake} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt="Anteprima scontrino"
            className="block w-full h-auto max-h-[70vh] object-contain bg-black/5"
          />
          {running ? (
            <div className="absolute inset-0 flex items-center justify-center bg-foreground/40 backdrop-blur-sm">
              <div className="rounded-2xl bg-card px-4 py-3 shadow-soft-lg flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <div>
                  <p className="text-sm font-semibold">
                    {aiPhase ? t("scan.aiReading") : t("scan.recognizing")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {aiPhase ? t("scan.aiReadingDesc") : t("scan.recognizingDesc")}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {error ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-expense-soft px-3 py-2 text-sm text-expense-foreground">
            <AlertCircle className="h-4 w-4 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="mt-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button variant="outline" onClick={onRetake}>
            <RotateCcw className="h-4 w-4" />
            {t("scan.discardRetry")}
          </Button>
          <Button onClick={onConfirm} disabled={running} size="lg">
            <CheckCircle2 className="h-4 w-4" />
            {t("scan.confirmRead")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function FormStage({
  image,
  ocr,
  suggestion,
  error,
  onRetake,
  onSave,
  categories,
  accounts,
  vendors,
  suggestedFrom,
  defaultAccountId,
  onCreateCategory,
  onCreateVendor,
}: {
  image: string;
  ocr: OcrResult | null;
  suggestion: ReceiptSuggestion;
  error: string | null;
  onRetake: () => void;
  onSave: (values: TransactionFormValues) => Promise<void> | void;
  categories: ReturnType<typeof useStore>["categories"];
  accounts: ReturnType<typeof useStore>["accounts"];
  vendors: ReturnType<typeof useStore>["vendors"];
  /** Gli elenchi fra cui è stato cercato il suggerimento, quando non sono i
   *  miei (scontrino per il conto di un altro membro). */
  suggestedFrom?: {
    categories: ReturnType<typeof useStore>["categories"];
    vendors: ReturnType<typeof useStore>["vendors"];
  };
  defaultAccountId: string;
  onCreateCategory: React.ComponentProps<
    typeof TransactionForm
  >["onCreateCategory"];
  onCreateVendor: React.ComponentProps<typeof TransactionForm>["onCreateVendor"];
}) {
  const t = useT();
  // Se il fornitore non è stato riconosciuto resta il default "Sconosciuto"
  // dell'utente corrente (multi-tenant: ognuno ha il suo) e l'utente può
  // cliccare "+" per creare il fornitore col nome estratto dall'OCR.
  const pickFrom = suggestedFrom ?? { categories, vendors };
  const systemVendorId = React.useMemo(
    () => getSystemVendorId(pickFrom.vendors),
    [pickFrom.vendors]
  );
  const ocrVendorId = suggestion.vendorId ?? systemVendorId;
  const suggestedCategory =
    pickFrom.categories.find((c) => c.id === suggestion.categoryId) ?? null;
  const suggestedAccount =
    accounts.find((a) => a.id === suggestion.accountId) ?? null;

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardContent className="relative p-3 md:p-4">
          <CancelScan onClick={onRetake} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt="Scontrino"
            className="w-full rounded-xl border border-border/60 bg-black/5 object-contain max-h-[60vh]"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="primary">OCR</Badge>
            {ocr ? (
              <Badge
                variant="outline"
                title={t("scan.engineTitle")}
                className="text-[10px]"
              >
                {ocr.engine === "vision"
                  ? t("scan.engineVision")
                  : t("scan.engineTesseract")}
              </Badge>
            ) : null}
            {suggestion.ai ? (
              <Badge variant="outline" title={t("scan.aiBadgeTitle")}>
                Apple Intelligence
              </Badge>
            ) : null}
            {suggestion.source === "memory" ? (
              <Badge
                variant="income"
                title={t("scan.learnedTitle")}
                className="gap-1"
              >
                <BrainCircuit className="h-3 w-3" />
                {t("scan.learned")}
              </Badge>
            ) : null}
            {suggestion.kind ? (
              <Badge variant="primary" title={t("scan.kindTitle")}>
                {t(`scan.kind.${suggestion.kind}`)}
              </Badge>
            ) : null}
            {ocr?.amount ? (
              <Badge variant="income">
                {t("scan.totalBadge", { x: formatMoney(ocr.amount) })}
              </Badge>
            ) : (
              <Badge variant="warn">{t("scan.amountNotFound")}</Badge>
            )}
            {ocr?.date ? (
              <Badge variant="outline">
                {t("scan.dateBadge", { x: ocr.date })}
              </Badge>
            ) : (
              <Badge variant="warn">{t("scan.dateNotFound")}</Badge>
            )}
            {suggestion.vendorName ? (
              <Badge
                variant={
                  ocrVendorId === systemVendorId ? "warn" : "outline"
                }
                className="max-w-[220px] truncate"
                title={
                  ocrVendorId === systemVendorId
                    ? t("scan.vendorUnrecognized")
                    : t("scan.vendorRecognized")
                }
              >
                {suggestion.vendorName}
                {ocrVendorId === systemVendorId ? t("scan.toCreate") : ""}
              </Badge>
            ) : null}
            {suggestedCategory ? (
              <Badge
                variant="outline"
                className="max-w-[220px] truncate"
                title={t("scan.categorySuggestedTitle")}
              >
                {suggestedCategory.name}
              </Badge>
            ) : null}
            {suggestedAccount ? (
              <Badge
                variant="outline"
                className="max-w-[220px] truncate"
                title={t("scan.accountSuggestedTitle")}
              >
                {t("scan.accountBadge", { x: suggestedAccount.name })}
              </Badge>
            ) : null}
          </div>
          <div className="mt-3">
            <Button variant="outline" size="sm" onClick={onRetake}>
              <RotateCcw className="h-4 w-4" />
              {t("scan.retake")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardContent className="p-4 md:p-6">
          {error ? (
            <div className="mb-4 flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2 text-xs text-foreground/80">
              <AlertCircle className="h-4 w-4 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : null}
          <TransactionForm
            initial={{
              kind: "expense",
              amount: ocr?.amount ?? 0,
              // Data VUOTA se non è stata letta dallo scontrino: mettere quella
              // di oggi sembrava un dato riconosciuto e finiva salvata sbagliata
              // senza che nessuno se ne accorgesse. Meglio un campo da riempire
              // (il salvataggio resta bloccato finché non lo è).
              date: ocr?.date ?? "",
              vendorId: ocrVendorId,
              vendor: suggestion.vendorName ?? ocr?.vendor ?? "",
              notes: "",
              categoryId: suggestion.categoryId ?? null,
              checked: false,
            }}
            categories={categories}
            accounts={accounts}
            vendors={vendors}
            defaultAccountId={defaultAccountId}
            onSubmit={onSave}
            onCreateCategory={onCreateCategory}
            onCreateVendor={onCreateVendor}
            submitLabel={t("scan.saveTransaction")}
          />
        </CardContent>
      </Card>
    </div>
  );
}

