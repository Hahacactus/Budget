"use client";

import { useEffect } from "react";
import { scrolls } from "@/lib/utils";

/**
 * La tastiera, per le finestre (`ui/dialog.tsx`) e per la pagina.
 *
 * 🔴 La finestra NON si accorcia fino alla tastiera: continua dietro, e la
 * tastiera (trasparente da iOS 26) le scorre sopra. Accorciata, finiva di
 * netto sopra la tastiera e attraverso il vetro si vedeva la pagina sotto;
 * insieme agli spostamenti di WebKit faceva uno scatto con un lampo (iPhone,
 * 13 novembre). Ora:
 * - una finestra bassa che la tastiera coprirebbe SALE, con la durata e
 *   quasi la curva della tastiera (`--kb-lift`, transizione su `top`);
 * - una finestra alta resta ferma e alta com'è, e prende in fondo tanto
 *   spazio quanto ne copre la tastiera: si scorre fino all'ultimo campo;
 * - il campo attivo si porta sopra la tastiera scorrendo dolcemente.
 *
 * Sull'iPhone l'altezza arriva dal nativo prima dell'animazione
 * (`MainViewController.takeOverKeyboard`, che toglie a WebKit la tastiera e
 * il suo «mostra il campo»: qui `reveal` è l'unico a farlo); sul Mac (app
 * per iPad) non arriva mai, e `visualViewport` non si ascolta: una tastiera
 * sullo schermo non c'è; altrove (browser, Android) da `visualViewport`. Nel root layout, accanto a `NavSideSync`.
 */

// La curva della tastiera iOS, approssimata.
const CURVE = "cubic-bezier(0.38, 0.7, 0.125, 1)";
const GAP = 12;

type Rest = { top: number; bottom: number; pad: number; width: number };

