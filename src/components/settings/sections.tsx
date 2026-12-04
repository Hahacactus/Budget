"use client";

// =============================================================================
// sections.tsx — le sezioni delle Impostazioni, e il registro che le elenca.
// =============================================================================
// Prima era tutto in `settings/page.tsx`: quasi 600 righe di card una sotto
// l'altra, da scorrere fino in fondo per trovare qualsiasi cosa. Qui il
// contenuto è lo stesso, diviso per argomento.
//
// Il REGISTRO in fondo è l'unica fonte di verità: da lì escono l'elenco, la
// pagina di dettaglio e la ricerca. Aggiungere un'impostazione significa
// aggiungere una riga lì, e la lente la trova da sola.
//
// ⚠️ Le `keywords` NON si traducono di proposito, e contengono sia italiano sia
// inglese: sono parole che l'utente potrebbe digitare, non testo da mostrare.
// Chi tiene l'app in italiano ma ha sempre avuto telefoni in inglese cerca
// «dark», non «scuro», e deve trovarlo lo stesso.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronRight,
  Cloud,
  CloudOff,
  Coins,
  Download,
  FileText,
  HardDrive,
  Languages,
  LogOut,
  Mail,
  Palette,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  GraduationCap,
  Trash2,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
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
import { clearLoginMarker, isNative } from "@/lib/native";
import { removeSharedCredential } from "@/lib/native-credentials";
import { useSyncStatus, syncNow } from "@/lib/use-sync-status";
import { AppLockSetting } from "@/components/native/app-lock-setting";
import { NotificationSetting } from "@/components/native/notification-setting";
import { ScanSettings } from "@/components/native/receipt-ai-setting";
import { EncryptionSetting } from "@/components/native/encryption-setting";
import { ChangePasswordSetting } from "@/components/native/change-password-setting";
import { RecoveryCodeSetting } from "@/components/native/recovery-code-setting";
import { TutorialSetting } from "@/components/onboarding/tutorial-setting";
import { ProfileEditor } from "@/components/profile/profile-editor";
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
import { askConfirm } from "@/components/ui/confirm";

/** `localStorage` non esiste in SSR e la pagina è pre-renderizzata statica:
 *  leggerlo nel render darebbe un hydration mismatch. */
function useLocalOnly(): boolean {
  const [v, setV] = React.useState(false);
  React.useEffect(() => setV(isLocalOnly()), []);
  return v;
}

// -----------------------------------------------------------------------------
// Account
// -----------------------------------------------------------------------------

