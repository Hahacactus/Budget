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
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { useLocale, useT } from "@/lib/i18n/locale-context";
import {
  CURRENCIES,
  LOCALES,
  type CurrencyCode,
  type Locale,
} from "@/lib/i18n/config";
import { formatMoney } from "@/lib/utils";
import { Languages } from "lucide-react";

export default function SettingsPage() {
  const store = useStore();
  const router = useRouter();
  const toast = useToast();
  const { locale, setLocale, currency, setCurrency } = useLocale();
  const t = useT();
  const [email, setEmail] = React.useState<string | null>(null);
  const [signingOut, setSigningOut] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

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

  const handleExport = () => {
    try {
      exportWorkbook({
        accounts: store.accounts,
        categories: store.categories,
        vendors: store.vendors,
        transactions: store.transactions,
        budgets: store.budgets,
      });
      toast.success("Export completato", "File .xlsx scaricato.");
    } catch (e) {
      toast.error("Export non riuscito", String((e as Error)?.message ?? e));
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await store.refresh();
      toast.success("Dati ricaricati");
    } catch (e) {
      toast.error("Ricarica non riuscita", String((e as Error)?.message ?? e));
    } finally {
      setRefreshing(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <div>
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />
      <div className="grid gap-4 max-w-2xl">
        {/* Account */}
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

        {/* App */}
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

        {/* Info & Legale */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4" /> {t("settings.infoLegal")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/privacy">
                  <FileText className="h-3.5 w-3.5" /> {t("settings.privacy")}
                </Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/cookie">
                  <FileText className="h-3.5 w-3.5" /> {t("settings.cookie")}
                </Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/termini">
                  <FileText className="h-3.5 w-3.5" /> {t("settings.terms")}
                </Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("settings.personalProject")}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
