// Calm fintech palette — pastel greens for income, soft coral for expense, neutrals for the rest.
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
