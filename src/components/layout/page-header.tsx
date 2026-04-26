import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  /** Slot dedicato all'AccountSwitcher: si posiziona in alto a destra,
   *  visibile su desktop. Su mobile c'è già nella Topbar. */
  accountSwitcher?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  actions,
  accountSwitcher,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn("mb-6", className)}>
      {accountSwitcher ? (
        // Su desktop: in cima a destra. Su mobile: nascosto (già in Topbar).
        <div className="hidden md:flex justify-end mb-3">{accountSwitcher}</div>
      ) : null}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            {title}
          </h1>
          {description ? (
            <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
