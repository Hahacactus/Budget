"use client";

import * as React from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNative } from "@/lib/native";

const DISMISS_KEY = "fv.installPromptDismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPrompt() {
  const [event, setEvent] = React.useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [iosVisible, setIosVisible] = React.useState(false);
  const [dismissed, setDismissed] = React.useState(true);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    // App NATIVA (Capacitor): è GIÀ installata — niente banner "Installa"
    // (lo user agent del WebView è Safari-like e farebbe scattare il ramo iOS).
    if (isNative()) return;
    setDismissed(window.localStorage.getItem(DISMISS_KEY) === "1");

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // iOS detection — Safari does not fire beforeinstallprompt
    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const isStandalone =
      "standalone" in window.navigator &&
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    if (isIOS && !isStandalone) setIosVisible(true);

    return () =>
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (dismissed) return null;
  if (!event && !iosVisible) return null;

  const dismiss = () => {
    setDismissed(true);
    if (typeof window !== "undefined")
      window.localStorage.setItem(DISMISS_KEY, "1");
  };

  const installAndroid = async () => {
    if (!event) return;
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === "accepted") dismiss();
    setEvent(null);
  };

  return (
    <div className="fixed inset-x-3 bottom-20 md:bottom-4 md:right-4 md:left-auto md:max-w-sm z-40">
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft-lg animate-fade-in">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary shadow-inset">
            <Download className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold">Installa BudgetBase</p>
            {event ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Aggiungilo alla home per accesso rapido e funzionamento offline.
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-muted-foreground inline-flex items-center gap-1">
                Tocca <Share className="h-3 w-3 inline" /> e poi{" "}
                <strong>&quot;Aggiungi alla schermata Home&quot;</strong>.
              </p>
            )}
            <div className="mt-3 flex gap-2">
              {event ? (
                <Button size="sm" onClick={installAndroid}>
                  Installa
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onClick={dismiss}>
                Più tardi
              </Button>
            </div>
          </div>
          <button
            onClick={dismiss}
            aria-label="Chiudi"
            className="rounded-md p-0.5 opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
