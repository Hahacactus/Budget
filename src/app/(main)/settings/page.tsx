"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  Download,
  RefreshCw,
  Wallet,
  Smartphone,
  Palette,
  Coins,
  ShieldCheck,
  FileText,
  Mail,
  Trash2,
  AlertTriangle,
  HardDrive,
  Cloud,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/ui/toaster";
import { exportWorkbook } from "@/lib/export";
import { createClient } from "@/lib/supabase/client";
import { apiUrl, clearLoginMarker, isNative } from "@/lib/native";
import { removeSharedCredential } from "@/lib/native-credentials";
import { useSyncStatus, syncNow } from "@/lib/use-sync-status";
import { AppLockSetting } from "@/components/native/app-lock-setting";
import { NotificationSetting } from "@/components/native/notification-setting";
import { EncryptionSetting } from "@/components/native/encryption-setting";
import { ChangePasswordSetting } from "@/components/native/change-password-setting";
import { RecoveryCodeSetting } from "@/components/native/recovery-code-setting";
import { TutorialSetting } from "@/components/onboarding/tutorial-setting";
import { LegalModal } from "@/components/legal/legal-modal";
import type { LegalDoc } from "@/components/legal/legal-meta";
import { purgeLocalData } from "@/lib/storage/sync";
import { isLocalOnly, setStorageMode } from "@/lib/storage/mode";
import { resetRepository } from "@/lib/storage";
import { useLocale, useT } from "@/lib/i18n/locale-context";
import {
  CURRENCIES,
  LOCALES,
  type CurrencyCode,
  type Locale,
} from "@/lib/i18n/config";
import { errorMessage, formatMoney } from "@/lib/utils";
import { Languages, CloudOff } from "lucide-react";

