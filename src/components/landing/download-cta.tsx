"use client";

import * as React from "react";
import {
  X,
  Check,
  ArrowUpRight,
  MonitorDown,
  Info,
  Download,
} from "lucide-react";
import { AppleLogo, WindowsLogo } from "./os-logos";
import type { Locale } from "@/lib/i18n/config";

// =============================================================================
// DownloadCta — bottoni "Installa per macOS / Windows" + modale istruzioni.
// =============================================================================
// L'app è una PWA: l'installazione avviene tramite il browser, non con un .exe/
// .dmg. Su Chrome/Edge possiamo intercettare `beforeinstallprompt` e aprire il
// dialog nativo con un clic. Safari NON espone quell'evento → mostriamo una
// modale con le istruzioni "Aggiungi al Dock". Rileviamo SO + browser per
// mostrare i passi giusti. Colori espliciti → indipendente dal tema dark.
// Bilingue IT/EN: la lingua arriva come prop `locale` dalla pagina (server).
// =============================================================================

type OS = "mac" | "windows" | "ios" | "android" | "other";
type Browser = "chrome" | "edge" | "safari" | "firefox" | "other";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function detectEnv(): { os: OS; browser: Browser; standalone: boolean } {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return { os: "other", browser: "other", standalone: false };
  }
  const ua = navigator.userAgent.toLowerCase();
  const platform = (navigator.platform || "").toLowerCase();
  const vendor = (navigator.vendor || "").toLowerCase();
  const touch = navigator.maxTouchPoints || 0;

  const isIOS =
    /iphone|ipad|ipod/.test(ua) || (platform.includes("mac") && touch > 1);
  const isMac = !isIOS && (platform.includes("mac") || ua.includes("mac os"));
  const isWin = platform.includes("win") || ua.includes("windows");
  const isAndroid = /android/.test(ua);

  let os: OS = "other";
  if (isMac) os = "mac";
  else if (isWin) os = "windows";
  else if (isIOS) os = "ios";
  else if (isAndroid) os = "android";

  const isEdge = /edg\//.test(ua);
  const isOpera = /opr\//.test(ua) || /opera/.test(ua);
  const isChrome = !isEdge && !isOpera && /chrome|chromium|crios/.test(ua);
  const isFirefox = /firefox|fxios/.test(ua);
  const isSafari =
    !isChrome && !isEdge && !isOpera && /safari/.test(ua) && vendor.includes("apple");

  let browser: Browser = "other";
  if (isEdge) browser = "edge";
  else if (isChrome) browser = "chrome";
  else if (isFirefox) browser = "firefox";
  else if (isSafari) browser = "safari";

  const standalone =
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches) ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;

  return { os, browser, standalone };
}

interface Instr {
  title: string;
  steps: React.ReactNode[];
  note?: React.ReactNode;
}

// Etichette brevi bilingui usate nei bottoni e nella modale.
const UI = {
  it: {
    installed: "BudgetBase è installata",
    openApp: "Apri l'app",
    macBtn: "Installa per macOS",
    winBtn: "Installa per Windows",
    mobileBtn: "Installa l'app",
    helperMobile: "Aggiungila alla schermata Home in pochi tocchi.",
    helperDesktop:
      "Si installa dal browser in un clic — nessun file da scaricare.",
    you: "Tu",
    close: "Chiudi",
    openInBrowser: "Apri nel browser →",
    gotIt: "Ho capito",
  },
  en: {
    installed: "BudgetBase is installed",
    openApp: "Open the app",
    macBtn: "Install for macOS",
    winBtn: "Install for Windows",
    mobileBtn: "Install the app",
    helperMobile: "Add it to your Home Screen in a few taps.",
    helperDesktop:
      "Installs from the browser in one click — no file to download.",
    you: "You",
    close: "Close",
    openInBrowser: "Open in browser →",
    gotIt: "Got it",
  },
} as const;

