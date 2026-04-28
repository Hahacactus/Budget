// =============================================================================
// PALETTE CHART
// =============================================================================
// I chart usano colori statici per le serie + colori derivati dalle CSS vars
// del tema per assi/griglie/tooltip così cambiano automaticamente in dark.
//
// CHART_COLORS è LIGHT-MODE: viene usato come fallback/import classico nei
// charts. Per i chart che devono adattarsi al tema c'è useChartTheme()
// (theme-aware via useTheme).

export const CHART_COLORS = {
  income: "hsl(152 50% 45%)",
  incomeSoft: "hsl(152 60% 80%)",
  expense: "hsl(4 72% 60%)",
  expenseSoft: "hsl(4 72% 85%)",
  primary: "hsl(222 47% 50%)",
  axis: "hsl(220 14% 64%)",
  grid: "hsl(220 18% 92%)",
  warn: "hsl(36 85% 55%)",
};

/** Colori chart che funzionano in entrambi i temi: usano CSS variables così
 *  Recharts li ridipinge quando l'utente cambia tema (re-render del componente
 *  che li consuma). I tooltip e gli sfondi puntano alle vars già definite
 *  in globals.css, quindi automaticamente "dark-aware". */
export const CHART_COLORS_THEMED = {
  income: "hsl(var(--income))",
  incomeSoft: "hsl(var(--income-soft))",
  expense: "hsl(var(--expense))",
  expenseSoft: "hsl(var(--expense-soft))",
  primary: "hsl(var(--primary))",
  axis: "hsl(var(--muted-foreground))",
  grid: "hsl(var(--border))",
  warn: "hsl(var(--warn))",
  popover: "hsl(var(--popover))",
  popoverFg: "hsl(var(--popover-foreground))",
  border: "hsl(var(--border))",
  cursor: "hsl(var(--muted))",
};

export const CATEGORY_PALETTE = [
  "#3B82F6",
  "#8B5CF6",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#06B6D4",
  "#EC4899",
  "#14B8A6",
  "#A855F7",
  "#F97316",
  "#22C55E",
  "#0EA5E9",
];

export function pickColor(seed: string, fallback?: string) {
  if (fallback) return fallback;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return CATEGORY_PALETTE[Math.abs(h) % CATEGORY_PALETTE.length];
}
