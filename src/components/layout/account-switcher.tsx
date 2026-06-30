"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import Link from "next/link";
import { Check, ChevronDown, Layers, Settings } from "lucide-react";
import { cn, formatMoney } from "@/lib/utils";
import { useAccount } from "@/lib/account-context";
import { useT } from "@/lib/i18n/locale-context";

interface AccountSwitcherProps {
  /** Compact = pill che si adatta a topbar mobile. Default = trigger rettangolare. */
  variant?: "default" | "compact";
  className?: string;
}

export function AccountSwitcher({
  variant = "default",
  className,
}: AccountSwitcherProps) {
  const { selectedAccount, accounts, setSelectedAccountId, selectedLabel } =
    useAccount();
  const t = useT();

  const dotColor = selectedAccount?.color ?? "hsl(var(--muted-foreground))";

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-2 border border-border/70 bg-card text-foreground shadow-soft",
            "hover:bg-secondary/60 transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background",
            variant === "compact"
              ? "rounded-full px-2.5 py-1.5 text-xs"
              : "rounded-xl px-3 py-2 text-sm",
            className
          )}
          aria-label={t("accsw.activeAria", { label: selectedLabel })}
        >
          {selectedAccount ? (
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ background: dotColor }}
            />
          ) : (
            <Layers className="h-3.5 w-3.5 text-muted-foreground" />
          )}
          <span
            className={cn(
              "font-medium truncate",
              variant === "compact" ? "max-w-[72px]" : "max-w-[140px]"
            )}
          >
            {selectedLabel}
          </span>
          <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className={cn(
            "z-50 w-64 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-soft-lg",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          )}
        >
          <div className="px-2 pt-2 pb-1">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              {t("accsw.viewing")}
            </p>
          </div>

          <Popover.Close asChild>
            <button
              type="button"
              onClick={() => setSelectedAccountId(null)}
              className={cn(
                "w-full flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-left",
                "hover:bg-accent hover:text-accent-foreground transition-colors",
                "focus:outline-none focus:bg-accent focus:text-accent-foreground"
              )}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary text-muted-foreground">
                <Layers className="h-3.5 w-3.5" />
              </span>
              <span className="flex-1">
                <span className="block font-medium">
                  {t("accounts.overall")}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {t("accsw.allAggregated")}
                </span>
              </span>
              {selectedAccount === null ? (
                <Check className="h-4 w-4 text-primary" />
              ) : null}
            </button>
          </Popover.Close>

          {accounts.length > 0 ? (
            <div className="my-1 -mx-1 h-px bg-border" />
          ) : null}

          {accounts.map((a) => {
            const active = selectedAccount?.id === a.id;
            return (
              <Popover.Close key={a.id} asChild>
                <button
                  type="button"
                  onClick={() => setSelectedAccountId(a.id)}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-left",
                    "hover:bg-accent hover:text-accent-foreground transition-colors",
                    "focus:outline-none focus:bg-accent focus:text-accent-foreground"
                  )}
                >
                  <span
                    className="h-7 w-7 rounded-md shrink-0"
                    style={{ background: a.color }}
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium truncate">{a.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t("accounts.startingBalanceShort", {
                        x: formatMoney(a.initialBalance),
                      })}
                    </span>
                  </span>
                  {active ? <Check className="h-4 w-4 text-primary" /> : null}
                </button>
              </Popover.Close>
            );
          })}

          <div className="my-1 -mx-1 h-px bg-border" />
          <Popover.Close asChild>
            <Link
              href="/accounts"
              className={cn(
                "w-full flex items-center gap-3 rounded-lg px-2 py-2 text-sm",
                "text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
              )}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-secondary">
                <Settings className="h-3.5 w-3.5" />
              </span>
              <span>{t("settings.manageAccounts")}</span>
            </Link>
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