function instructionsFor(
  target: OS,
  browser: Browser,
  hasPrompt: boolean,
  locale: Locale
): Instr {
  const en = locale === "en";

  if (browser === "firefox") {
    return {
      title: en
        ? "Firefox doesn't support installation"
        : "Firefox non supporta l'installazione",
      steps: en
        ? [
            <>
              To install BudgetBase as an app use <strong>Safari</strong> (on
              macOS) or <strong>Chrome</strong> / <strong>Edge</strong> (on Mac
              and Windows).
            </>,
            <>
              You can still use it right away in the browser: press{" "}
              <strong>“Sign in”</strong> at the top.
            </>,
          ]
        : [
            <>
              Per installare BudgetBase come app usa <strong>Safari</strong> (su
              macOS) oppure <strong>Chrome</strong> / <strong>Edge</strong> (su
              Mac e Windows).
            </>,
            <>
              Puoi comunque usarla subito nel browser: premi{" "}
              <strong>«Accedi»</strong> in alto.
            </>,
          ],
    };
  }

  if (target === "mac") {
    if (browser === "safari") {
      return {
        title: en ? "Install on macOS · Safari" : "Installa su macOS · Safari",
        steps: en
          ? [
              "You're already using Safari: perfect.",
              <>
                In the menu bar at the top, open <strong>File</strong>.
              </>,
              <>
                Choose <strong>“Add to Dock”</strong>.
              </>,
              "BudgetBase will appear in the Dock like a real app.",
            ]
          : [
              "Stai già usando Safari: perfetto.",
              <>
                Nella barra dei menu in alto, apri <strong>File</strong>.
              </>,
              <>
                Scegli <strong>«Aggiungi al Dock»</strong>.
              </>,
              "BudgetBase comparirà nel Dock come una vera app.",
            ],
        note: en ? (
          <>
            Requires macOS Sonoma (Safari 17) or later. Alternatively you can
            install it in one click from Chrome or Edge.
          </>
        ) : (
          <>
            Richiede macOS Sonoma (Safari 17) o successivo. In alternativa puoi
            installarla con un clic da Chrome o Edge.
          </>
        ),
      };
    }
    return {
      title: en
        ? "Install on macOS · Chrome or Edge"
        : "Installa su macOS · Chrome o Edge",
      steps: en
        ? [
            <>
              Look at the address bar, top right: find the{" "}
              <strong>Install</strong> icon (a monitor with an arrow).
            </>,
            <>
              Click it and confirm <strong>“Install”</strong>.
            </>,
            <>
              Alternatively, from the <strong>⋮</strong> menu: look for{" "}
              <strong>“Install BudgetBase”</strong>, or{" "}
              <strong>“Save and share”</strong> →{" "}
              <strong>“Install page as app…”</strong>.
            </>,
          ]
        : [
            <>
              Guarda la barra degli indirizzi, in alto a destra: cerca
              l&apos;icona <strong>Installa</strong> (un monitor con una
              freccia).
            </>,
            <>
              Cliccala e conferma <strong>«Installa»</strong>.
            </>,
            <>
              In alternativa, dal menu <strong>⋮</strong>: cerca{" "}
              <strong>«Installa BudgetBase»</strong>, oppure{" "}
              <strong>«Salva e condividi»</strong> →{" "}
              <strong>«Installa pagina come app…»</strong>.
            </>,
          ],
      note: hasPrompt
        ? en
          ? <>Or press “Install for macOS” again: the browser dialog will open.</>
          : <>Oppure premi di nuovo «Installa per macOS»: si aprirà il dialog del browser.</>
        : undefined,
    };
  }

  if (target === "windows") {
    return {
      title: en
        ? "Install on Windows · Edge or Chrome"
        : "Installa su Windows · Edge o Chrome",
      steps: en
        ? [
            <>
              In the address bar, on the right, click the{" "}
              <strong>Install</strong> icon (a monitor with a ↓ arrow).
            </>,
            <>
              Or open the <strong>⋮</strong> menu → <strong>“Apps”</strong> →{" "}
              <strong>“Install this site as an app”</strong>.
            </>,
            <>
              Confirm <strong>“Install”</strong>: the app lands in the Start
              menu and the taskbar.
            </>,
          ]
        : [
            <>
              Nella barra degli indirizzi, a destra, clicca l&apos;icona{" "}
              <strong>Installa</strong> (un monitor con la freccia ↓).
            </>,
            <>
              Oppure apri il menu <strong>⋮</strong> → <strong>«App»</strong> →{" "}
              <strong>«Installa questo sito come app»</strong>.
            </>,
            <>
              Conferma <strong>«Installa»</strong>: l&apos;app finisce nel menu
              Start e nella barra delle applicazioni.
            </>,
          ],
      note: hasPrompt
        ? en
          ? <>Or press “Install for Windows” again: the browser dialog will open.</>
          : <>Oppure premi di nuovo «Installa per Windows»: si aprirà il dialog del browser.</>
        : undefined,
    };
  }

  if (target === "ios") {
    return {
      title: en ? "Install on iPhone" : "Installa su iPhone",
      steps: en
        ? [
            <>
              Make sure you&apos;re using <strong>Safari</strong>.
            </>,
            <>
              Tap the <strong>Share</strong> icon (the square with an up
              arrow), at the bottom.
            </>,
            <>
              Scroll and choose <strong>“Add to Home Screen”</strong>, then
              confirm.
            </>,
            "BudgetBase will appear among your apps, like a real app.",
          ]
        : [
            <>
              Assicurati di usare <strong>Safari</strong>.
            </>,
            <>
              Tocca l&apos;icona <strong>Condividi</strong> (il quadrato con la
              freccia verso l&apos;alto), in basso.
            </>,
            <>
              Scorri e scegli <strong>«Aggiungi a Home»</strong> (o «Aggiungi
              alla schermata Home»), poi conferma.
            </>,
            "BudgetBase comparirà tra le app, come una vera app.",
          ],
      note: en ? (
        <>
          On iPhone, Apple doesn&apos;t allow automatic installation: these few
          taps are the only way.
        </>
      ) : (
        <>
          Su iPhone, Apple non consente l&apos;installazione automatica: questi
          pochi tocchi sono l&apos;unico modo.
        </>
      ),
    };
  }

  if (target === "android") {
    return {
      title: en ? "Install on Android" : "Installa su Android",
      steps: en
        ? [
            <>
              Open the browser&apos;s <strong>⋮</strong> menu (top right).
            </>,
            <>
              Tap <strong>“Install app”</strong> or{" "}
              <strong>“Add to Home screen”</strong>, then confirm.
            </>,
            "BudgetBase will be added as an app.",
          ]
        : [
            <>
              Apri il menu <strong>⋮</strong> del browser (in alto a destra).
            </>,
            <>
              Tocca <strong>«Installa app»</strong> o{" "}
              <strong>«Aggiungi a schermata Home»</strong>, poi conferma.
            </>,
            "BudgetBase verrà aggiunta come app.",
          ],
    };
  }

  // altri casi (browser/sistema non riconosciuto)
  return {
    title: en ? "Install the app" : "Installa l'app",
    steps: en
      ? [
          <>
            Open this site with <strong>Chrome</strong>, <strong>Edge</strong>{" "}
            or <strong>Safari</strong>.
          </>,
          <>
            Look for the browser&apos;s <strong>“Install”</strong> /{" "}
            <strong>“Add to Home Screen”</strong> /{" "}
            <strong>“Add to Dock”</strong> option.
          </>,
        ]
      : [
          <>
            Apri questo sito con <strong>Chrome</strong>, <strong>Edge</strong>{" "}
            o <strong>Safari</strong>.
          </>,
          <>
            Cerca l&apos;opzione del browser <strong>«Installa»</strong> /{" "}
            <strong>«Aggiungi alla schermata Home»</strong> /{" "}
            <strong>«Aggiungi al Dock»</strong>.
          </>,
        ],
  };
}

