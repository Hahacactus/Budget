import Link from "next/link";
import { cn, formatMoney, formatPct } from "@/lib/utils";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n/locale-context";

interface StatCardProps {
  label: string;
  value: number;
  hint?: string;
  tone?: "default" | "income" | "expense" | "neutral";
  icon?: LucideIcon;
  /** goodWhenPositive: false per le metriche in cui CRESCERE è un male (es.
   *  spese): il badge +X% esce rosso, −X% verde. Default true (entrate/saldo). */
  trend?: { delta: number; suffix?: string; goodWhenPositive?: boolean };
  /** Se presente, la card diventa un link cliccabile (es. al report giusto)
   *  con affordance "Vedi report →". */
  href?: string;
}

const TONE_BG: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "bg-card",
  income: "bg-card",
  expense: "bg-card",
  neutral: "bg-card",
};

const ICON_TONE: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "bg-accent text-accent-foreground",
  income: "bg-income-soft text-income-foreground",
  expense: "bg-expense-soft text-expense-foreground",
  neutral: "bg-secondary text-secondary-foreground",
};

const VALUE_TONE: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "text-foreground",
  income: "text-income-foreground",
  expense: "text-expense-foreground",
  neutral: "text-foreground",
};

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  icon: Icon,
  trend,
  href,
}: StatCardProps) {
  const t = useT();
  const className = cn(
    "block rounded-2xl border border-border/60 p-5 shadow-soft transition-[transform,box-shadow,border-color] duration-200 ease-spring-soft hover:-translate-y-0.5 hover:shadow-soft-lg",
    TONE_BG[tone],
    href && "cursor-pointer hover:border-primary/50"
  );

  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p
            className={cn(
              "mt-2 font-numeric text-2xl md:text-3xl font-semibold tracking-tight",
              VALUE_TONE[tone]
            )}
          >
            {formatMoney(value)}
          </p>
          {hint ? (
            <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
          ) : null}
        </div>
        {Icon ? (
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl shadow-inset",
              ICON_TONE[tone]
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={2} />
          </div>
        ) : null}
      </div>
      {trend ? (
        <div className="mt-3 flex items-center gap-1.5 text-xs">
          <span
            className={cn(
              "rounded-full px-2 py-0.5 font-medium",
              // Verde = buono, non "verde = positivo": per le spese crescere
              // è un male, quindi il segno buono è quello negativo.
              (trend.goodWhenPositive ?? true) === trend.delta >= 0
                ? "bg-income-soft text-income-foreground"
                : "bg-expense-soft text-expense-foreground"
            )}
          >
            {trend.delta >= 0 ? "+" : ""}
            {formatPct(trend.delta)}%
          </span>
          <span className="text-muted-foreground">
            {trend.suffix ?? t("common.vsLastMonth")}
          </span>
        </div>
      ) : null}
      {href ? (
        <div className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">
          {t("common.seeReport")}
          <ChevronRight className="h-3.5 w-3.5" />
        </div>
      ) : null}
    </>
  );

  return href ? (
    <Link
      href={href}
      className={className}
      aria-label={t("dashboard.seeReportAria", { label })}
    >
      {inner}
    </Link>
  ) : (
    <div className={className}>{inner}</div>
  );
}
