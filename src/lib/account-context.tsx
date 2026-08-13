"use client";

import * as React from "react";
import { useScopedStore } from "./groups/scope-context";
import { deriveAccountTheme } from "./color-utils";
import { useTheme } from "@/lib/theme-context";
import { t } from "./i18n/dictionaries";
import type { Account } from "./types";

const STORAGE_KEY = "familyvault.selectedAccountId";

interface AccountContextValue {
  /** id del conto attivo, oppure null = "Complessivo" (tutti i conti). */
  selectedAccountId: string | null;
  /** Dato dal lookup: l'oggetto Account corrispondente, o null se complessivo. */
  selectedAccount: Account | null;
  /** Etichetta human-readable da mostrare in UI (es. "Complessivo" o "Principale"). */
  selectedLabel: string;
  /** Lista conti dallo store, già pronta. */
  accounts: Account[];
  /** Cambia il conto attivo. Passa null per "Complessivo". */
  setSelectedAccountId: (id: string | null) => void;
}

const AccountContext = React.createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  // Store SCOPED: nello scope condiviso ([nome]/Insieme) il selettore conti
  // mostra i conti di quello scope e l'auto-correzione sotto resetta la
  // selezione se il conto scelto non appartiene allo scope corrente.
  const store = useScopedStore();

  // Inizializzazione lazy: leggo la preferenza da localStorage solo lato client.
  const [selectedAccountId, setSelectedAccountIdState] = React.useState<
    string | null
  >(null);

  // Hydration: al mount leggo la scelta dell'ultima sessione.
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        setSelectedAccountIdState(null);
      } else if (raw === "__total__") {
        setSelectedAccountIdState(null);
      } else {
        setSelectedAccountIdState(raw);
      }
    } catch {
      setSelectedAccountIdState(null);
    }
  }, []);

  // Auto-correzione: se il conto selezionato non esiste più (es. è stato
  // eliminato in un'altra tab), fallback a "complessivo" silenziosamente.
  React.useEffect(() => {
    if (
      selectedAccountId !== null &&
      store.ready &&
      store.accounts.length > 0 &&
      !store.accounts.find((a) => a.id === selectedAccountId)
    ) {
      setSelectedAccountIdState(null);
    }
  }, [selectedAccountId, store.ready, store.accounts]);

  const setSelectedAccountId = React.useCallback((id: string | null) => {
    setSelectedAccountIdState(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, id ?? "__total__");
    } catch {
      // localStorage può fallire in incognito o su iOS; non è bloccante.
    }
  }, []);

  const selectedAccount = React.useMemo(() => {
    if (selectedAccountId === null) return null;
    return store.accounts.find((a) => a.id === selectedAccountId) ?? null;
  }, [selectedAccountId, store.accounts]);

  const selectedLabel = selectedAccount?.name ?? t("accounts.overall");

  // Theming dinamico: quando il conto selezionato cambia, applichiamo le CSS
  // vars al :root. Per il "Complessivo" rimuoviamo le sovrascritture inline,
  // così prevale il default definito in globals.css (indaco neutro).
  // ⚠️ Dipende ANCHE dal tema: le variabili di `globals.css` sono definite due
  // volte (chiaro e scuro) con contrasti diversi, quindi vanno ricalcolate
  // quando si passa dall'uno all'altro. Senza, chi cambiava tema restava con
  // le tinte dell'altro — sfondo quasi bianco su pagina scura.
  const { resolved } = useTheme();

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (!selectedAccount) {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
      root.style.removeProperty("--ring");
      root.style.removeProperty("--accent");
      root.style.removeProperty("--accent-foreground");
      return;
    }
    const theme = deriveAccountTheme(selectedAccount.color, resolved === "dark");
    root.style.setProperty("--primary", theme.primary);
    root.style.setProperty("--primary-foreground", theme.primaryForeground);
    root.style.setProperty("--ring", theme.ring);
    root.style.setProperty("--accent", theme.accent);
    root.style.setProperty("--accent-foreground", theme.accentForeground);
  }, [selectedAccount, resolved]);

  const value: AccountContextValue = {
    selectedAccountId,
    selectedAccount,
    selectedLabel,
    accounts: store.accounts,
    setSelectedAccountId,
  };

  return (
    <AccountContext.Provider value={value}>{children}</AccountContext.Provider>
  );
}

export function useAccount() {
  const ctx = React.useContext(AccountContext);
  if (!ctx)
    throw new Error("useAccount deve essere usato dentro <AccountProvider>");
  return ctx;
}
