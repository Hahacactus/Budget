"use client";

import * as React from "react";
import { Loader2, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toaster";
import { useT } from "@/lib/i18n/locale-context";
import { cn, formatMoney, formatDate } from "@/lib/utils";
import { fetchGroupSharedData, type GroupSharedData } from "@/lib/groups/shared-data";

/** Vista combinata (sola lettura): conti e movimenti che gli ALTRI membri hanno
 *  condiviso col gruppo, con l'etichetta di chi è. */
export function GroupView({ groupId }: { groupId: string }) {
  const t = useT();
  const toast = useToast();
  const [data, setData] = React.useState<GroupSharedData | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchGroupSharedData(groupId)
      .then((d) => alive && setData(d))
      .catch((e) =>
        toast.error(t("family.loadError"), String((e as Error)?.message ?? e))
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [groupId, t, toast]);

  const catById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const c of data?.categories ?? []) m.set(c.id, c.name);
    return m;
  }, [data]);
  const venById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const v of data?.vendors ?? []) m.set(v.id, v.name);
    return m;
  }, [data]);

  const shortOwner = (label: string) => label.split("@")[0];

  const isEmpty =
    !!data &&
    data.accounts.length === 0 &&
    data.transactions.length === 0 &&
    data.portfolios.length === 0;

  return (
    <Card>
      <CardContent className="p-5 md:p-6">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">{t("family.groupViewTitle")}</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("family.groupViewDesc")}
        </p>

        {loading ? (
          <div className="mt-4 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : isEmpty ? (
          <p className="mt-4 text-sm text-muted-foreground">
            {t("family.groupViewEmpty")}
          </p>
        ) : (
          <>
            {/* Conti condivisi */}
            {data!.accounts.length > 0 ? (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("family.sharedAccounts")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {data!.accounts.map((s) => (
                    <span
                      key={s.account.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-2.5 py-1 text-xs"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: s.account.color }}
                      />
                      <span className="font-medium">{s.account.name}</span>
                      <span className="text-muted-foreground">
                        · {shortOwner(s.ownerLabel)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Portafogli condivisi */}
            {data!.portfolios.length > 0 ? (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("family.sharedPortfolios")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {data!.portfolios.map((s) => (
                    <span
                      key={s.portfolio.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-2.5 py-1 text-xs"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: s.portfolio.color ?? "var(--primary)" }}
                      />
                      <span className="font-medium">{s.portfolio.name}</span>
                      <span className="text-muted-foreground">
                        · {shortOwner(s.ownerLabel)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Movimenti condivisi (recenti) */}
            {data!.transactions.length > 0 ? (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {t("family.sharedMovements")}
                </p>
                <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                  {data!.transactions.slice(0, 60).map((s) => (
                    <li
                      key={s.tx.id}
                      className="flex items-center gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {(s.tx.vendorId && venById.get(s.tx.vendorId)) ||
                            s.tx.vendor ||
                            (s.tx.categoryId && catById.get(s.tx.categoryId)) ||
                            t("family.movement")}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span>{formatDate(s.tx.date)}</span>
                          {s.tx.categoryId && catById.get(s.tx.categoryId) ? (
                            <span className="truncate">
                              · {catById.get(s.tx.categoryId)}
                            </span>
                          ) : null}
                          <Badge variant="outline" className="ml-1 text-[10px]">
                            {shortOwner(s.ownerLabel)}
                          </Badge>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "font-numeric text-sm font-semibold tabular-nums",
                          s.tx.kind === "income" ? "text-income" : "text-expense"
                        )}
                      >
                        {s.tx.kind === "income" ? "+" : "−"}
                        {formatMoney(s.tx.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
