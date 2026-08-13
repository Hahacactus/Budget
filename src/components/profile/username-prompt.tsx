"use client";

// =============================================================================
// username-prompt.tsx — «come vuoi farti chiamare?», al momento giusto.
// =============================================================================
// Compare una volta sola, subito dopo essere entrati (o aver creato) un gruppo
// condiviso. È l'unico istante in cui la domanda ha un senso evidente: da lì in
// poi qualcuno ti vedrà nell'app, e senza un nome ti vedrà per email.
//
// ⚠️ «Non ora» è una via d'uscita vera, non una cortesia: il nome resta
// facoltativo e chi lo salta continua a mostrare l'email, che è com'è oggi per
// tutti. Non si insiste e non si richiede a ogni apertura — chi vuole, lo
// trova in Impostazioni → Profilo.

import * as React from "react";
import { Loader2, UserRound } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveUsername } from "@/lib/profile/store";
import { USERNAME_MAX, validateUsername } from "@/lib/profile/username";
import { useT } from "@/lib/i18n/locale-context";

export function UsernamePrompt({
  open,
  onClose,
}: {
  open: boolean;
  onClose: (salvato: boolean) => void;
}) {
  const t = useT();
  const [nome, setNome] = React.useState("");
  const [salvando, setSalvando] = React.useState(false);
  const [errore, setErrore] = React.useState<string | null>(null);

  const salva = async () => {
    setSalvando(true);
    setErrore(null);
    try {
      const esito = await saveUsername(nome);
      if (esito.ok) onClose(true);
      else setErrore(t(`profile.err.${esito.problem}`));
    } finally {
      setSalvando(false);
    }
  };

  const check = nome.trim() ? validateUsername(nome) : null;
  const puoSalvare = !!check?.ok && !salvando;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose(false)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserRound className="h-5 w-5" /> {t("profile.askTitle")}
          </DialogTitle>
          <DialogDescription>{t("profile.askBody")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Input
            value={nome}
            onChange={(e) => {
              setNome(e.target.value);
              setErrore(null);
            }}
            placeholder={t("profile.namePlaceholder")}
            maxLength={USERNAME_MAX}
            autoComplete="nickname"
            // ⚠️ Su telefono l'autofocus apre la tastiera e spinge su il
            // dialog: si lascia toccare il campo.
            onKeyDown={(e) => {
              if (e.key === "Enter" && puoSalvare) void salva();
            }}
          />
          {errore ? <p className="text-xs text-expense">{errore}</p> : null}
        </div>
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => onClose(false)} disabled={salvando}>
            {t("profile.askSkip")}
          </Button>
          <Button onClick={salva} disabled={!puoSalvare}>
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t("profile.askSave")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
