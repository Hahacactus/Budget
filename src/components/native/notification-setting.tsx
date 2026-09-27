"use client";

import * as React from "react";
import { Bell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/locale-context";
import { useStore } from "@/lib/store";
import { isIos, isNative } from "@/lib/native";
import { openAppSettings } from "@/lib/ocr/native-ocr";
import {
  getNotificationSettings,
  saveNotificationSettings,
  ensureNotificationPermission,
  rescheduleNotifications,
  cancelAllNotifications,
  sendTestNotification,
  notificationStatus,
  TEST_DELAY_MS,
} from "@/lib/notifications/notify";
import type { NotificationSettings } from "@/lib/notifications/plan";

/**
 * Card Impostazioni per le notifiche. Solo nativo: sul web servirebbe un
 * service worker, e la web app è destinata a sparire.
 *
 * ⚠️ IL PERMESSO SI CHIEDE QUI, non al primo avvio. Un permesso chiesto prima
 * che si capisca a cosa serve viene negato, e su iOS negato significa che non
 * si può più richiedere: resta solo il giro dalle impostazioni di sistema, che
 * non fa nessuno. Chiedendolo quando l'utente accende l'interruttore, la
 * domanda arriva nel momento in cui la risposta è già sì.
 */
export function NotificationSetting() {
  const t = useT();
  const store = useStore();
  const [settings, setSettings] = React.useState<NotificationSettings | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [denied, setDenied] = React.useState(false);
  const [count, setCount] = React.useState<number | null>(null);
  const [tested, setTested] = React.useState(false);

  const latest = React.useRef(store);
  latest.current = store;

  // Com'è ADESSO, letto dal telefono e non ricordato: permesso e promemoria
  // davvero in attesa. All'apertura e a ogni ritorno nell'app, perché chi le
  // riaccende dalle impostazioni del telefono torna qui a vedere se passano.
  React.useEffect(() => {
    if (!isNative()) return;
    setSettings(getNotificationSettings());
    const check = async (reschedule: boolean) => {
      if (!getNotificationSettings().enabled) return;
      if (reschedule) await rescheduleNotifications(latest.current);
      const s = await notificationStatus();
      if (!s) return;
      setDenied(s.denied);
      setCount(s.pending);
    };
    void check(false);
    const onShow = () => {
      if (document.visibilityState === "visible") void check(true);
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);

  if (!isNative() || !settings) return null;

  const apply = async (next: NotificationSettings) => {
    setBusy(true);
    try {
      if (next.enabled && !(await ensureNotificationPermission())) {
        setDenied(true);
        return;
      }
      setDenied(false);
      saveNotificationSettings(next);
      setSettings(next);
      if (next.enabled) {
        setCount(await rescheduleNotifications(store));
      } else {
        await cancelAllNotifications();
        setCount(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const Riga = ({
    on,
    label,
    desc,
    onToggle,
  }: {
    on: boolean;
    label: string;
    desc: string;
    onToggle: () => void;
  }) => (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      className="flex w-full items-start gap-3 rounded-xl border border-border/60 p-3 text-left transition hover:bg-secondary/40 disabled:opacity-60"
    >
      <span
        aria-hidden
        className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${
          on ? "border-income bg-income" : "border-muted-foreground/40"
        }`}
      />
      <span className="space-y-0.5">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{desc}</span>
      </span>
    </button>
  );

  return (
    <Card data-tour="settings-notifications">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="h-4 w-4" /> {t("notif.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">{t("notif.desc")}</p>

        {settings.enabled ? (
          <div className="space-y-2">
            <Riga
              on={settings.monthlyReport}
              label={t("notif.monthly")}
              desc={t("notif.monthlyDesc")}
              onToggle={() =>
                apply({ ...settings, monthlyReport: !settings.monthlyReport })
              }
            />
            <Riga
              on={settings.recurringDue}
              label={t("notif.recurring")}
              desc={t("notif.recurringDesc")}
              onToggle={() =>
                apply({ ...settings, recurringDue: !settings.recurringDue })
              }
            />
            <Riga
              on={settings.budgetThreshold}
              label={t("notif.budget")}
              desc={t("notif.budgetDesc")}
              onToggle={() =>
                apply({ ...settings, budgetThreshold: !settings.budgetThreshold })
              }
            />
          </div>
        ) : null}

        {denied ? (
          <div className="space-y-2">
            <p className="text-xs text-expense-foreground">{t("notif.denied")}</p>
            {isIos() ? (
              <Button variant="outline" size="sm" onClick={openAppSettings}>
                {t("scan.openSettings")}
              </Button>
            ) : null}
          </div>
        ) : count !== null ? (
          <p className="text-xs text-muted-foreground">
            {t("notif.scheduled", { count })}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => apply({ ...settings, enabled: !settings.enabled })}
          >
            {settings.enabled ? t("settings.appLockDisable") : t("notif.enable")}
          </Button>
          {settings.enabled ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setTested(await sendTestNotification());
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("notif.test")}
            </Button>
          ) : null}
        </div>
        {tested ? (
          <p className="text-xs text-muted-foreground">
            {t("notif.testSent", { seconds: Math.round(TEST_DELAY_MS / 1000) })}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
