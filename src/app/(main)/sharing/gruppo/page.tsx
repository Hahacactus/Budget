"use client";

// =============================================================================
// /sharing/gruppo — la scheda di UN gruppo.
// =============================================================================
// L'elenco sta su `/sharing`, il dettaglio qui: stesso schema delle nuove
// Impostazioni, e per la stessa ragione — con più gruppi una pagina sola
// diventava un rotolo, e il tasto Indietro (o lo scorrimento dal bordo) deve
// riportare all'elenco invece che fuori dalla Condivisione.
//
// ⚠️ **Nessun id nell'indirizzo, di proposito.** La scheda è sempre quella del
// gruppo ATTIVO, e l'elenco lo rende attivo prima di portare qui. Due ragioni:
// `build:native` è un export statico e una rotta dinamica pretenderebbe
// `generateStaticParams`, che non può conoscere gli id dei gruppi; e soprattutto
// così «quale gruppo sto guardando» e «quale gruppo è attivo» sono LA STESSA
// COSA — se divergessero, si finirebbe a modificare le condivisioni di un
// gruppo mentre il selettore in alto ne mostra un altro.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flag,
  Link as LinkIcon,
  Loader2,
  LogOut,
  RefreshCw,
  UserMinus,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toaster";
import { useT, useLocale } from "@/lib/i18n/locale-context";
import { Avatar } from "@/components/profile/avatar";
import {
  leaveGroup,
  removeMember,
  regenerateInvite,
  reportContent,
} from "@/lib/groups/client";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useGroupPhotos } from "@/lib/groups/use-group-photos";
import { useStore } from "@/lib/store";
import { ShareConfig } from "@/components/sharing/share-config";
import { GroupIdentity } from "@/components/sharing/group-identity";
import { listMyAccountShares } from "@/lib/groups/shares";
import { codeForGroupError, groupErrorKey } from "@/lib/groups/group-errors";
import { askConfirm } from "@/components/ui/confirm";

