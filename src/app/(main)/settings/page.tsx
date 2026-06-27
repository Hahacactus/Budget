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
import { useLocale } from "@/lib/i18n/locale-context";
import { CURRENCIES, type CurrencyCode } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/utils";

export default function SettingsPage() {
  const store = useStore();
  const router = useRouter();
  const toast = useToast();
  const { currency, setCurrency } = useLocale();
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
        title="Impostazioni"
        description="Account, aspetto, dati e informazioni dell'app."
      />
      <div className="grid gap-4 max-w-2xl">
        {/* Account */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4" /> Account
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {email ? (
                <>
                  Sei connesso come{" "}
                  <span className="font-medium text-foreground">{email}</span>.
                </>
              ) : (
                "Caricamento account…"
              )}
            </p>
            <Button
              variant="outline"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              <LogOut className="h-4 w-4" /> {signingOut ? "Esco…" : "Esci"}
            </Button>
          </CardContent>
        </Card>

        {/* Aspetto */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Palette className="h-4 w-4" /> Aspetto
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Tema chiaro, scuro o automatico (di sistema).
            </p>
            <ThemeToggle variant="menu" className="w-full sm:w-auto" />
          </CardContent>
        </Card>

        {/* Valuta */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Coins className="h-4 w-4" /> Valuta
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              La valuta usata per mostrare tutti gli importi nell&apos;app.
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
              Esempio: <span className="font-numeric">{formatMoney(1234.5)}</span>
            </p>
          </CardContent>
        </Card>

        {/* Dati */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Download className="h-4 w-4" /> Dati
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={handleExport}>
                <Download className="h-4 w-4" /> Esporta Excel
              </Button>
              <Button
                variant="outline"
                onClick={handleRefresh}
                disabled={refreshing}
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />{" "}
                {refreshing ? "Ricarico…" : "Ricarica dati"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {store.isRemote
                ? "I dati sono sincronizzati su Supabase (cloud)."
                : "I dati sono salvati solo su questo dispositivo."}{" "}
              {store.transactions.length} movimenti, {store.categories.length}{" "}
              categorie, {store.vendors.length} fornitori.
            </p>
          </CardContent>
        </Card>

        {/* Conti */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wallet className="h-4 w-4" /> Conti
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              Gestisci i tuoi conti, i saldi iniziali e i colori.
            </p>
            <Button variant="outline" asChild>
              <Link href="/accounts">Gestisci conti</Link>
            </Button>
          </CardContent>
        </Card>

        {/* App */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Smartphone className="h-4 w-4" /> App
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Installa iVault sul telefono o sul desktop per aprirla come
              un&apos;app.
            </p>
            <Button variant="outline" asChild>
              <Link href="/scarica">Come installare l&apos;app</Link>
            </Button>
          </CardContent>
        </Card>

        {/* Info & Legale */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4" /> Info &amp; Legale
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/privacy">
                  <FileText className="h-3.5 w-3.5" /> Privacy
                </Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/cookie">
                  <FileText className="h-3.5 w-3.5" /> Cookie
                </Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/termini">
                  <FileText className="h-3.5 w-3.5" /> Termini
                </Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              iVault — progetto personale, senza scopo di lucro. I tuoi dati
              restano tuoi.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