export default function SettingsPage() {
  const store = useStore();
  const router = useRouter();
  const toast = useToast();
  const { locale, setLocale, currency, setCurrency } = useLocale();
  const t = useT();
  const [email, setEmail] = React.useState<string | null>(null);
  const [signingOut, setSigningOut] = React.useState(false);
  // Letto in effect e non nel render: la pagina è pre-renderizzata statica e
  // localStorage non esiste in SSR (hydration mismatch).
  const [localOnly, setLocalOnly] = React.useState(false);
  React.useEffect(() => setLocalOnly(isLocalOnly()), []);
  const [refreshing, setRefreshing] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [legalDoc, setLegalDoc] = React.useState<LegalDoc | null>(null);
  const [confirmText, setConfirmText] = React.useState("");
  const confirmWord = t("settings.deleteConfirmWord");

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      const { data } = await createClient().auth.getUser();
      if (mounted) setEmail(data.user?.email ?? null);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleExport = async () => {
    try {
      await exportWorkbook({
        accounts: store.accounts,
        categories: store.categories,
        vendors: store.vendors,
        transactions: store.transactions,
        budgets: store.budgets,
      });
      toast.success(t("reports.exportDone"), t("reports.exportDoneDesc"));
    } catch (e) {
      toast.error(t("reports.exportFailed"), errorMessage(e));
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await store.refresh();
      toast.success(t("settings.reloaded"));
    } catch (e) {
      toast.error(t("settings.reloadFailed"), errorMessage(e));
    } finally {
      setRefreshing(false);
    }
  };

  // Stato del sync local-first (null sul web → card nascosta).
  const syncStatus = useSyncStatus();

  const handleSignOut = async () => {
    setSigningOut(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      // NATIVO (Capacitor): la route vive sul deployment web → URL assoluto +
      // Bearer token (i cookie non attraversano l'origin capacitor://).
      // WEB: same-origin coi cookie di sessione, come prima.
      const headers: Record<string, string> = {};
      let sessionEmail: string | null = null;
      if (isNative()) {
        const {
          data: { session },
        } = await createClient().auth.getSession();
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }
        // Serve DOPO l'eliminazione (la sessione non ci sarà più) per togliere
        // la password dal gestore di sistema.
        sessionEmail = session?.user?.email ?? null;
      }
      const res = await fetch(apiUrl("/api/account/delete"), {
        method: "POST",
        headers,
      });
      if (res.ok) {
        toast.success(t("settings.deleteDone"), t("settings.deleteDoneDesc"));
        if (isNative()) {
          // Pulizia locale: dati+coda (SEC multi-tenant), sessione in
          // Preferences e marker login; poi si torna al login.
          purgeLocalData();
          try {
            await createClient().auth.signOut({ scope: "local" });
          } catch {}
          await clearLoginMarker();
          // L'account non esiste più: via la password dal gestore di sistema.
          if (sessionEmail) await removeSharedCredential(sessionEmail);
          window.location.assign("/login/");
          return;
        }
        // Navigazione piena: pulisce lo state in memoria; la sessione è già
        // stata invalidata lato server.
        window.location.assign("/scarica");
        return;
      }
      if (res.status === 501) {
        toast.error(
          t("settings.deleteFailed"),
          t("settings.deleteNotConfigured")
        );
      } else {
        toast.error(t("settings.deleteFailed"));
      }
    } catch (e) {
      toast.error(t("settings.deleteFailed"), errorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />
      <div className="grid gap-4 max-w-2xl">
        {/* Account — oppure, senza account, dove vivono i dati.
            In modalità locale non c'è né una email da mostrare né una sessione
            da chiudere: la card "Account" sarebbe vuota e il pulsante Esci non
            porterebbe da nessuna parte. */}
        {localOnly ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <HardDrive className="h-4 w-4" /> {t("settings.storage.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm font-medium">
                {t("settings.storage.local.state")}
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t("settings.storage.local.desc")}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed pt-1">
                {t("settings.storage.toCloud")}
              </p>
              {/* LA VIA DI RITORNO. Senza, chi tocca «Usa senza account» dal
                  login resta chiuso nella modalità locale per sempre: nessuna
                  schermata la disattivava, e chi aveva già un account vedeva
                  l'app vuota senza capire perché. I dati locali NON si
                  toccano — vivono in un altro store e restano lì. */}
              <Button
                variant="outline"
                className="w-full mt-1"
                onClick={() => {
                  setStorageMode("cloud");
                  resetRepository();
                  router.replace("/login");
                }}
              >
                <Cloud className="h-4 w-4" /> {t("settings.storage.useAccount")}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="h-4 w-4" /> {t("settings.account")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {email
                  ? t("settings.connectedAs", { email })
                  : t("settings.loadingAccount")}
              </p>
              <Button
                variant="outline"
                onClick={handleSignOut}
                disabled={signingOut}
              >
                <LogOut className="h-4 w-4" />{" "}
                {signingOut ? t("settings.signingOut") : t("settings.signOut")}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Aspetto */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Palette className="h-4 w-4" /> {t("settings.appearance")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {t("settings.appearanceDesc")}
            </p>
            <ThemeToggle variant="menu" className="w-full sm:w-auto" />
          </CardContent>
        </Card>

        {/* Lingua */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Languages className="h-4 w-4" /> {t("settings.language")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {t("settings.languageDesc")}
            </p>
            <Select
              value={locale}
              onValueChange={(v) => setLocale(v as Locale)}
            >
              <SelectTrigger className="w-full sm:w-[280px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LOCALES.map((l) => (
                  <SelectItem key={l.code} value={l.code}>
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Valuta */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Coins className="h-4 w-4" /> {t("settings.currency")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {t("settings.currencyDesc")}
            </p>
            <Select
              value={currency}
              onValueChange={(v) => setCurrency(v as CurrencyCode)}
            >
              <SelectTrigger className="w-full sm:w-[280px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.symbol} · {c.label} ({c.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {t("settings.example")}:{" "}
              <span className="font-numeric">{formatMoney(1234.5)}</span>
            </p>
          </CardContent>
        </Card>

        {/* Dati */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Download className="h-4 w-4" /> {t("settings.data")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={handleExport}>
                <Download className="h-4 w-4" /> {t("settings.exportExcel")}
              </Button>
              <Button
                variant="outline"
                onClick={handleRefresh}
                disabled={refreshing}
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />{" "}
                {refreshing
                  ? t("settings.reloading")
                  : t("settings.reloadData")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {store.isRemote
                ? t("settings.dataRemote")
                : t("settings.dataLocal")}{" "}
              {t("settings.dataCounts", {
                tx: store.transactions.length,
                cat: store.categories.length,
                ven: store.vendors.length,
              })}
            </p>
          </CardContent>
        </Card>

        {/* Sincronizzazione (solo app nativa: sul web syncStatus è null) */}
        {syncStatus ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <RefreshCw className="h-4 w-4" /> {t("sync.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{t("sync.desc")}</p>
              <div className="text-sm">
                {!syncStatus.online ? (
                  <span className="inline-flex items-center gap-1.5 text-warn-foreground">
                    <CloudOff className="h-3.5 w-3.5" /> {t("sync.offline")}
                  </span>
                ) : syncStatus.pending > 0 ? (
                  <span>{t("sync.pendingBadge", { n: syncStatus.pending })}</span>
                ) : (
                  <span className="text-income">{t("sync.upToDate")}</span>
                )}
                <span className="block mt-1 text-xs text-muted-foreground">
                  {t("sync.lastSync")}:{" "}
                  {syncStatus.lastSyncAt
                    ? new Date(syncStatus.lastSyncAt).toLocaleString()
                    : t("sync.never")}
                </span>
                {syncStatus.lastError ? (
                  <span className="block mt-1 text-xs text-expense truncate">
                    {t("sync.lastError")}: {syncStatus.lastError}
                  </span>
                ) : null}
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={syncStatus.syncing || !syncStatus.online}
                onClick={() => void syncNow()}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncStatus.syncing ? "animate-spin" : ""}`}
                />
                {t("sync.now")}
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {/* Blocco biometrico (solo nativo + biometria disponibile) */}
        <AppLockSetting />
        <NotificationSetting />

        {/* Tutorial e suggerimenti */}
        <TutorialSetting />

        {/* Conti */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="h-4 w-4" /> {t("settings.accounts")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              {t("settings.accountsDesc")}
            </p>
            <Button variant="outline" asChild>
              <Link href="/accounts">{t("settings.manageAccounts")}</Link>
            </Button>
          </CardContent>
        </Card>

        {/* App (installazione PWA) — inutile dentro l'app nativa */}
        {!isNative() ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Smartphone className="h-4 w-4" /> {t("settings.app")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {t("settings.appDesc")}
              </p>
              <Button variant="outline" asChild>
                <Link href="/scarica">{t("settings.howToInstall")}</Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {/* Info & Legale */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4" /> {t("settings.infoLegal")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLegalDoc("privacy")}
              >
                <FileText className="h-3.5 w-3.5" /> {t("settings.privacy")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLegalDoc("cookie")}
              >
                <FileText className="h-3.5 w-3.5" /> {t("settings.cookie")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLegalDoc("termini")}
              >
                <FileText className="h-3.5 w-3.5" /> {t("settings.terms")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("settings.personalProject")}
            </p>
          </CardContent>
        </Card>

        <LegalModal
          doc={legalDoc}
          locale={locale === "en" ? "en" : "it"}
          onClose={() => setLegalDoc(null)}
        />

        {!localOnly ? <EncryptionSetting /> : null}
        {!localOnly ? <ChangePasswordSetting /> : null}
        {!localOnly ? <RecoveryCodeSetting /> : null}

        {/* Zona pericolosa — eliminazione account (richiesta App Store/Play).
            Nascosta senza account: `/api/account/delete` non avrebbe nulla da
            eliminare, e Apple pretende il percorso di eliminazione solo per le
            app che un account lo creano. Chi usa la modalità locale elimina i
            propri dati disinstallando l'app. */}
        {!localOnly ? (
        <Card className="border-expense/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-expense">
              <AlertTriangle className="h-4 w-4" /> {t("settings.dangerZone")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t("settings.deleteAccountDesc")}
            </p>
            {!confirmOpen ? (
              <Button
                variant="outline"
                className="border-expense/40 text-expense hover:bg-expense/5"
                onClick={() => setConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4" /> {t("settings.deleteAccount")}
              </Button>
            ) : (
              <div className="space-y-2 rounded-xl border border-expense/40 bg-expense/5 p-3">
                <p className="text-sm">
                  {t("settings.deleteConfirmPrompt", { word: confirmWord })}
                </p>
                <Input
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={confirmWord}
                  autoFocus
                />
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setConfirmOpen(false);
                      setConfirmText("");
                    }}
                    disabled={deleting}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDeleteAccount}
                    disabled={
                      deleting ||
                      confirmText.trim().toUpperCase() !==
                        confirmWord.toUpperCase()
                    }
                  >
                    <Trash2 className="h-4 w-4" />{" "}
                    {deleting
                      ? t("settings.deleting")
                      : t("settings.deletePermanently")}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        ) : null}
      </div>
    </div>
  );
}