export default function GroupDetailPage() {
  const t = useT();
  const { locale } = useLocale();
  const toast = useToast();
  const store = useStore();
  const router = useRouter();
  const { group, members, myUid, loadingGroups, refreshMembership } =
    useSharedScope();
  const [busy, setBusy] = React.useState(false);
  // La foto del gruppo in chiaro, per allegarla a una segnalazione.
  const fotoGruppo = useGroupPhotos(
    group ? [{ id: group.id, photo: group.photo }] : []
  ).get(group?.id ?? "") ?? null;
  const [mieCondivisioni, setMieCondivisioni] = React.useState<number | null>(
    null
  );

  React.useEffect(() => {
    if (!group?.id) return;
    let vivo = true;
    void listMyAccountShares(group.id)
      .then((s) => vivo && setMieCondivisioni(s.length))
      .catch(() => vivo && setMieCondivisioni(null));
    return () => {
      vivo = false;
    };
  }, [group?.id]);

  const mostraErrore = React.useCallback(
    (e: unknown) => {
      const offline =
        typeof navigator !== "undefined" && navigator.onLine === false;
      const code = codeForGroupError(e, offline);
      toast.error(t(groupErrorKey(code)), t(`${groupErrorKey(code)}Hint`));
    },
    [toast, t]
  );

  const run = async (fn: () => Promise<unknown>, okMsg?: string) => {
    setBusy(true);
    try {
      await fn();
      if (okMsg) toast.success(okMsg);
      await refreshMembership();
    } catch (e) {
      mostraErrore(e);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(msg);
    } catch {
      toast.info(text);
    }
  };

  // Chi arriva qui senza un gruppo attivo (link diretto, uscita appena fatta)
  // torna all'elenco invece di guardare una pagina vuota.
  React.useEffect(() => {
    if (!loadingGroups && !group) router.replace("/sharing");
  }, [loadingGroups, group, router]);

  if (loadingGroups || !group) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isOwner = myUid === group.created_by;
  // Rigenerare il codice lo può solo chi ha creato il gruppo (lo impone anche
  // `fv_regenerate_invite`): agli altri si dice a chi chiederlo.
  const creatore = members.find((m) => m.user_id === group.created_by);
  const nomeCreatore = creatore?.username ?? creatore?.email ?? null;
  const inviteLink = `${window.location.origin}/sharing?join=${group.invite_code}`;
  const scaduto =
    !!group.invite_expires_at &&
    new Date(group.invite_expires_at).getTime() <= Date.now();

  const handleLeave = async () => {
    if (!await askConfirm(t("sharing.confirmLeave"), t("sharing.leave"))) return;
    void run(async () => {
      await leaveGroup(group.id);
      // Uscito: qui non c'è più niente da mostrare.
      router.replace("/sharing");
    }, t("sharing.left"));
  };

  // Segnalazione (App Store 1.2): nome utente e foto di un membro, oppure
  // nome e foto del gruppo (`null`), che può cambiare qualunque membro. La
  // foto va con la segnalazione: cifrata, il Titolare non la vedrebbe.
  const handleReport = async (
    userId: string | null,
    photo: string | null,
    name?: string
  ) => {
    const msg =
      userId === null
        ? t("sharing.confirmReportGroup")
        : t("sharing.confirmReportMember", { name: name ?? "" });
    if (!(await askConfirm(msg, t("sharing.reportConfirm")))) return;
    setBusy(true);
    try {
      await reportContent(group.id, userId, photo);
      toast.success(t("sharing.reported"));
    } catch (e) {
      mostraErrore(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Link
        href="/sharing"
        className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        {t("sharing.title")}
      </Link>
      <PageHeader title={group.name} />

      <div className="space-y-4">
        <GroupIdentity
          groupId={group.id}
          name={group.name}
          photoEnc={group.photo}
          isOwner={isOwner}
          onChanged={() => void refreshMembership()}
        />

        <Card>
          <CardContent className="p-5 md:p-6">
            {/* 🔴 Entrando in un gruppo NON si condivide niente — lo schema lo
                impone (`fv_account_shared` pretende una riga in
                `group_shares`). Il difetto segnalato il 13 agosto era che
                nessuno lo DICEVA: si entrava senza sapere cosa vedessero gli
                altri, e nel dubbio si presume il peggio. Sparisce da solo
                appena si condivide il primo conto. */}
            {mieCondivisioni === 0 ? (
              <p className="flex items-start gap-2 rounded-xl border border-primary/20 bg-accent px-3 py-2.5 text-sm text-accent-foreground">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
                {t("sharing.nothingShared")}
              </p>
            ) : null}

            <p className="mt-3 flex items-start gap-2 rounded-xl bg-secondary/40 px-3 py-2.5 text-sm text-muted-foreground">
              <Eye className="mt-0.5 h-4 w-4 shrink-0" />
              {t("sharing.whereToLook")}
            </p>

            {/* Codice invito */}
            <div className="mt-4 rounded-xl bg-muted/40 p-3">
              <Label className="text-xs">{t("sharing.inviteCode")}</Label>
              <div className="mt-1 flex items-center gap-2">
                <code className="flex-1 truncate rounded-md bg-background px-2 py-1.5 font-mono text-sm">
                  {group.invite_code}
                </code>
                <Button
                  size="icon"
                  variant="outline"
                  title={t("sharing.copyCode")}
                  onClick={() => copy(group.invite_code, t("sharing.codeCopied"))}
                >
                  <Copy className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  title={t("sharing.copyLink")}
                  onClick={() => copy(inviteLink, t("sharing.linkCopied"))}
                >
                  <LinkIcon className="h-4 w-4" />
                </Button>
                {isOwner && !scaduto ? (
                  <Button
                    size="icon"
                    variant="outline"
                    title={t("sharing.regenerate")}
                    onClick={() =>
                      run(
                        () => regenerateInvite(group.id),
                        t("sharing.codeRegenerated")
                      )
                    }
                    disabled={busy}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {isOwner ? t("sharing.inviteHint") : t("sharing.inviteHintMember")}
              </p>
              {/* La scadenza va DETTA, sennò il codice sembra eterno e chi lo
                  manda non sa che dopo una settimana l'altro trova «codice
                  scaduto» senza capire perché. */}
              {group.invite_expires_at ? (
                <p
                  className={`mt-1 text-xs ${
                    scaduto ? "font-medium text-expense" : "text-muted-foreground"
                  }`}
                >
                  {scaduto
                    ? isOwner
                      ? t("sharing.inviteExpired")
                      : nomeCreatore
                        ? t("sharing.inviteExpiredAsk", { name: nomeCreatore })
                        : t("sharing.inviteExpiredAskOwner")
                    : t("sharing.inviteExpires", {
                        date: new Date(
                          group.invite_expires_at
                        ).toLocaleDateString(locale, {
                          day: "numeric",
                          month: "long",
                        }),
                      })}
                </p>
              ) : null}
              {/* Scaduto: un bottone con la scritta, non l'icona ↻ da sola —
                  fra «copia codice» e «copia link» non la trovava nessuno. */}
              {scaduto && isOwner ? (
                <Button
                  size="sm"
                  className="mt-3"
                  onClick={() =>
                    run(
                      () => regenerateInvite(group.id),
                      t("sharing.codeRegenerated")
                    )
                  }
                  disabled={busy}
                >
                  <RefreshCw className="h-4 w-4" />
                  {t("sharing.regenerate")}
                </Button>
              ) : null}
            </div>

            {/* Membri (aggiornati in tempo reale dal Provider) */}
            <div className="mt-4">
              <Label className="text-xs">{t("sharing.members")}</Label>
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {members.map((m) => (
                  <li
                    key={m.user_id}
                    className="flex items-center gap-2 px-3 py-2.5"
                  >
                    <Avatar
                      photo={m.photo}
                      size={32}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {m.username ?? m.email}
                      {m.user_id === myUid ? ` (${t("sharing.you")})` : ""}
                    </span>
                    {m.role === "owner" ? (
                      <span title={t("sharing.owner")}>
                        <Crown className="h-4 w-4 text-warn" />
                      </span>
                    ) : null}
                    {m.user_id !== myUid ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        title={t("sharing.reportMember")}
                        aria-label={t("sharing.reportMember")}
                        onClick={() =>
                          void handleReport(m.user_id, m.photo ?? null, m.username ?? m.email ?? "")
                        }
                        disabled={busy}
                      >
                        <Flag className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    ) : null}
                    {isOwner && m.user_id !== myUid ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        title={t("sharing.removeMember")}
                        onClick={async () => {
                          if (
                            await askConfirm(
                              t("sharing.confirmRemoveMember", {
                                email: m.username ?? m.email ?? "",
                              }),
                              t("sharing.removeMember")
                            )
                          )
                            run(() => removeMember(group.id, m.user_id));
                        }}
                        disabled={busy}
                      >
                        <UserMinus className="h-4 w-4 text-expense" />
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={handleLeave} disabled={busy}>
                <LogOut className="h-4 w-4" />
                {t("sharing.leave")}
              </Button>
              <Button
                variant="ghost"
                onClick={() => void handleReport(null, fotoGruppo)}
                disabled={busy}
              >
                <Flag className="h-4 w-4" />
                {t("sharing.reportGroup")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <ShareConfig
          groupId={group.id}
          accounts={store.accounts}
          categories={store.categories}
          vendors={store.vendors}
          portfolios={store.portfolios}
        />
      </div>
    </div>
  );
}
