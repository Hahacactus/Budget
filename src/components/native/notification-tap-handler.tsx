"use client";

// =============================================================================
// notification-tap-handler.tsx — toccare una notifica porta DOVE dice.
// =============================================================================
// Senza questo, toccare la notifica del riepilogo aprirebbe l'app sulla
// dashboard: l'utente ha chiesto «guarda il report di luglio» e si ritrova
// altrove, col mese da cercare a mano. È la differenza fra una notifica che
// funziona e una che infastidisce.
//
// ⚠️ DA VERIFICARE SU UN TELEFONO VERO: il tocco ad app CHIUSA. Coi link
// universali quel caso non funzionava — iOS consegnava l'URL prima che il
// listener esistesse — e lì è servito `App.getLaunchUrl()`. Qui il plugin
// dichiara di tenere l'evento in coda finché il WebView non si registra, quindi
// non aggiungo una rete che forse non serve: una rete sbagliata (per esempio
// una rotta depositata e mai consumata) dirotterebbe l'avvio SUCCESSIVO, che è
// un difetto peggiore di quello che vorrebbe curare.
// Se ad app chiusa il tocco aprisse la dashboard, il rimedio è qui.
// =============================================================================

import * as React from "react";
import { useRouter } from "next/navigation";
import { isDesktop, isNative } from "@/lib/native";
import { safeNext } from "@/lib/safe-redirect";

export function NotificationTapHandler() {
  const router = useRouter();

  React.useEffect(() => {
    if (!isNative() || isDesktop()) return;
    let remove: (() => void) | undefined;

    void (async () => {
      try {
        const { LocalNotifications } = await import(
          "@capacitor/local-notifications"
        );
        const handle = await LocalNotifications.addListener(
          "localNotificationActionPerformed",
          (event) => {
            const raw = event.notification.extra?.route;
            if (typeof raw !== "string") return;
            // ⚠️ La rotta arriva da `extra`, cioè da dati: passa da `safeNext`
            // come ogni destinazione presa dall'esterno. L'abbiamo scritta noi,
            // ma la regola non ammette eccezioni "tanto è nostra".
            const route = safeNext(raw);
            if (route && route !== "/") router.replace(route);
          }
        );
        remove = () => void handle.remove();
      } catch {
        // Plugin assente: l'app funziona, il tocco apre semplicemente la home.
      }
    })();

    return () => remove?.();
  }, [router]);

  return null;
}
