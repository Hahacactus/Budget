import { v4 as uuid } from "uuid";
import type { Category } from "./types";

const now = () => new Date().toISOString();

export const SEED_CATEGORIES: Category[] = [
  // Income
  { id: uuid(), name: "Stipendio", kind: "income", color: "#10b981", createdAt: now() },
  { id: uuid(), name: "Bonus", kind: "income", color: "#22c55e", createdAt: now() },
  { id: uuid(), name: "Rimborsi", kind: "income", color: "#34d399", createdAt: now() },
  { id: uuid(), name: "Investimenti", kind: "income", color: "#06b6d4", createdAt: now() },
  // Expense
  { id: uuid(), name: "Spesa alimentare", kind: "expense", color: "#ef4444", createdAt: now() },
  { id: uuid(), name: "Affitto / Mutuo", kind: "expense", color: "#f97316", createdAt: now() },
  { id: uuid(), name: "Bollette", kind: "expense", color: "#eab308", createdAt: now() },
  { id: uuid(), name: "Trasporti", kind: "expense", color: "#a855f7", createdAt: now() },
  { id: uuid(), name: "Salute", kind: "expense", color: "#ec4899", createdAt: now() },
  { id: uuid(), name: "Tempo libero", kind: "expense", color: "#3b82f6", createdAt: now() },
  { id: uuid(), name: "Famiglia & Figli", kind: "expense", color: "#14b8a6", createdAt: now() },
  { id: uuid(), name: "Casa & Manutenzione", kind: "expense", color: "#8b5cf6", createdAt: now() },
];
