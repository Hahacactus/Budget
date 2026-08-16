"use client";

import * as React from "react";
import { Users, Copy, Link as LinkIcon, RefreshCw, LogOut, UserMinus, Crown, Loader2, Eye, EyeOff } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTip } from "@/components/onboarding/page-tip";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toaster";
import { useT, useLocale } from "@/lib/i18n/locale-context";
import { Avatar } from "@/components/profile/avatar";
import { UsernamePrompt } from "@/components/profile/username-prompt";
import { loadMyProfile, depositPhotoInGroups } from "@/lib/profile/store";
import {
  createGroup,
  joinGroup,
  listMyGroups,
  leaveGroup,
  removeMember,
  regenerateInvite,
} from "@/lib/groups/client";
import { useSharedScope } from "@/lib/groups/scope-context";
import { useStore } from "@/lib/store";
import { ShareConfig } from "@/components/sharing/share-config";
import { JoinSharePrompt } from "@/components/sharing/join-share-prompt";
import { listMyAccountShares } from "@/lib/groups/shares";
import { codeForGroupError, groupErrorKey } from "@/lib/groups/group-errors";

// =============================================================================
// CONDIVISIONE — solo GESTIONE: collegare gli account (invito/membri) e
// scegliere cosa condividere. I DATI condivisi si guardano nelle pagine
// normali (Dashboard/Movimenti/Report/Investimenti) con il selettore
// [I miei | <nome> | Insieme]. Gruppo e membri arrivano dal Provider di scope
// (Realtime: chi si collega compare senza riaprire l'app).
// =============================================================================

