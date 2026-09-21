"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { t as translate } from "@/lib/i18n/dictionaries";

type ToastKind = "success" | "error" | "info";
export interface ToastAction {
  label: string;
  onClick: () => void;
}
interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
  action?: ToastAction;
  /** Override durata; se assente è auto-dismissed in ~4.2s. Per toast con
   *  action serve più tempo per cliccare → 12s. */
  durationMs?: number;
}

interface ToastContextValue {
  show: (t: Omit<Toast, "id">) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string, action?: ToastAction) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const ICONS: Record<ToastKind, React.ComponentType<{ className?: string }>> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const TONES: Record<ToastKind, string> = {
  success: "bg-income-soft text-income-foreground border-income/20",
  error: "bg-expense-soft text-expense-foreground border-expense/20",
  info: "bg-accent text-accent-foreground border-primary/15",
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);

  const remove = React.useCallback((id: number) => {
    setToasts((s) => s.filter((t) => t.id !== id));
  }, []);

  const show = React.useCallback(
    (t: Omit<Toast, "id">) => {
      const id = Date.now() + Math.random();
      setToasts((s) => [...s, { ...t, id }]);
      // Toast con azione: 12s per dare tempo all'utente di cliccare.
      const duration = t.durationMs ?? (t.action ? 12000 : 4200);
      window.setTimeout(() => remove(id), duration);
    },
    [remove]
  );

  const value: ToastContextValue = React.useMemo(
    () => ({
      show,
      success: (title, description) =>
        show({ kind: "success", title, description }),
      error: (title, description, action) =>
        show({ kind: "error", title, description, action }),
      info: (title, description) => show({ kind: "info", title, description }),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* ⚠️ `top-4` da solo finiva SOTTO la status bar: il WebView è
          `viewport-fit: cover` (vedi `app/layout.tsx`), quindi lo zero della
          pagina è il bordo fisico dello schermo, notch compreso. Il margine si
          somma alla safe area, come fa tutto il resto dell'app. Sul web
          `env(...)` vale 0 e restano i 16px di prima. Lo stesso a fondo
          schermo, dov'è la barra del gesto home. */}
      {/* `data-toaster`: un tocco qui non è «fuori» dal dialog aperto (vedi
          DialogContent). Sul telefono i messaggi stanno in alto, sopra i
          primi campi del form: toccarli chiudeva il movimento a metà. */}
      <div data-toaster="" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+1rem)] z-[100] flex flex-col items-center gap-2 pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] sm:top-auto sm:bottom-[calc(env(safe-area-inset-bottom)+1rem)] sm:items-end">
        {toasts.map((t) => {
          const Icon = ICONS[t.kind];
          return (
            <div
              key={t.id}
              role="status"
              className={cn(
                "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-card p-3.5 shadow-soft-lg animate-fade-in",
                TONES[t.kind]
              )}
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold leading-tight">
                  {t.title}
                </p>
                {t.description ? (
                  <p className="mt-0.5 text-xs text-foreground/70">
                    {t.description}
                  </p>
                ) : null}
                {t.action ? (
                  <button
                    type="button"
                    onClick={() => {
                      t.action!.onClick();
                      remove(t.id);
                    }}
                    className="mt-2 inline-flex items-center rounded-md bg-foreground/10 px-2 py-1 text-xs font-semibold hover:bg-foreground/20 transition-colors"
                  >
                    {t.action.label}
                  </button>
                ) : null}
              </div>
              <button
                onClick={() => remove(t.id)}
                className="rounded-md p-0.5 opacity-60 hover:opacity-100"
                aria-label={translate("common.close")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast deve essere usato dentro <ToastProvider>");
  return ctx;
}
