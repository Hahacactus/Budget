"use client";

// =============================================================================
// group-identity.tsx — la faccia e il nome del gruppo.
// =============================================================================
// Serve da quando i gruppi possono essere più d'uno: nel selettore il nome da
// solo non basta a riconoscerli al volo, e con quattro gruppi «Casa» e «Casa
// mare» si scambiano di continuo.
//
// ⚠️ **Due permessi diversi, ed è voluto** (deciso il 14 agosto):
//   - il **nome** lo cambia solo chi ha creato il gruppo — è la sua identità, e
//     sta con il codice di invito e l'espulsione dei membri, già suoi;
//   - la **foto** la mette qualunque membro — è decorazione, e pretendere il
//     creatore significa che un gruppo il cui fondatore ha smesso di usare
//     l'app resta senza faccia per sempre.
// Le due regole sono ripetute nel database (`fv_rename_group` /
// `fv_set_group_photo`): qui si nasconde il comando, lì si rifiuta la scrittura.
//
// ⚠️ La foto è cifrata con la **chiave di gruppo**, non con quella personale:
// così la aprono tutti i membri e chi entra domani la vede appena riceve la
// chiave, senza che nessuno debba tornare online a re-incartarla.

import * as React from "react";
import { Camera, Check, Loader2, Pencil, Trash2, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { prepareProfilePhoto } from "@/lib/profile/photo";
import { renameGroup, setGroupPhoto } from "@/lib/groups/client";
import { encryptGroupPhoto, loadGroupKey } from "@/lib/groups/group-crypto";
import {
  useGroupPhotos,
  setGroupPhotoCache,
} from "@/lib/groups/use-group-photos";
import { codeForGroupError, groupErrorKey } from "@/lib/groups/group-errors";
import { GROUP_NAME_MAX } from "@/lib/groups/group-name";
import { cn } from "@/lib/utils";

export function GroupIdentity({
  groupId,
  name,
  photoEnc,
  isOwner,
  onChanged,
}: {
  groupId: string;
  name: string;
  /** La foto come sta nel database: ancora cifrata. */
  photoEnc: string | null;
  isOwner: boolean;
  onChanged: () => void;
}) {
  const t = useT();
  const toast = useToast();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [inCorso, setInCorso] = React.useState(false);
  const [rinomina, setRinomina] = React.useState(false);
  const [bozzaNome, setBozzaNome] = React.useState(name);
  // 🔴 La chiave del gruppo si puo' NON avere su questo dispositivo: la
  // consegna un altro membro, e chi non l'ha ancora ricevuta non puo' cifrare
  // niente. Prima si scopriva solo toccando il bottone e leggendo un «non e'
  // riuscito» che non spiegava nulla; ora il bottone e' spento e il motivo e'
  // scritto sotto.
  const [chiaveOk, setChiaveOk] = React.useState<boolean | null>(null);
  React.useEffect(() => {
    let vivo = true;
    void loadGroupKey(groupId)
      .then((k) => vivo && setChiaveOk(!!k))
      .catch(() => vivo && setChiaveOk(false));
    return () => {
      vivo = false;
    };
  }, [groupId]);

  const foto = useGroupPhotos([{ id: groupId, photo: photoEnc }]).get(groupId) ?? null;

  const errore = (e: unknown) => {
    const code = codeForGroupError(e);
    toast.error(t(groupErrorKey(code)), t(`${groupErrorKey(code)}Hint`));
  };

  const scegliFoto = async (file: File) => {
    setInCorso(true);
    try {
      // Stesso trattamento delle foto profilo: 256px quadrati, ≤48 KB. Una
      // foto da telefono pesa 3-5 MB, cifrata e in base64 cresce di un terzo,
      // sta in una COLONNA e la rilegge ogni membro a ogni apertura.
      const dataUrl = await prepareProfilePhoto(file);
      if (!dataUrl) {
        toast.error(t("profile.err.image"));
        return;
      }
      const cifrata = await encryptGroupPhoto(groupId, dataUrl);
      await setGroupPhoto(groupId, cifrata);
      // Nella copia condivisa SUBITO: sennò la foto comparirebbe nel selettore
      // e nell'elenco solo al giro di ricarica successivo, che e' esattamente
      // il «dopo un bel po'» segnalato.
      setGroupPhotoCache(groupId, cifrata, dataUrl);
      onChanged();
    } catch (e) {
      errore(e);
    } finally {
      setInCorso(false);
    }
  };

  const togliFoto = async () => {
    setInCorso(true);
    try {
      await setGroupPhoto(groupId, null);
      setGroupPhotoCache(groupId, null, null);
      onChanged();
    } catch (e) {
      errore(e);
    } finally {
      setInCorso(false);
    }
  };

  const salvaNome = async () => {
    const pulito = bozzaNome.trim();
    if (!pulito || pulito === name) {
      setRinomina(false);
      return;
    }
    setInCorso(true);
    try {
      await renameGroup(groupId, pulito);
      setRinomina(false);
      onChanged();
    } catch (e) {
      errore(e);
    } finally {
      setInCorso(false);
    }
  };

  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5 md:p-6">
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={inCorso || chiaveOk === false}
            aria-label={t("sharing.groupPhotoChange")}
            className={cn(
              "flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-border bg-secondary/60",
              "transition-colors hover:bg-secondary"
            )}
          >
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL già in memoria
              <img src={foto} alt="" className="h-full w-full object-cover" />
            ) : (
              <Camera className="h-5 w-5 text-muted-foreground" />
            )}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void scegliFoto(f);
              e.target.value = "";
            }}
          />
        </div>

        <div className="min-w-0 flex-1">
          {rinomina ? (
            <div className="flex items-center gap-1.5">
              <Input
                value={bozzaNome}
                onChange={(e) => setBozzaNome(e.target.value)}
                maxLength={GROUP_NAME_MAX}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") void salvaNome();
                  if (e.key === "Escape") setRinomina(false);
                }}
              />
              <Button size="icon" onClick={() => void salvaNome()} disabled={inCorso}>
                <Check className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => {
                  setBozzaNome(name);
                  setRinomina(false);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <h2 className="min-w-0 flex-1 truncate text-lg font-semibold">
                {name}
              </h2>
              {isOwner ? (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t("sharing.renameGroup")}
                  title={t("sharing.renameGroup")}
                  onClick={() => {
                    setBozzaNome(name);
                    setRinomina(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              ) : null}
            </div>
          )}
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            {inCorso ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
            {chiaveOk === false
              ? t("sharing.err.keypendingHint")
              : t("sharing.groupPhotoHint")}
          </p>
          {foto ? (
            <Button
              size="sm"
              variant="ghost"
              className="mt-1 min-h-7 px-2 text-xs text-muted-foreground"
              onClick={() => void togliFoto()}
              disabled={inCorso}
            >
              <Trash2 className="h-3 w-3" />
              {t("sharing.groupPhotoRemove")}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
