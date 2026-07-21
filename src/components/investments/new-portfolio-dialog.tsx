"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/lib/i18n/locale-context";
import { isCoarsePointer } from "@/lib/utils";
import type { Portfolio } from "@/lib/types";

const PALETTE = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#ef4444",
  "#06b6d4",
  "#84cc16",
  "#f97316",
  "#6366f1",
];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: Portfolio;
  onSave: (values: {
    name: string;
    note?: string;
    color?: string;
  }) => Promise<void>;
}

export function NewPortfolioDialog({
  open,
  onOpenChange,
  initial,
  onSave,
}: Props) {
  const t = useT();
  const [name, setName] = React.useState(initial?.name ?? "");
  const [note, setNote] = React.useState(initial?.note ?? "");
  const [color, setColor] = React.useState<string>(initial?.color ?? PALETTE[0]);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setNote(initial?.note ?? "");
      setColor(initial?.color ?? PALETTE[0]);
    }
  }, [open, initial]);

  const submit = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await onSave({ name: name.trim(), note: note.trim() || undefined, color });
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {initial ? t("investments.rename") : t("investments.newPortfolio")}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("investments.portfolioName")}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus={!isCoarsePointer()}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("investments.portfolioColor")}</Label>
            <div className="flex flex-wrap gap-2">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-8 w-8 rounded-full border-2 transition-all ${
                    color.toLowerCase() === c.toLowerCase()
                      ? "border-foreground scale-110"
                      : "border-transparent hover:scale-105"
                  }`}
                  style={{ background: c }}
                  aria-label={c}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-8 w-8 rounded-full border-2 border-border cursor-pointer overflow-hidden"
                title={t("common.customColor")}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t("investments.portfolioNote")}</Label>
            <Textarea
              value={note ?? ""}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={submit} disabled={!name.trim() || busy}>
              {t("common.save")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