export default function SharingPage() {
  const t = useT();
  const { locale } = useLocale();
  const toast = useToast();
  const store = useStore();
  const { group, members, myUid, loadingGroups, refreshMembership, setActiveGroup } =
    useSharedScope();
  const [createName, setCreateName] = React.useState("");
  const [joinCode, setJoinCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [chiediNome, setChiediNome] = React.useState(false);
  const [chiediCosaCondividere, setChiediCosaCondividere] = React.useState(false);
  // Quante mie condivisioni esistono in questo gruppo. `null` = non ancora
  // saputo (non si mostra niente: un avviso che lampeggia mentre si carica
  // è peggio di nessun avviso).
  const [mieCondivisioni, setMieCondivisioni] = React.useState<number | null>(null);

  // L'id del gruppo attivo leggibile dentro `dopoIngresso` senza entrare fra le
  // sue dipendenze: quella funzione gira subito dopo `setActiveGroup`, quando
  // il render con il valore nuovo non è ancora avvenuto.
  const attivoRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    attivoRef.current = group?.id ?? null;
  }, [group?.id]);

  const contaCondivisioni = React.useCallback(async (gid: string) => {
    try {
      setMieCondivisioni((await listMyAccountShares(gid)).length);
    } catch {
      setMieCondivisioni(null);
    }
  }, []);

  React.useEffect(() => {
    if (group?.id) void contaCondivisioni(group.id);
  }, [group?.id, contaCondivisioni]);

  /** Dopo essere entrati in un gruppo: si deposita la propria foto per quel
   *  gruppo (best effort — la copia personale esiste apposta per poterlo fare
   *  in qualunque momento) e, se non c'e' ancora un nome utente, lo si chiede
   *  UNA volta. Chi lo salta continua a mostrare l'email, come oggi. */
  const dopoIngresso = React.useCallback(async () => {
    try {
      const p = await loadMyProfile();
      if (p?.photo) await depositPhotoInGroups(p.photo);
      if (!p?.username) setChiediNome(true);
      // ⚠️ L'ATTIVO, non `gs[0]`: con piu' gruppi il primo della lista non e'
      // quello in cui si e' appena entrati, ed e' di quello che si contano le
      // condivisioni per decidere se mostrare l'avviso «non stai condividendo».
      const gs = await listMyGroups();
      const attivo = gs.find((g) => g.id === attivoRef.current) ?? gs[0];
      if (attivo) await contaCondivisioni(attivo.id);
    } catch {
      /* niente profilo, niente domanda: non e' un errore da mostrare */
    }
  }, [contaCondivisioni]);

  const isOwner = !!group && myUid === group.created_by;

  React.useEffect(() => {
    const j = new URLSearchParams(window.location.search).get("join");
    if (j) setJoinCode(j);
  }, []);

  /** L'errore, detto come sta.
   *
   *  ⚠️ I gruppi sono l'UNICA parte dell'app che non funziona offline — non
   *  entrano nel sync — quindi qui il messaggio grezzo del WebView («Load
   *  failed») affiora più che altrove. `codeForGroupError` lo traduce, e
   *  `navigator.onLine` entra solo come ultima ipotesi (nel WKWebView non è
   *  affidabile, quindi non può decidere da solo). */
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

  const handleCreate = () =>
    run(async () => {
      const nuovo = await createGroup(createName.trim());
      setCreateName("");
      // Diventa subito l'attivo: e' quello a cui l'utente sta pensando, ed e'
      // di lui che parla il popup «cosa condividi» un istante dopo.
      setActiveGroup(nuovo.id);
      await dopoIngresso();
      setChiediCosaCondividere(true);
    }, t("sharing.created"));

  const handleJoin = async () => {
    setBusy(true);
    try {
      const entrato = await joinGroup(joinCode.trim());
      setJoinCode("");
      toast.success(t("sharing.joined"));
      setActiveGroup(entrato.id);
      await refreshMembership();
      await dopoIngresso();
      // 🔴 La domanda va fatta ADESSO, non lasciata a un banner che si può non
      // leggere: è l'unico istante in cui si ha in mente perché si è entrati.
      setChiediCosaCondividere(true);
    } catch (e) {
      // Prima era un `catch` muto che diceva sempre «codice non valido»: un
      // codice scaduto, un'assenza di rete e un errore del server davano la
      // stessa frase, e due su tre mandavano a ricontrollare la digitazione.
      mostraErrore(e);
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = () => {
    if (!group) return;
    if (!window.confirm(t("sharing.confirmLeave"))) return;
    void run(() => leaveGroup(group.id), t("sharing.left"));
  };

  const copy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(msg);
    } catch {
      toast.info(text);
    }
  };
  const inviteLink = group
    ? `${window.location.origin}/sharing?join=${group.invite_code}`
    : "";
  const scaduto =
    !!group?.invite_expires_at &&
    new Date(group.invite_expires_at).getTime() <= Date.now();

  return (
    <div>
      <PageHeader title={t("sharing.title")} description={t("sharing.description")} />
      <PageTip pageKey="sharing" titleKey="onboarding.tip.sharing.title" bodyKey="onboarding.tip.sharing.body" />

      <UsernamePrompt
        open={chiediNome}
        onClose={(salvato) => {
          setChiediNome(false);
          if (salvato) void refreshMembership();
        }}
      />

      {/* ⚠️ Dopo il nome, non insieme: due finestre sovrapposte al primo
          ingresso si chiudono entrambe senza leggerle. */}
      <JoinSharePrompt
        open={chiediCosaCondividere && !chiediNome}
        groupId={group?.id ?? null}
        groupName={group?.name ?? ""}
        accounts={store.accounts}
        onClose={(condiviso) => {
          setChiediCosaCondividere(false);
          if (condiviso && group?.id) void contaCondivisioni(group.id);
        }}
      />

      {loadingGroups ? (
        <Card>
          <CardContent className="p-8 flex items-center justify-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* ⚠️ Il gruppo ATTIVO. Prima questo ramo era in alternativa a
              «crea/unisciti», e appena si era in un gruppo il modulo per
              entrare in un altro spariva: un secondo gruppo non si poteva
              proprio creare. Ora convivono — la scheda sopra, i due moduli in
              fondo alla pagina. */}
          {group ? (
          <>
          <Card>
            <CardContent className="p-5 md:p-6">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">{group.name}</h2>
              </div>

              {/* 🔴 Entrando in un gruppo NON si condivide niente — lo schema lo
                  impone (`fv_account_shared` pretende una riga in
                  `group_shares`). Il difetto segnalato il 13 agosto era che
                  nessuno lo DICEVA: dal di fuori si entrava in un gruppo senza
                  sapere cosa stessero vedendo gli altri, e nel dubbio si
                  presume il peggio. Questo avviso resta finché non si è scelto
                  qualcosa, e sparisce da solo appena si condivide il primo
                  conto. */}
              {mieCondivisioni === 0 ? (
                <p className="mt-3 flex items-start gap-2 rounded-xl border border-primary/20 bg-accent px-3 py-2.5 text-sm text-accent-foreground">
                  <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
                  {t("sharing.nothingShared")}
                </p>
              ) : null}

              {/* Dove si vedono i dati: nelle pagine, col selettore persona. */}
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-secondary/40 px-3 py-2.5 text-sm text-muted-foreground">
                <Eye className="mt-0.5 h-4 w-4 shrink-0" />
                {t("sharing.whereToLook")}
              </p>

              {/* Codice invito */}
              <div className="mt-4 rounded-xl bg-muted/40 p-3">
                <Label className="text-xs">{t("sharing.inviteCode")}</Label>
                <div className="mt-1 flex items-center gap-2">
                  <code className="flex-1 truncate rounded-md bg-background px-2 py-1.5 text-sm font-mono">
                    {group.invite_code}
                  </code>
                  <Button size="icon" variant="outline" title={t("sharing.copyCode")}
                    onClick={() => copy(group.invite_code, t("sharing.codeCopied"))}>
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="outline" title={t("sharing.copyLink")}
                    onClick={() => copy(inviteLink, t("sharing.linkCopied"))}>
                    <LinkIcon className="h-4 w-4" />
                  </Button>
                  {isOwner ? (
                    <Button size="icon" variant="outline" title={t("sharing.regenerate")}
                      onClick={() => run(() => regenerateInvite(group.id), t("sharing.codeRegenerated"))}
                      disabled={busy}>
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{t("sharing.inviteHint")}</p>
                {/* La scadenza va DETTA, sennò il codice sembra eterno e chi lo
                    manda non sa che dopo una settimana l'altro trover  «codice
                    scaduto» senza capire perché. Scaduto lo si dice anche a chi
                    lo possiede: il rimedio (rigenerare) è a due centimetri. */}
                {group.invite_expires_at ? (
                  <p
                    className={`mt-1 text-xs ${
                      scaduto ? "text-expense font-medium" : "text-muted-foreground"
                    }`}
                  >
                    {scaduto
                      ? t("sharing.inviteExpired")
                      : t("sharing.inviteExpires", {
                          date: new Date(group.invite_expires_at).toLocaleDateString(
                            locale,
                            { day: "numeric", month: "long" }
                          ),
                        })}
                  </p>
                ) : null}
              </div>

              {/* Membri (aggiornati in tempo reale dal Provider) */}
              <div className="mt-4">
                <Label className="text-xs">{t("sharing.members")}</Label>
                <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                  {members.map((m) => (
                    <li key={m.user_id} className="flex items-center gap-2 px-3 py-2.5">
                      {/* Foto e nome se li ha scelti, altrimenti l'email —
                          esattamente com'era prima per chi non fa niente. */}
                      <Avatar
                        photo={m.photo}
                        label={m.username ?? m.email}
                        size={32}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {m.username ?? m.email}
                        {m.user_id === myUid ? ` (${t("sharing.you")})` : ""}
                      </span>
                      {m.role === "owner" ? (
                        <span title={t("sharing.owner")}><Crown className="h-4 w-4 text-warn" /></span>
                      ) : null}
                      {isOwner && m.user_id !== myUid ? (
                        <Button size="icon" variant="ghost" title={t("sharing.removeMember")}
                          onClick={() => {
                            if (
                              window.confirm(
                                t("sharing.confirmRemoveMember", {
                                  email: m.username ?? m.email ?? "",
                                })
                              )
                            )
                              run(() => removeMember(group.id, m.user_id));
                          }}
                          disabled={busy}>
                          <UserMinus className="h-4 w-4 text-expense" />
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5">
                <Button variant="outline" onClick={handleLeave} disabled={busy}>
                  <LogOut className="h-4 w-4" />
                  {t("sharing.leave")}
                </Button>
              </div>
            </CardContent>
          </Card>

          <ShareConfig
            groupId={group.id}
            accounts={store.accounts}
            categories={store.categories}
            portfolios={store.portfolios}
          />
          </>
          ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Crea gruppo */}
          <Card>
            <CardContent className="p-5 md:p-6">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">{t(group ? "sharing.createAnother" : "sharing.createTitle")}</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{t("sharing.createDesc")}</p>
              <div className="mt-4 space-y-2">
                <Label>{t("sharing.groupName")}</Label>
                <Input
                  value={createName}
                  placeholder={t("sharing.groupNamePlaceholder")}
                  onChange={(e) => setCreateName(e.target.value)}
                />
                <Button className="w-full" onClick={handleCreate} disabled={busy}>
                  {t("sharing.createBtn")}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Unisciti */}
          <Card>
            <CardContent className="p-5 md:p-6">
              <div className="flex items-center gap-2">
                <LinkIcon className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">{t(group ? "sharing.joinAnother" : "sharing.joinTitle")}</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{t("sharing.joinDesc")}</p>
              <div className="mt-4 space-y-2">
                <Label>{t("sharing.inviteCode")}</Label>
                <Input
                  value={joinCode}
                  placeholder={t("sharing.inviteCodePlaceholder")}
                  onChange={(e) => setJoinCode(e.target.value)}
                  autoComplete="off"
                />
                <Button className="w-full" variant="outline" onClick={handleJoin} disabled={busy || !joinCode.trim()}>
                  {t("sharing.joinBtn")}
                </Button>
              </div>
            </CardContent>
          </Card>
          </div>
        </div>
      )}
    </div>
  );
}
