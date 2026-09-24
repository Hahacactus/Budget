"use client";

import * as React from "react";
import { Check, EyeOff, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toaster";
import { errorMessage } from "@/lib/utils";
import { pickColor } from "@/components/charts/colors";
import { useT } from "@/lib/i18n/locale-context";
import type { Account, Category, Portfolio, Vendor } from "@/lib/types";
import {
  listMyAccountShares,
  shareAccount,
  unshareAccount,
  setSharePermission,
  setShareExclusions,
  listMyPortfolioShares,
  sharePortfolio,
  type AccountShare,
  type PortfolioShare,
} from "@/lib/groups/shares";

interface Props {
  groupId: string;
  accounts: Account[];
  categories: Category[];
  vendors: Vendor[];
  portfolios: Portfolio[];
}

/** "Cosa condivido": scelgo quali miei conti condividere col gruppo, con quale
 *  permesso (view/edit) e quali categorie e fornitori nascondere. Il permesso
 *  è uno solo per conto: chi può modificare, su ciò che vede, fa quello che
 *  faccio io. */
export function ShareConfig({ groupId, accounts, categories, vendors, portfolios }: Props) {
  const t = useT();
  const toast = useToast();
  const [shares, setShares] = React.useState<AccountShare[]>([]);
  const [pShares, setPShares] = React.useState<PortfolioShare[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [exclFor, setExclFor] = React.useState<{
    share: AccountShare;
    what: "category" | "vendor";
  } | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      const [as, ps] = await Promise.all([
        listMyAccountShares(groupId),
        listMyPortfolioShares(groupId),
      ]);
      setShares(as);
      setPShares(ps);
    } catch (e) {
      toast.error(t("sharing.loadError"), errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [groupId, t, toast]);
  React.useEffect(() => {
    refresh();
  }, [refresh]);

  const shareByAccount = React.useMemo(() => {
    const m = new Map<string, AccountShare>();
    for (const s of shares) m.set(s.accountId, s);
    return m;
  }, [shares]);

  const toggleShare = async (accountId: string) => {
    setBusy(accountId);
    try {
      const existing = shareByAccount.get(accountId);
      if (existing) await unshareAccount(existing.id);
      else await shareAccount(groupId, accountId, "view");
      await refresh();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const changePermission = async (share: AccountShare, permission: "view" | "edit") => {
    setBusy(share.accountId);
    try {
      await setSharePermission(share.id, permission);
      await refresh();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const pShareByPortfolio = React.useMemo(() => {
    const m = new Map<string, PortfolioShare>();
    for (const s of pShares) m.set(s.portfolioId, s);
    return m;
  }, [pShares]);

  const togglePortfolioShare = async (portfolioId: string) => {
    setBusy("p:" + portfolioId);
    try {
      const existing = pShareByPortfolio.get(portfolioId);
      if (existing) await unshareAccount(existing.id);
      else await sharePortfolio(groupId, portfolioId, "view");
      await refresh();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const changePortfolioPermission = async (
    share: PortfolioShare,
    permission: "view" | "edit"
  ) => {
    setBusy("p:" + share.portfolioId);
    try {
      await setSharePermission(share.id, permission);
      await refresh();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const expenseCats = React.useMemo(
    () => categories.filter((c) => c.kind === "expense"),
    [categories]
  );
  // «Sconosciuto» no: è dove finisce tutto ciò che non ha un fornitore, e
  // nasconderlo toglierebbe al gruppo una parte di movimenti senza nome.
  const hideableVendors = React.useMemo(
    () =>
      vendors
        .filter((v) => !v.isSystem)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name)),
    [vendors]
  );

  return (
    <Card>
      <CardContent className="p-5 md:p-6">
        <h2 className="text-lg font-semibold">{t("sharing.shareTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("sharing.shareDesc")}</p>

        {loading ? (
          <div className="mt-4 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : accounts.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">{t("sharing.noAccounts")}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {accounts.map((a) => {
              const share = shareByAccount.get(a.id);
              return (
                <li key={a.id} className="rounded-xl border border-border p-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: a.color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {a.name}
                    </span>
                    <Button
                      size="sm"
                      variant={share ? "default" : "outline"}
                      disabled={busy === a.id}
                      onClick={() => toggleShare(a.id)}
                    >
                      {share ? (
                        <>
                          <Check className="h-4 w-4" />
                          {t("sharing.shared")}
                        </>
                      ) : (
                        t("sharing.share")
                      )}
                    </Button>
                  </div>
                  {share ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2 pl-4">
                      <Select
                        value={share.permission}
                        onValueChange={(v) => changePermission(share, v as "view" | "edit")}
                      >
                        <SelectTrigger className="h-8 w-auto text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="view">{t("sharing.permView")}</SelectItem>
                          <SelectItem value="edit">{t("sharing.permEdit")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs"
                        onClick={() => setExclFor({ share, what: "category" })}
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        {share.excludedCategoryIds.length
                          ? t("sharing.hiddenCatsN", { n: share.excludedCategoryIds.length })
                          : t("sharing.hideCats")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs"
                        onClick={() => setExclFor({ share, what: "vendor" })}
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        {share.excludedVendorIds.length
                          ? t("sharing.hiddenVensN", { n: share.excludedVendorIds.length })
                          : t("sharing.hideVens")}
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {!loading && portfolios.length > 0 ? (
          <div className="mt-5">
            <p className="text-xs font-medium text-muted-foreground">
              {t("sharing.portfolios")}
            </p>
            <ul className="mt-2 space-y-2">
              {portfolios.map((p) => {
                const share = pShareByPortfolio.get(p.id);
                return (
                  <li key={p.id} className="rounded-xl border border-border p-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: p.color ?? "var(--primary)" }}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">
                        {p.name}
                      </span>
                      <Button
                        size="sm"
                        variant={share ? "default" : "outline"}
                        disabled={busy === "p:" + p.id}
                        onClick={() => togglePortfolioShare(p.id)}
                      >
                        {share ? (
                          <>
                            <Check className="h-4 w-4" />
                            {t("sharing.shared")}
                          </>
                        ) : (
                          t("sharing.share")
                        )}
                      </Button>
                    </div>
                    {share ? (
                      <div className="mt-2 pl-4">
                        <Select
                          value={share.permission}
                          onValueChange={(v) =>
                            changePortfolioPermission(share, v as "view" | "edit")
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
          </div>
        ) : null}
      </CardContent>

      <ExclusionsDialog
        share={exclFor?.share ?? null}
        what={exclFor?.what ?? "category"}
        items={exclFor?.what === "vendor" ? hideableVendors : expenseCats}
        onClose={() => setExclFor(null)}
        onSaved={refresh}
      />
    </Card>
  );
}

/** Categorie o fornitori da nascondere a una condivisione: stessa finestra,
 *  stesso effetto — spariscono anche i loro movimenti. */
function ExclusionsDialog({
  share,
  what,
  items,
  onClose,
  onSaved,
}: {
  share: AccountShare | null;
  what: "category" | "vendor";
  items: Array<Category | Vendor>;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const t = useT();
  const toast = useToast();
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    setSel(
      new Set(
        (what === "vendor" ? share?.excludedVendorIds : share?.excludedCategoryIds) ?? []
      )
    );
  }, [share, what]);

  const toggle = (id: string) =>
    setSel((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const save = async () => {
    if (!share) return;
    setBusy(true);
    try {
      await setShareExclusions(share.id, Array.from(sel), what);
      toast.success(t("common.save"));
      await onSaved();
      onClose();
    } catch (e) {
      toast.error(t("common.saveFailed"), errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!share} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t(what === "vendor" ? "sharing.hideVensTitle" : "sharing.hideCatsTitle")}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t(what === "vendor" ? "sharing.hideVensDesc" : "sharing.hideCatsDesc")}
        </p>
        <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
          {items.map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-secondary/50">
                <input
                  type="checkbox"
                  checked={sel.has(c.id)}
                  onChange={() => toggle(c.id)}
                />
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: pickColor(c.id, c.color ?? undefined) }}
                />
                <span className="min-w-0 truncate text-sm">{c.name}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={save} disabled={busy}>
            {t("common.save")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