export function DownloadCta({
  locale = "it",
  className = "",
}: {
  locale?: Locale;
  className?: string;
}) {
  const ui = UI[locale];
  const [env, setEnv] = React.useState<{
    os: OS;
    browser: Browser;
    standalone: boolean;
  }>({ os: "other", browser: "other", standalone: false });
  const [deferred, setDeferred] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = React.useState(false);
  const [modalOS, setModalOS] = React.useState<OS | null>(null);

  React.useEffect(() => {
    const e = detectEnv();
    setEnv(e);
    if (e.standalone) setInstalled(true);

    const onBIP = (ev: Event) => {
      ev.preventDefault();
      setDeferred(ev as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      setModalOS(null);
    };
    window.addEventListener("beforeinstallprompt", onBIP);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBIP);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Lock scroll quando la modale è aperta + chiusura con Escape
  React.useEffect(() => {
    if (!modalOS) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOS(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOS]);

  const handle = async (target: OS) => {
    // Se il browser espone l'install prompt (Chrome/Edge) installiamo in UN
    // CLIC, qualunque bottone sia stato premuto. Su Safari il prompt non
    // esiste (limite Apple) → mostriamo le istruzioni "Aggiungi al Dock".
    if (deferred) {
      try {
        await deferred.prompt();
        const choice = await deferred.userChoice;
        if (choice.outcome === "accepted") setInstalled(true);
        setDeferred(null);
        return;
      } catch {
        /* fallback alle istruzioni */
      }
    }
    setModalOS(target);
  };

  if (installed) {
    return (
      <div
        className={`flex flex-col items-center gap-3 ${className}`}
        role="status"
      >
        <div className="inline-flex items-center gap-2 rounded-full bg-[#e6f6ee] dark:bg-[#16331f] px-4 py-2 text-sm font-semibold text-[#1f7a51] dark:text-[#86e3b6]">
          <Check className="h-4 w-4" /> {ui.installed}
        </div>
        <a
          href="/"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#20284a] dark:bg-[#33406e] px-6 text-base font-semibold text-white transition-transform hover:-translate-y-0.5"
        >
          {ui.openApp} <ArrowUpRight className="h-4 w-4" />
        </a>
      </div>
    );
  }

  const macPrimary = env.os === "mac";
  const winPrimary = env.os === "windows";
  // Su smartphone (iPhone/Android) i bottoni "macOS/Windows" non hanno senso:
  // mostriamo un solo bottone "Installa l'app" col flusso giusto del dispositivo.
  const isMobile = env.os === "ios" || env.os === "android";

  const baseBtn =
    "group relative inline-flex h-14 items-center justify-center gap-2.5 rounded-2xl px-7 text-base font-semibold transition-transform duration-200 will-change-transform hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#20284a]/20";
  const solid =
    "bg-[#20284a] dark:bg-[#33406e] text-white shadow-[0_16px_34px_-14px_rgba(20,28,55,0.75)]";
  const outline =
    "border border-[#20284a]/15 dark:border-white/15 bg-white/80 dark:bg-[#181d2c]/80 text-[#20284a] dark:text-[#d2d9e8] backdrop-blur hover:bg-white dark:hover:bg-[#181d2c]";

  return (
    <div className={className}>
      {isMobile ? (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => handle(env.os)}
            className={`${baseBtn} ${solid} w-full sm:w-auto`}
          >
            <Download className="h-5 w-5" />
            {ui.mobileBtn}
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => handle("mac")}
            className={`${baseBtn} ${macPrimary ? solid : outline}`}
          >
            <AppleLogo className="h-5 w-5" />
            {ui.macBtn}
            {macPrimary ? <RecommendedDot label={ui.you} /> : null}
          </button>
          <button
            type="button"
            onClick={() => handle("windows")}
            className={`${baseBtn} ${winPrimary ? solid : outline}`}
          >
            <WindowsLogo className="h-[18px] w-[18px]" />
            {ui.winBtn}
            {winPrimary ? <RecommendedDot label={ui.you} /> : null}
          </button>
        </div>
      )}

      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[13px] text-[#64708d] dark:text-[#94a0b5]">
        <span className="inline-flex items-center gap-1.5 text-[#64708d] dark:text-[#94a0b5]">
          <MonitorDown className="h-3.5 w-3.5" />
          {isMobile ? ui.helperMobile : ui.helperDesktop}
        </span>
      </p>

      {modalOS ? (
        <InstructionsModal
          instr={instructionsFor(modalOS, env.browser, !!deferred, locale)}
          ui={ui}
          onClose={() => setModalOS(null)}
        />
      ) : null}
    </div>
  );
}

function RecommendedDot({ label }: { label: string }) {
  return (
    <span className="absolute -right-2 -top-2 rounded-full bg-[#2f9e6c] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow">
      {label}
    </span>
  );
}

function InstructionsModal({
  instr,
  ui,
  onClose,
}: {
  instr: Instr;
  ui: (typeof UI)[Locale];
  onClose: () => void;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    closeRef.current?.focus();
  }, []);

  // Focus trap: mantiene il focus dentro la modale con Tab / Shift+Tab.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const nodes = panelRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled])'
    );
    if (!nodes || nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div
        className="absolute inset-0 bg-[#141c37]/45 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        onKeyDown={onKeyDown}
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        aria-describedby="install-steps"
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#181d2c] shadow-[0_40px_90px_-30px_rgba(20,28,55,0.6)] animate-rise"
      >
        <div className="flex items-start justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#f7f8fb] dark:bg-[#161b29] px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#20284a] dark:bg-[#33406e] text-white">
              <MonitorDown className="h-5 w-5" />
            </span>
            <h2
              id="install-title"
              className="text-lg font-semibold text-[#1b2238] dark:text-[#e6ebf4]"
            >
              {instr.title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={ui.close}
            className="rounded-lg p-1.5 text-[#9aa3b8] transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.07] hover:text-[#1b2238] dark:hover:text-[#e6ebf4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          <ol id="install-steps" className="space-y-3">
            {instr.steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e6f6ee] dark:bg-[#16331f] text-[12px] font-bold text-[#1f7a51] dark:text-[#86e3b6]">
                  {i + 1}
                </span>
                <span className="pt-0.5 text-sm leading-relaxed text-[#3f4a66] dark:text-[#bcc4d6]">
                  {s}
                </span>
              </li>
            ))}
          </ol>

          {instr.note ? (
            <div className="mt-4 flex gap-2 rounded-2xl bg-[#f7f8fb] dark:bg-[#161b29] px-3.5 py-3 text-[13px] leading-relaxed text-[#64708d] dark:text-[#94a0b5]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9aa3b8]" />
              <span>{instr.note}</span>
            </div>
          ) : null}

          <div className="mt-5 flex items-center justify-between gap-3">
            <a
              href="/login"
              className="text-sm font-semibold text-[#2f9e6c] dark:text-[#54d39a] hover:underline"
            >
              {ui.openInBrowser}
            </a>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#20284a] dark:bg-[#33406e] px-5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
            >
              {ui.gotIt}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
