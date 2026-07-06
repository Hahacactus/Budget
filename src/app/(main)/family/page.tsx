"use client";

import * as React from "react";
import { Users, Copy, Link as LinkIcon, RefreshCw, LogOut, UserMinus, Crown, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PageTip } from "@/components/onboarding/page-tip";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { createClient } from "@/lib/supabase/client";
import {
  listMyGroups,
  listMembers,
  createGroup,
  joinGroup,
  leaveGroup,
  removeMember,
  regenerateInvite,
  type Group,
  type GroupMember,
} from "@/lib/groups/client";
import { useStore } from "@/lib/store";
import { ShareConfig } from "@/components/family/share-config";
import { GroupView } from "@/components/family/group-view";

export default function FamilyPage() {
  const t = useT();
  const toast = useToast();
  const store = useStore();
  const [uid, setUid] = React.useState<string | null>(null);
  const [groups, setGroups] = React.useState<Group[]>([]);
  const [members, setMembers] = React.useState<GroupMember[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [createName, setCreateName] = React.useState("");
  const [joinCode, setJoinCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const group = groups[0] ?? null; // v1: un gruppo principale per utente
  const isOwner = !!group && uid === group.created_by;

  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const gs = await listMyGroups();
      setGroups(gs);
      setMembers(gs[0] ? await listMembers(gs[0].id) : []);
    } catch (e) {
      toast.error(t("family.loadError"), String((e as Error)?.message ?? e));
    } finally {
      setLoading(false);
    }
  }, [t, toast]);

  React.useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => setUid(data.user?.id ?? null));
    const j = new URLSearchParams(window.location.search).get("join");
    if (j) setJoinCode(j);
    refresh();
  }, [refresh]);

  const handleCreate = async () => {
    setBusy(true);
    try {
      await createGroup(createName.trim());
      setCreateName("");
      toast.success(t("family.created"));
      await refresh();
    } catch (e) {
      toast.error(t("family.createError"), String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    setBusy(true);
    try {
      await joinGroup(joinCode.trim());
      setJoinCode("");
      toast.success(t("family.joined"));
      await refresh();
    } catch (e) {
      toast.error(t("family.joinError"), t("family.joinErrorHint"));
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!group) return;
    if (!window.confirm(t("family.confirmLeave"))) return;
    setBusy(true);
    try {
      await leaveGroup(group.id);
      toast.success(t("family.left"));
      await refresh();
    } catch (e) {
      toast.error(t("common.saveFailed"), String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (userId: string) => {
    if (!group) return;
    setBusy(true);
    try {
      await removeMember(group.id, userId);
      await refresh();
    } catch (e) {
      toast.error(t("common.saveFailed"), String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    if (!group) return;
    setBusy(true);
    try {
      await regenerateInvite(group.id);
      toast.success(t("family.codeRegenerated"));
      await refresh();
    } catch (e) {
      toast.error(t("common.saveFailed"), String((e as Error)?.message ?? e));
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
  const inviteLink = group
    ? `${window.location.origin}/family?join=${group.invite_code}`
    : "";

  return (
    <div>
      <PageHeader title={t("family.title")} description={t("family.description")} />
      <PageTip pageKey="family" titleKey="onboarding.tip.family.title" bodyKey="onboarding.tip.family.body" />

      {loading ? (
        <Card>
          <CardContent className="p-8 flex items-center justify-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </CardContent>
        </Card>
      ) : !group ? (
        <div className="grid gap-4 md:grid-cols-2">
          {/* Crea gruppo */}
          <Card>
            <CardContent className="p-5 md:p-6">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">{t("family.createTitle")}</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{t("family.createDesc")}</p>
              <div className="mt-4 space-y-2">
                <Label>{t("family.groupName")}</Label>
                <Input
                  value={createName}
                  placeholder={t("family.groupNamePlaceholder")}
                  onChange={(e) => setCreateName(e.target.value)}
                />
                <Button className="w-full" onClick={handleCreate} disabled={busy}>
                  {t("family.createBtn")}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Unisciti */}
          <Card>
            <CardContent className="p-5 md:p-6">
              <div className="flex items-center gap-2">
                <LinkIcon className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">{t("family.joinTitle")}</h2>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{t("family.joinDesc")}</p>
              <div className="mt-4 space-y-2">
                <Label>{t("family.inviteCode")}</Label>
                <Input
                  value={joinCode}
                  placeholder={t("family.inviteCodePlaceholder")}
                  onChange={(e) => setJoinCode(e.target.value)}
                  autoComplete="off"
                />
                <Button className="w-full" variant="outline" onClick={handleJoin} disabled={busy || !joinCode.trim()}>
                  {t("family.joinBtn")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Gruppo attuale */}
          <Card>
            <CardContent className="p-5 md:p-6">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <h2 className="text-lg font-semibold">{group.name}</h2>
              </div>

              {/* Codice invito */}
              <div className="mt-4 rounded-xl bg-muted/40 p-3">
                <Label className="text-xs">{t("family.inviteCode")}</Label>
                <div className="mt-1 flex items-center gap-2">
                  <code className="flex-1 truncate rounded-md bg-background px-2 py-1.5 text-sm font-mono">
                    {group.invite_code}
                  </code>
                  <Button size="icon" variant="outline" title={t("family.copyCode")}
                    onClick={() => copy(group.invite_code, t("family.codeCopied"))}>
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="outline" title={t("family.copyLink")}
                    onClick={() => copy(inviteLink, t("family.linkCopied"))}>
                    <LinkIcon className="h-4 w-4" />
                  </Button>
                  {isOwner ? (
                    <Button size="icon" variant="outline" title={t("family.regenerate")}
                      onClick={handleRegenerate} disabled={busy}>
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{t("family.inviteHint")}</p>
              </div>

              {/* Membri */}
              <div className="mt-4">
                <Label className="text-xs">{t("family.members")}</Label>
                <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                  {members.map((m) => (
                    <li key={m.user_id} className="flex items-center gap-2 px-3 py-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
                        {(m.email?.[0] ?? "?").toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {m.email}
                        {m.user_id === uid ? ` (${t("family.you")})` : ""}
                      </span>
                      {m.role === "owner" ? (
                        <span title={t("family.owner")}><Crown className="h-4 w-4 text-warn" /></span>
                      ) : null}
                      {isOwner && m.user_id !== uid ? (
                        <Button size="icon" variant="ghost" title={t("family.removeMember")}
                          onClick={() => handleRemove(m.user_id)} disabled={busy}>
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
                  {t("family.leave")}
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

          <GroupView groupId={group.id} />
        </div>
      )}
    </div>
  );
}