function AccountSection() {
  const router = useRouter();
  const toast = useToast();
  const t = useT();
  const localOnly = useLocalOnly();
  // undefined = si sta leggendo; null = la sessione non lo dice (es. offline).
  const [email, setEmail] = React.useState<string | null | undefined>(undefined);
  const [signingOut, setSigningOut] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const confirmWord = t("settings.deleteConfirmWord");

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      // Dalla sessione sul telefono, non dal server: `getUser()` era un giro di
      // rete, e nel frattempo si leggeva «Caricamento account…».
      try {
        const { data } = await createClient().auth.getSession();
        if (mounted) setEmail(data.session?.user.email ?? null);
      } catch {
        if (mounted) setEmail(null);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      // L'elimina il database (fv_delete_my_account, supabase_delete_account.sql):
      // solo l'utente della sessione, i dati vanno via in cascata. Prima era
      // una route su Vercel con la chiave service_role.
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      // Serve DOPO l'eliminazione (la sessione non ci sarà più) per togliere
      // la password dal gestore di sistema.
      const sessionEmail = session?.user?.email ?? null;
      const { error } = await supabase.rpc("fv_delete_my_account");
      if (!error) {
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
          // La radice e non "/login/": su Android Capacitor risponde a ogni
          // indirizzo interno con la pagina della radice, e "/login/" si
          // apriva sulla dashboard senza sessione, cioè uno schermo vuoto. Da
          // "/" AuthGate, senza marcatore né sessione, porta al login.
          window.location.assign("/");
          return;
        }
        // Navigazione piena: pulisce lo state in memoria e i cookie.
        try {
          await supabase.auth.signOut({ scope: "local" });
        } catch {}
        window.location.assign("/scarica");
        return;
      }
      toast.error(t("settings.deleteFailed"), error.message);
    } catch (e) {
      toast.error(t("settings.deleteFailed"), errorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  // Senza account non c'è né una email da mostrare né una sessione da chiudere:
  // al suo posto va dove vivono i dati, con LA VIA DI RITORNO al cloud. Senza,
  // chi tocca «Usa senza account» dal login resta chiuso nella modalità locale
  // per sempre e vede l'app vuota senza capire perché.
  if (localOnly) {
    return (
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
          <Button
            variant="outline"
            className="w-full mt-1"
            onClick={async () => {
              // All'accesso i dati di questo dispositivo si tolgono (login,
              // `enterAccount`): lo si dice prima, finché si può esportarli.
              if (!(await askConfirm(t("settings.storage.toCloudConfirm"), t("common.continue")))) return;
              setStorageMode("cloud");
              resetRepository();
              router.replace("/login");
            }}
          >
            <Cloud className="h-4 w-4" /> {t("settings.storage.useAccount")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mail className="h-4 w-4" /> {t("settings.account")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {email ? (
            <p className="text-sm text-muted-foreground break-all">
              {t("settings.connectedAs", { email })}
            </p>
          ) : email === undefined ? (
            // La sagoma della riga al posto di «Caricamento account…».
            <div className="py-0.5" aria-busy="true" aria-label={t("settings.loadingAccount")}>
              <div className="skeleton h-4 w-56 max-w-full" />
            </div>
          ) : null}
          <Button variant="outline" onClick={handleSignOut} disabled={signingOut}>
            <LogOut className="h-4 w-4" />{" "}
            {signingOut ? t("settings.signingOut") : t("settings.signOut")}
          </Button>
        </CardContent>
      </Card>

      {/* Eliminazione account: richiesta da App Store e Play. Sta in fondo alla
          sezione Account — è lì che la si cerca — ma con la cornice rossa, che
          la tiene distinta da tutto il resto. */}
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
                    confirmText.trim().toUpperCase() !== confirmWord.toUpperCase()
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
    </>
  );
}

// -----------------------------------------------------------------------------
// Aspetto — tema, lingua, valuta
// -----------------------------------------------------------------------------

function AppearanceSection() {
  const t = useT();
  const { locale, setLocale, currency, setCurrency } = useLocale();
  return (
    <>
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
          <Select value={locale} onValueChange={(v) => setLocale(v as Locale)}>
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
    </>
  );
}

// -----------------------------------------------------------------------------
// Notifiche · Sicurezza
// -----------------------------------------------------------------------------

function NotificationsSection() {
  return <NotificationSetting />;
}

function SecuritySection() {
  const localOnly = useLocalOnly();
  return (
    <>
      <AppLockSetting />
      {!localOnly ? <EncryptionSetting /> : null}
      {!localOnly ? <ChangePasswordSetting /> : null}
      {!localOnly ? <RecoveryCodeSetting /> : null}
    </>
  );
}

// -----------------------------------------------------------------------------
// Dati e sincronizzazione
// -----------------------------------------------------------------------------

function DataSection() {
  const store = useStore();
  const toast = useToast();
  const t = useT();
  const [refreshing, setRefreshing] = React.useState(false);
  // null sul web: la card sincronizzazione riguarda solo l'app nativa.
  const syncStatus = useSyncStatus();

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

  return (
    <>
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
            <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />{" "}
              {refreshing ? t("settings.reloading") : t("settings.reloadData")}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {store.isRemote ? t("settings.dataRemote") : t("settings.dataLocal")}{" "}
            {t("settings.dataCounts", {
              tx: store.transactions.length,
              cat: store.categories.length,
              ven: store.vendors.length,
            })}
          </p>
        </CardContent>
      </Card>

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
                <span className="block mt-1 text-xs text-expense break-words">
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
    </>
  );
}

// -----------------------------------------------------------------------------
// Conti · Guida · Info e legale
// -----------------------------------------------------------------------------

function GuideSection() {
  const t = useT();
  return (
    <>
      <TutorialSetting />
      {/* Installazione PWA: inutile dentro l'app nativa, è già installata. */}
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
    </>
  );
}

function LegalSection() {
  const t = useT();
  // Righe che PORTANO VIA, non tre bottoni che aprono un riquadro sopra.
  const voci: Array<{ href: string; label: string }> = [
    { href: "/settings/legale/privacy", label: t("settings.privacy") },
    { href: "/settings/legale/cookie", label: t("settings.cookie") },
    { href: "/settings/legale/termini", label: t("settings.terms") },
    { href: "/settings/legale/licenze", label: t("settings.licenses") },
  ];
  return (
    <>
      <ul className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-soft divide-y divide-border/50">
        {voci.map((v) => (
          <li key={v.href}>
            <Link
              href={v.href}
              className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/50"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                <FileText className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 break-words text-sm font-medium">
                {v.label}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        {t("settings.personalProject")}
      </p>
    </>
  );
}

// =============================================================================
// IL REGISTRO
// =============================================================================

export interface SettingsItem {
  /** Chiave i18n del nome della voce, come appare nella ricerca. */
  titleKey: string;
  /** Parole con cui l'utente potrebbe cercarla. Non tradotte, IT + EN. */
  keywords: string[];
}

export interface SettingsSectionDef {
  id: string;
  icon: LucideIcon;
  titleKey: string;
  descKey: string;
  /** Il contenuto della sezione. Assente quando la riga porta ALTROVE. */
  Body?: React.ComponentType;
  /** Riga che non apre una sezione ma naviga a una pagina già esistente:
   *  «Conti» va su `/accounts`, e una pagina intermedia con dentro un solo
   *  bottone «vai ai conti» sarebbe un passaggio in più per niente. */
  href?: string;
  /** Sezione che sul computer non esiste (notifiche programmate). */
  phoneOnly?: boolean;
  /** Sezione che sul computer, senza account, resterebbe vuota (Sicurezza:
   *  lì c'è solo il blocco con Face ID, che il computer non ha). */
  needsAccountOnDesktop?: boolean;
  /** Le singole impostazioni dentro la sezione: servono SOLO alla ricerca. */
  items: SettingsItem[];
}

export const SETTINGS_SECTIONS: SettingsSectionDef[] = [
  {
    id: "profilo",
    icon: UserRound,
    titleKey: "profile.title",
    descKey: "profile.sectionDesc",
    Body: ProfileEditor,
    items: [
      { titleKey: "profile.name", keywords: ["nome utente", "username", "soprannome", "nickname", "come mi vedono", "nome nel gruppo"] },
      { titleKey: "profile.photoItem", keywords: ["foto", "immagine", "avatar", "photo", "picture", "faccia", "profilo"] },
    ],
  },
  {
    id: "account",
    icon: Mail,
    titleKey: "settings.sec.account",
    descKey: "settings.sec.accountDesc",
    Body: AccountSection,
    items: [
      { titleKey: "settings.signOut", keywords: ["logout", "sign out", "esci", "disconnetti", "uscire"] },
      { titleKey: "settings.deleteAccount", keywords: ["cancella account", "delete account", "chiudi account", "elimina profilo", "eliminare"] },
      { titleKey: "settings.storage.title", keywords: ["locale", "dispositivo", "senza account", "offline", "local only", "cloud"] },
    ],
  },
  {
    id: "aspetto",
    icon: Palette,
    titleKey: "settings.sec.appearance",
    descKey: "settings.sec.appearanceDesc",
    Body: AppearanceSection,
    items: [
      { titleKey: "settings.appearance", keywords: ["tema", "scuro", "chiaro", "notte", "theme", "dark", "light", "colori", "aspetto"] },
      { titleKey: "settings.language", keywords: ["lingua", "language", "italiano", "inglese", "english", "traduzione"] },
      { titleKey: "settings.currency", keywords: ["valuta", "euro", "eur", "dollaro", "sterlina", "currency", "simbolo", "soldi", "moneta"] },
    ],
  },
  {
    id: "notifiche",
    icon: RefreshCw,
    titleKey: "settings.sec.notifications",
    descKey: "settings.sec.notificationsDesc",
    Body: NotificationsSection,
    phoneOnly: true,
    items: [
      { titleKey: "notif.title", keywords: ["notifiche", "avvisi", "promemoria", "notifications", "alert", "ricorrenti", "riepilogo", "soglia budget"] },
    ],
  },
  {
    id: "scansione",
    icon: ScanLine,
    titleKey: "settings.sec.scan",
    descKey: "settings.sec.scanDesc",
    Body: ScanSettings,
    // iPhone: Apple Intelligence; Android: il consenso a ML Kit.
    phoneOnly: true,
    items: [
      { titleKey: "scanAi.title", keywords: ["apple intelligence", "intelligenza artificiale", "ai", "ia", "scontrini", "scansione", "ocr", "receipt", "scan", "modello"] },
      { titleKey: "scanMlkit.title", keywords: ["ml kit", "google", "android", "scontrini", "scansione", "ocr", "receipt", "scan", "consenso", "telemetria"] },
    ],
  },
  {
    id: "sicurezza",
    icon: ShieldCheck,
    titleKey: "settings.sec.security",
    descKey: "settings.sec.securityDesc",
    Body: SecuritySection,
    needsAccountOnDesktop: true,
    items: [
      { titleKey: "settings.appLockTitle", keywords: ["face id", "touch id", "impronta", "biometrico", "blocco", "app lock", "pin"] },
      { titleKey: "settings.encryption", keywords: ["cifratura", "crittografia", "encryption", "e2ee", "chiavi", "privacy"] },
      { titleKey: "settings.changePassword", keywords: ["password", "cambia password", "change password", "nuova password"] },
      { titleKey: "settings.recoveryCode", keywords: ["codice di recupero", "recovery code", "password dimenticata", "emergenza", "backup chiave"] },
    ],
  },
  {
    id: "dati",
    icon: Download,
    titleKey: "settings.sec.data",
    descKey: "settings.sec.dataDesc",
    Body: DataSection,
    items: [
      { titleKey: "settings.exportExcel", keywords: ["esporta", "export", "excel", "xlsx", "backup", "scarica dati", "foglio"] },
      { titleKey: "settings.reloadData", keywords: ["ricarica", "aggiorna", "refresh", "sincronizza"] },
      { titleKey: "sync.title", keywords: ["sincronizzazione", "sync", "offline", "in coda", "nuvola", "cloud"] },
    ],
  },
  {
    id: "conti",
    icon: Wallet,
    titleKey: "settings.sec.accounts",
    descKey: "settings.sec.accountsDesc",
    href: "/accounts",
    items: [
      { titleKey: "settings.accounts", keywords: ["conti", "conto", "saldo iniziale", "carta", "banca", "accounts", "portafoglio"] },
    ],
  },
  {
    id: "guida",
    icon: GraduationCap,
    titleKey: "settings.sec.guide",
    descKey: "settings.sec.guideDesc",
    Body: GuideSection,
    items: [
      { titleKey: "onboarding.settings.title", keywords: ["tutorial", "tour", "guida", "suggerimenti", "aiuto", "help", "onboarding", "rivedi"] },
      { titleKey: "settings.app", keywords: ["installa", "install", "pwa", "home screen", "scarica app"] },
    ],
  },
  {
    id: "legale",
    icon: FileText,
    titleKey: "settings.sec.legal",
    descKey: "settings.sec.legalDesc",
    Body: LegalSection,
    items: [
      { titleKey: "settings.privacy", keywords: ["privacy", "dati personali", "gdpr", "informativa"] },
      { titleKey: "settings.cookie", keywords: ["cookie", "tracciamento"] },
      { titleKey: "settings.terms", keywords: ["termini", "condizioni", "terms"] },
      { titleKey: "settings.licenses", keywords: ["licenze", "licenza", "open source", "licenses", "copyright"] },
    ],
  },
];
