"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useT } from "@/lib/i18n/locale-context";
import { isAndroid, isIos } from "@/lib/native";
import {
  mlkitChoice,
  setMlkitChoice,
  receiptAiEnabled,
  receiptAiStatus,
  setReceiptAiEnabled,
  type ReceiptAiStatus,
} from "@/lib/ocr/native-ocr";

/**
 * Card Impostazioni di Apple Intelligence sulla scansione. Solo iPhone. Se il
 * telefono non la può usare lo dice, e perché: un interruttore acceso che non
 * fa niente sembrerebbe un difetto dell'app.
 */
export function ReceiptAiSetting() {
  const t = useT();
  const [status, setStatus] = React.useState<ReceiptAiStatus | null>(null);
  const [on, setOn] = React.useState(true);

  React.useEffect(() => {
    if (!isIos()) return;
    setOn(receiptAiEnabled());
    void receiptAiStatus().then(setStatus);
  }, []);

  if (!status) return null;
  const available = status === "available";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("scanAi.title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{t("scanAi.desc")}</p>
        <button
          type="button"
          role="switch"
          aria-checked={available && on}
          disabled={!available}
          onClick={() => {
            setReceiptAiEnabled(!on);
            setOn(!on);
          }}
          className="flex w-full items-start gap-3 rounded-xl border border-border/60 p-3 text-left transition hover:bg-secondary/40 disabled:opacity-60"
        >
          <span
            aria-hidden
            className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${
              available && on ? "border-income bg-income" : "border-muted-foreground/40"
            }`}
          />
          <span className="space-y-0.5">
            <span className="block text-sm font-medium">{t("scanAi.use")}</span>
            <span className="block text-xs text-muted-foreground">
              {t("scanAi.useDesc")}
            </span>
          </span>
        </button>
        {!available ? (
          <p className="text-xs text-muted-foreground">{t(`scanAi.${status}`)}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Card Impostazioni di ML Kit: solo Android. È il consenso chiesto alla
 *  prima scansione, qui si cambia. Mai chiesto = spento. */
export function MlkitSetting() {
  const t = useT();
  const [on, setOn] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    if (isAndroid()) setOn(mlkitChoice() === "yes");
  }, []);

  if (on === null) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("scanMlkit.title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{t("scanMlkit.desc")}</p>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={() => {
            setMlkitChoice(on ? "no" : "yes");
            setOn(!on);
          }}
          className="flex w-full items-start gap-3 rounded-xl border border-border/60 p-3 text-left transition hover:bg-secondary/40"
        >
          <span
            aria-hidden
            className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${
              on ? "border-income bg-income" : "border-muted-foreground/40"
            }`}
          />
          <span className="space-y-0.5">
            <span className="block text-sm font-medium">{t("scanMlkit.use")}</span>
            <span className="block text-xs text-muted-foreground">
              {t("scanMlkit.useDesc")}
            </span>
          </span>
        </button>
      </CardContent>
    </Card>
  );
}

/** La sezione «Scansione scontrini»: ognuna delle due card si mostra solo
 *  sul suo sistema. */
export function ScanSettings() {
  return (
    <div className="space-y-4">
      <ReceiptAiSetting />
      <MlkitSetting />
    </div>
  );
}
