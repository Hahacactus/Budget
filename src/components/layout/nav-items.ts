import {
  LayoutDashboard,
  ListChecks,
  ScanLine,
  PieChart,
  FolderKanban,
  Store,
  Wallet,
  Landmark,
  LineChart,
  Upload,
  Users,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { INVESTMENTS_ENABLED } from "@/lib/features";

export interface NavItem {
  href: string;
  /** Chiave di traduzione (vedi i18n/dictionaries). `label` resta il fallback IT. */
  key: string;
  label: string;
  icon: LucideIcon;
  short?: string;
}

/** Una voce di nav è "attiva" per questo pathname? Stessa regola OVUNQUE
 *  (sidebar, drawer, topbar, pallini "mai visitato"): match esatto, oppure
 *  prefisso per le rotte non-root — copre anche il trailing slash della build
 *  nativa (es. "/accounts/"). */
export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/" && pathname.startsWith(href));
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", key: "nav.dashboard", label: "Dashboard", icon: LayoutDashboard, short: "Home" },
  { href: "/transactions", key: "nav.transactions", label: "Movimenti", icon: ListChecks, short: "Movim." },
  { href: "/scan", key: "nav.scan", label: "Scansiona", icon: ScanLine, short: "Scan" },
  { href: "/reports", key: "nav.reports", label: "Report", icon: PieChart, short: "Report" },
  { href: "/budget", key: "nav.budget", label: "Budget", icon: Wallet, short: "Budget" },
  { href: "/investments", key: "nav.investments", label: "Investimenti", icon: LineChart, short: "Invest." },
  { href: "/accounts", key: "nav.accounts", label: "Conti", icon: Landmark, short: "Conti" },
  { href: "/categories", key: "nav.categories", label: "Categorie", icon: FolderKanban, short: "Cat." },
  { href: "/vendors", key: "nav.vendors", label: "Fornitori", icon: Store, short: "Forn." },
  { href: "/sharing", key: "nav.sharing", label: "Condivisione", icon: Users, short: "Cond." },
  { href: "/import", key: "nav.import", label: "Importa", icon: Upload, short: "Imp." },
  { href: "/settings", key: "nav.settings", label: "Impostazioni", icon: Settings, short: "Impost." },
].filter((i) => INVESTMENTS_ENABLED || i.href !== "/investments");
