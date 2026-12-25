import type { Expense } from "./types";

/** "1250.00" -> "$1,250.00". Работаем со строкой, без float. */
export function formatUsd(amount: string): string {
  const [integer, fraction = "00"] = amount.split(".");
  return `$${integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction.padEnd(2, "0")}`;
}

/** Тот же порядок, что и в API: новые сверху, при равных датах — больший id выше. */
export function sortExpenses(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}
