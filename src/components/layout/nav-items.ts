import {
  LayoutDashboard,
  ListChecks,
  ScanLine,
  PieChart,
  FolderKanban,
  Store,
  Wallet,
  Landmark,
  Upload,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  short?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, short: "Home" },
  { href: "/transactions", label: "Movimenti", icon: ListChecks, short: "Movim." },
  { href: "/scan", label: "Scansiona", icon: ScanLine, short: "Scan" },
  { href: "/reports", label: "Report", icon: PieChart, short: "Report" },
  { href: "/budget", label: "Budget", icon: Wallet, short: "Budget" },
  { href: "/accounts", label: "Conti", icon: Landmark, short: "Conti" },
  { href: "/categories", label: "Categorie", icon: FolderKanban, short: "Cat." },
  { href: "/vendors", label: "Fornitori", icon: Store, short: "Forn." },
  { href: "/import", label: "Importa", icon: Upload, short: "Imp." },
  { href: "/settings", label: "Impostazioni", icon: Settings, short: "Impost." },
];
