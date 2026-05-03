"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Image as ImageIcon,
  RotateCcw,
  CheckCircle2,
  Loader2,
  ScanLine,
  AlertCircle,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { useStore } from "@/lib/store";
import { useAccount } from "@/lib/account-context";
import { useToast } from "@/components/ui/toaster";
import { runOcr, type OcrResult } from "@/lib/ocr";
import { cn, formatMoney } from "@/lib/utils";
import { applySchemaFix, isSchemaMissingError } from "@/lib/schema-fix";
import { getSystemVendorId } from "@/lib/seed";

type Stage = "capture" | "preview" | "form" | "saved";

export default function ScanPage() {
  const router = useRouter();
  const store = useStore();
  const { selectedAccountId, accounts } = useAccount();
  const toast = useToast();

  const [stage, setStage] = React.useState<Stage>("capture");
  const [imageData, setImageData] = React.useState<string | null>(null);
  const [ocr, setOcr] = React.useState<OcrResult | null>(null);
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const cameraInputRef = React.useRef<HTMLInputElement>(null);
  const galleryInputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setImageData(reader.result as string);
      setStage("preview");
    };
    reader.onerror = () =>
      setError("Impossibile leggere l'immagine. Riprova con un'altra foto.");
    reader.readAsDataURL(file);
  };

  const onConfirm = async () => {
    if (!imageData) return;
    setRunning(true);
    setError(null);
    try {
      const result = await runOcr(imageData);
      setOcr(result);
      setStage("form");
    } catch (e: any) {
      console.error(e);
      setError(
        "Riconoscimento OCR non riuscito. Puoi comunque inserire i dati manualmente."
      );
      setOcr({ rawText: "", amount: null, date: null, vendor: null });
      setStage("form");
    } finally {
      setRunning(false);
    }
  };

  const onRetake = () => {
    setImageData(null);
    setOcr(null);
    setStage("capture");
  };

  const onSave = async (values: any) => {
    try {
      // values contiene già accountId (dal form). Aggiungiamo solo l'immagine.
      await store.addTransaction({
        ...values,
        receiptImage: imageData ?? null,
      });
      toast.success("Movimento salvato");
      setStage("saved");
    } catch (e) {
      toast.error("Salvataggio non riuscito", String(e));
    }
  };

  return (
    <div>
      <PageHeader
        title="Scansiona scontrino"
        description="Cattura uno scontrino con la fotocamera, controlla l'anteprima e conferma. I campi del movimento si pre-compileranno in automatico."
      />

      {stage === "capture" ? (
        <CaptureStage
          onCameraClick={() => cameraInputRef.current?.click()}
          onGalleryClick={() => galleryInputRef.current?.click()}
        />
      ) : null}

      {stage === "preview" && imageData ? (
        <PreviewStage
          image={imageData}
          running={running}
          error={error}
          onRetake={onRetake}
          onConfirm={onConfirm}
        />
      ) : null}

      {stage === "form" && imageData ? (
        <FormStage
          image={imageData}
          ocr={ocr}
          error={error}
          onRetake={onRetake}
          onSave={onSave}
          categories={store.categories}
          accounts={accounts}
          vendors={store.vendors}
          defaultAccountId={
            selectedAccountId ?? accounts[0]?.id ?? store.defaultAccountId()
          }
          onCreateCategory={async (input) => {
            try {
              const created = await store.addCategory(input);
              toast.success(
                "Categoria creata",
                `"${created.name}" aggiunta e selezionata.`
              );
              return created;
            } catch (err) {
              console.error("Creazione categoria fallita:", err);
              const msg = (err as Error)?.message ?? String(err);
              if (isSchemaMissingError(err)) {
                toast.error(
                  "Schema Supabase da aggiornare",
                  "Copio lo SQL fix e apro la SQL Editor: tu fai Cmd+V → Run.",
                  {
                    label: "Copia SQL e apri Supabase",
                    onClick: async () => {
                      const { copied } = await applySchemaFix();
                      toast.info(
                        copied
                          ? "SQL copiato negli appunti"
                          : "SQL Editor aperta",
                        copied
                          ? "Sulla tab di Supabase: Cmd+V e Run."
                          : "Copia manualmente lo SQL se serve."
                      );
                    },
                  }
                );
              } else {
                toast.error("Creazione categoria fallita", msg);
              }
              throw err;
            }
          }}
          onCreateVendor={async (input) => {
            try {
              const created = await store.addVendor(input);
              toast.success(
                "Fornitore creato",
                `"${created.name}" aggiunto e selezionato.`
              );
              return created;
            } catch (err) {
              console.error("Creazione fornitore fallita:", err);
              const msg = (err as Error)?.message ?? String(err);
              if (isSchemaMissingError(err)) {
                toast.error(
                  "Schema Supabase da aggiornare",
                  "Manca la tabella vendors. Copio lo SQL e apro la SQL Editor.",
                  {
                    label: "Copia SQL e apri Supabase",
                    onClick: async () => {
                      const { copied } = await applySchemaFix();
                      toast.info(
                        copied
                          ? "SQL copiato negli appunti"
                          : "SQL Editor aperta",
                        copied
                          ? "Sulla tab di Supabase: Cmd+V e Run."
                          : "Copia manualmente lo SQL se serve."
                      );
                    },
                  }
                );
              } else {
                toast.error("Creazione fornitore fallita", msg);
              }
              throw err;
            }
          }}
        />
      ) : null}

      {stage === "saved" ? (
        <SavedStage
          onAnother={() => {
            setImageData(null);
            setOcr(null);
            setError(null);
            setStage("capture");
          }}
          onGoTransactions={() => router.push("/transactions")}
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
    </div>
  );
}

function CaptureStage({
  onCameraClick,
  onGalleryClick,
}: {
  onCameraClick: () => void;
  onGalleryClick: () => void;
}) {
  return (
    <Card>
      <CardContent className="p-6 md:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-accent text-primary shadow-soft">
            <ScanLine className="h-9 w-9" strokeWidth={1.75} />
          </div>
          <h2 className="mt-5 text-xl font-semibold">
            Pronto a catturare uno scontrino
          </h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Usa la fotocamera del telefono oppure carica un&apos;immagine dalla
            galleria. Riconosceremo importo, data e fornitore in pochi secondi.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-2">
            <Button size="xl" onClick={onCameraClick} className="min-w-[180px]">
              <Camera className="h-5 w-5" />
              Apri fotocamera
            </Button>
            <Button
              size="xl"
              variant="outline"
              onClick={onGalleryClick}
              className="min-w-[180px]"
            >
              <ImageIcon className="h-5 w-5" />
              Da galleria
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            L&apos;elaborazione avviene direttamente sul tuo dispositivo.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PreviewStage({
  image,
  running,
  error,
  onRetake,
  onConfirm,
}: {
  image: string;
  running: boolean;
  error: string | null;
  onRetake: () => void;
  onConfirm: () => void;
}) {
  return (
    <Card>
      <CardContent className="p-3 md:p-4">
        <div className="relative mx-auto max-w-2xl overflow-hidden rounded-2xl bg-foreground/5 border border-border/60">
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
                  <p className="text-sm font-semibold">Riconoscimento in corso</p>
                  <p className="text-xs text-muted-foreground">
                    Stiamo leggendo il tuo scontrino...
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
          <Button variant="outline" onClick={onRetake} disabled={running}>
            <RotateCcw className="h-4 w-4" />
            Scarta e rifai
          </Button>
          <Button onClick={onConfirm} disabled={running} size="lg">
            <CheckCircle2 className="h-4 w-4" />
            Conferma e leggi
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function FormStage({
  image,
  ocr,
  error,
  onRetake,
  onSave,
  categories,
  accounts,
  vendors,
  defaultAccountId,
  onCreateCategory,
  onCreateVendor,
}: {
  image: string;
  ocr: OcrResult | null;
  error: string | null;
  onRetake: () => void;
  onSave: (values: any) => Promise<void> | void;
  categories: ReturnType<typeof useStore>["categories"];
  accounts: ReturnType<typeof useStore>["accounts"];
  vendors: ReturnType<typeof useStore>["vendors"];
  defaultAccountId: string;
  onCreateCategory: React.ComponentProps<
    typeof TransactionForm
  >["onCreateCategory"];
  onCreateVendor: React.ComponentProps<typeof TransactionForm>["onCreateVendor"];
}) {
  // Match dell'OCR vendor (stringa) con un Vendor esistente (case-insensitive).
  // Se non trovato, lasciamo il default "Sconosciuto" dell'utente corrente
  // (multi-tenant: ogni utente ha il suo) e l'utente può cliccare "+" per
  // crearne uno nuovo con il nome dell'OCR (lo passiamo nel placeholder).
  const systemVendorId = React.useMemo(
    () => getSystemVendorId(vendors),
    [vendors]
  );
  const ocrVendorId = React.useMemo(() => {
    if (!ocr?.vendor) return systemVendorId;
    const key = ocr.vendor.toLowerCase().trim();
    const found = vendors.find(
      (v) => v.name.toLowerCase().trim() === key
    );
    return found?.id ?? systemVendorId;
  }, [ocr?.vendor, vendors, systemVendorId]);

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardContent className="p-3 md:p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt="Scontrino"
            className="w-full rounded-xl border border-border/60 bg-black/5 object-contain max-h-[60vh]"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="primary">OCR</Badge>
            {ocr?.amount ? (
              <Badge variant="income">Totale {formatMoney(ocr.amount)}</Badge>
            ) : (
              <Badge variant="warn">Importo non rilevato</Badge>
            )}
            {ocr?.date ? <Badge variant="outline">Data {ocr.date}</Badge> : null}
            {ocr?.vendor ? (
              <Badge
                variant={
                  ocrVendorId === systemVendorId ? "warn" : "outline"
                }
                className="max-w-[220px] truncate"
                title={
                  ocrVendorId === systemVendorId
                    ? "Fornitore OCR non riconosciuto: clicca + nel form per crearlo"
                    : "Fornitore riconosciuto"
                }
              >
                {ocr.vendor}
                {ocrVendorId === systemVendorId ? " · da creare" : ""}
              </Badge>
            ) : null}
          </div>
          <div className="mt-3">
            <Button variant="outline" size="sm" onClick={onRetake}>
              <RotateCcw className="h-4 w-4" />
              Scatta di nuovo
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
              date: ocr?.date ?? new Date().toISOString().slice(0, 10),
              vendorId: ocrVendorId,
              vendor: ocr?.vendor ?? "",
              notes: "",
              categoryId: null,
              checked: false,
            }}
            categories={categories}
            accounts={accounts}
            vendors={vendors}
            defaultAccountId={defaultAccountId}
            onSubmit={onSave}
            onCreateCategory={onCreateCategory}
            onCreateVendor={onCreateVendor}
            submitLabel="Salva movimento"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function SavedStage({
  onAnother,
  onGoTransactions,
}: {
  onAnother: () => void;
  onGoTransactions: () => void;
}) {
  return (
    <Card>
      <CardContent className="p-8 md:p-12 flex flex-col items-center text-center">
        <div
          className={cn(
            "flex h-16 w-16 items-center justify-center rounded-full bg-income-soft text-income-foreground shadow-soft",
            "animate-fade-in"
          )}
        >
          <CheckCircle2 className="h-8 w-8" strokeWidth={2} />
        </div>
        <h2 className="mt-5 text-xl font-semibold">Salvato!</h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Il movimento è stato aggiunto al registro. Vuoi scansionare un altro
          scontrino o andare ai movimenti?
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-2">
          <Button size="lg" onClick={onAnother}>
            <ScanLine className="h-4 w-4" />
            Nuova scansione
          </Button>
          <Button size="lg" variant="outline" onClick={onGoTransactions}>
            Vai ai movimenti
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
