"use client";

// =============================================================================
// join-share-prompt.tsx — «cosa vuoi condividere?», appena entrato nel gruppo.
// =============================================================================
// Entrare in un gruppo NON condivide niente: lo schema lo impedisce (serve una
// riga in `group_shares`, e né `fv_join_group` né `fv_create_group` la
// scrivono). Ma nessuno lo diceva, e nel dubbio si presume il peggio — «sono
// entrato e non mi ha chiesto cosa volevo condividere», riferito il 14 agosto.
//
// Questo è il momento in cui la domanda ha senso: subito, quando si ha in
// mente perché si è entrati. Il banner in cima alla pagina Condivisione resta
// per chi qui risponde «per ora niente».
//
// ⚠️ **Si esce senza condividere niente**, e il bottone per farlo è esplicito
// e alla pari dell'altro: un popup che si può solo attraversare condividendo
// sarebbe un consenso estorto, non una scelta — ed è esattamente il modello
// che la 5.6.3 di Apple chiama manipolativo.
// ⚠️ Nessuna chiave da consegnare qui: la chiave di ogni conto la deposita
// `buildGroupKeyRing` alla prima apertura della vista condivisa. Scrivere la
// riga di condivisione basta.

import * as React from "react";
import { Loader2, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { shareAccount } from "@/lib/groups/shares";
import { codeForGroupError, groupErrorKey } from "@/lib/groups/group-errors";
import type { Account } from "@/lib/types";

type Permission = "view" | "edit";

interface Props {
  open: boolean;
  groupId: string | null;
  groupName: string;
  accounts: Account[];
  /** `condiviso` = almeno un conto è stato condiviso: chi chiama ne approfitta
   *  per ricaricare i conteggi senza rileggere tutto da capo. */
  onClose: (condiviso: boolean) => void;
}

export function JoinSharePrompt({
  open,
  groupId,
  groupName,
  accounts,
  onClose,
}: Props) {
  const t = useT();
  const toast = useToast();
  const [scelti, setScelti] = React.useState<Map<string, Permission>>(new Map());
  const [busy, setBusy] = React.useState(false);

  // Si riparte puliti a ogni apertura: il popup può ricomparire entrando in un
  // altro gruppo, e le spunte del precedente non c'entrano niente.
  React.useEffect(() => {
    if (open) setScelti(new Map());
  }, [open]);

  const spunta = (id: string) =>
    setScelti((prev) => {
      const next = new Map(prev);
      if (next.has(id)) next.delete(id);
      else next.set(id, "view"); // 🔴 Sola lettura di default: il permesso più
      // stretto è quello che si concede per sbaglio senza farsi male.
      return next;
    });

  const cambiaPermesso = (id: string, p: Permission) =>
    setScelti((prev) => new Map(prev).set(id, p));

  const conferma = async () => {
    if (!groupId) return;
    setBusy(true);
    try {
      // In sequenza e non in parallelo: sono al massimo una manciata di righe,
      // e se una fallisce si sa quali sono già passate invece di restare con
      // un `Promise.all` a metà.
      for (const [accountId, permission] of scelti) {
        await shareAccount(groupId, accountId, permission);
      }
      toast.success(
        t("sharing.joinShareDone"),
        t("sharing.joinShareDoneDesc", { n: String(scelti.size) })
      );
      onClose(true);
    } catch (e) {
      toast.error(t(groupErrorKey(codeForGroupError(e))), t("sharing.joinShareRetry"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      // Chiudere da fuori equivale a «per ora niente»: è la risposta più
      // prudente, quindi è giusto che sia anche quella di chi tocca altrove.
      onOpenChange={(o) => {
        if (!o && !busy) onClose(false);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            {t("sharing.joinShareTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("sharing.joinShareDesc", { group: groupName })}
          </DialogDescription>
        </DialogHeader>

        {accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("sharing.noAccounts")}</p>
        ) : (
          <ul className="max-h-[46vh] space-y-2 overflow-y-auto">
            {accounts.map((a) => {
              const permesso = scelti.get(a.id);
              return (
                <li key={a.id} className="rounded-xl border border-border p-3">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <Checkbox
                      checked={!!permesso}
                      onCheckedChange={() => spunta(a.id)}
                    />
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: a.color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {a.name}
                    </span>
                  </label>
                  {/* Il permesso compare solo a conto spuntato: due decisioni
                      su ogni riga, di cui una inutile, sono il modo più veloce
                      di far chiudere il popup senza leggerlo. */}
                  {permesso ? (
                    <div className="mt-2 pl-[30px]">
                      <Select
                        value={permesso}
                        onValueChange={(v) =>
                          v ? cambiaPermesso(a.id, v as Permission) : undefined
                        }
                      >
                        <SelectTrigger className="h-8 w-auto text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="view">{t("sharing.permView")}</SelectItem>
                          <SelectItem value="edit">{t("sharing.permEdit")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        <p className="text-xs text-muted-foreground">{t("sharing.joinShareLater")}</p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={busy} onClick={() => onClose(false)}>
            {t("sharing.joinShareSkip")}
          </Button>
          <Button disabled={busy || scelti.size === 0} onClick={conferma}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t("sharing.joinShareConfirm", { n: String(scelti.size) })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