export function KeyboardSync() {
  useEffect(() => {
    const root = document.documentElement.style;
    const rests = new Map<HTMLElement, Rest>();
    // Per leggere la safe area in pixel.
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top)";
    document.body.appendChild(probe);
    let kb = 0;
    let duration = 250;
    let release = 0;

    const freeBottom = () => window.innerHeight - kb - GAP;

    // Scorre di `by` in `duration`, insieme alla tastiera. Non `smooth`: nel
    // WebView lo scorrimento dolce di una finestra partiva anche due secondi
    // dopo, a tastiera già su e Nota coperta (simulatore, 13 novembre).
    const glide = (target: Element | Window, by: number) => {
      const get = () => (target instanceof Element ? target.scrollTop : window.scrollY);
      const set = (y: number) =>
        target instanceof Element ? (target.scrollTop = y) : window.scrollTo(0, y);
      const from = get();
      const start = performance.now();
      const step = (now: number) => {
        const p = duration > 0 ? Math.min(1, (now - start) / duration) : 1;
        set(from + by * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    const fitDialog = (el: HTMLElement) => {
      let rest = rests.get(el);
      if (!rest || rest.width !== window.innerWidth) {
        el.style.setProperty("--kb-lift", "0px");
        el.style.paddingBottom = "";
        el.style.maxHeight = "";
        const r = el.getBoundingClientRect();
        rest = {
          top: r.top,
          bottom: r.bottom,
          pad: parseFloat(getComputedStyle(el).paddingBottom) || 0,
          width: window.innerWidth,
        };
        rests.set(el, rest);
      }
      const bottom = freeBottom();
      const top = probe.offsetHeight + GAP;
      let lift = 0;
      let extra = 0;
      if (rest.bottom > bottom) {
        if (rest.bottom - rest.top <= bottom - top) lift = rest.bottom - bottom;
        else {
          lift = Math.max(0, rest.top - top);
          extra = rest.bottom - lift - bottom;
        }
      }
      el.style.transition = `top ${duration}ms ${CURVE}`;
      el.style.setProperty("--kb-lift", `${lift}px`);
      // Alta quanto era (il bordo resta dietro la tastiera), con lo spazio
      // in più DENTRO: il contenuto scorre, la finestra non cresce.
      el.style.maxHeight = extra > 0 ? `${rest.bottom - rest.top}px` : "";
      el.style.paddingBottom = extra > 0 ? `${rest.pad + extra}px` : "";
    };

    const unfitDialog = (el: HTMLElement) => {
      el.style.transition = `top ${duration}ms ${CURVE}`;
      el.style.setProperty("--kb-lift", "0px");
      // Lo spazio in più si toglie a tastiera scesa; intanto il contenuto
      // scende dolcemente, invece di saltare quando lo spazio sparisce.
      const rest = rests.get(el);
      const extra = rest ? (parseFloat(el.style.paddingBottom) || rest.pad) - rest.pad : 0;
      if (extra > 0) {
        const max = el.scrollHeight - extra - el.clientHeight;
        if (el.scrollTop > max) glide(el, Math.max(0, max) - el.scrollTop);
      }
    };

    // Il campo attivo sopra la tastiera, dentro chi scorre (la finestra) o
    // nella pagina. A tastiera ferma: le finestre sono già al loro posto.
    const reveal = () => {
      const el = document.activeElement;
      if (!kb || !(el instanceof HTMLElement) || !el.matches("input, textarea, select")) return;
      const dialog = el.closest<HTMLElement>("[role=dialog]");
      const r = el.getBoundingClientRect();
      // Dove sarà il campo quando la finestra avrà finito di salire.
      let shift = 0;
      if (dialog) {
        const rest = rests.get(dialog);
        const lift = parseFloat(dialog.style.getPropertyValue("--kb-lift")) || 0;
        if (rest) shift = dialog.getBoundingClientRect().top - (rest.top - lift);
      }
      const over = r.bottom - shift - freeBottom();
      if (over <= 0) return;
      if (!dialog) {
        glide(window, over);
        return;
      }
      for (let a = el.parentElement; a; a = a.parentElement) {
        if (scrolls(a)) {
          glide(a, over);
          return;
        }
        if (a === dialog) return;
      }
    };

    const apply = (height: number, ms: number) => {
      duration = ms;
      const was = kb;
      kb = Math.max(0, Math.round(height));
      // Spazio in fondo alla pagina, perché anche l'ultimo campo salga.
      root.setProperty("--kb", `${kb}px`);
      const dialogs = Array.from(
        document.querySelectorAll<HTMLElement>("[role=dialog][data-state=open]")
      );
      for (const el of Array.from(rests.keys())) if (!el.isConnected) rests.delete(el);
      window.clearTimeout(release);
      if (kb) {
        dialogs.forEach(fitDialog);
        reveal();
      } else if (was) {
        dialogs.forEach(unfitDialog);
        release = window.setTimeout(() => {
          rests.forEach((_, el) => {
            el.style.paddingBottom = "";
            el.style.maxHeight = "";
          });
          rests.clear();
        }, ms + 50);
      }
    };

    // Una finestra aperta a tastiera già su (la lente dal movimento).
    const onFocus = () => {
      if (!kb) return;
      document
        .querySelectorAll<HTMLElement>("[role=dialog][data-state=open]")
        .forEach((el) => {
          if (!rests.has(el)) fitDialog(el);
        });
      requestAnimationFrame(reveal);
    };
    document.addEventListener("focusin", onFocus);

    const w = window as Window & {
      __bbNativeKeyboard?: boolean;
      __bbKeyboard?: (points: number, viewPoints: number, ms: number) => void;
    };
    // Punti → pixel CSS: col testo grande la pagina è ingrandita.
    w.__bbKeyboard = (points, viewPoints, ms) =>
      apply(viewPoints > 0 ? (points * window.innerHeight) / viewPoints : 0, ms);

    const vv = window.visualViewport;
    const fromViewport = () => {
      if (vv) apply(window.innerHeight - vv.height - vv.offsetTop, 0);
    };
    if (!w.__bbNativeKeyboard) vv?.addEventListener("resize", fromViewport);

    return () => {
      document.removeEventListener("focusin", onFocus);
      vv?.removeEventListener("resize", fromViewport);
      window.clearTimeout(release);
      delete w.__bbKeyboard;
      probe.remove();
    };
  }, []);
  return null;
}
