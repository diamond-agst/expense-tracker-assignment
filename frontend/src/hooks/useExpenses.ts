"use client";

import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { sortExpenses } from "@/lib/format";
import type { Expense, ExpenseInput } from "@/lib/types";

type Status = "loading" | "ready" | "error";

/**
 * Расходы одного аккаунта: загрузка, создание и удаление.
 * Компонент с этим хуком рендерится с key={accountId}: при смене аккаунта React создаёт
 * его заново, поэтому строки и запоздалые ответы старого аккаунта не попадают на экран.
 */
export function useExpenses(accountId: number) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0); // +1 = загрузить список заново

  useEffect(() => {
    // AbortController отменяет запрос, если аккаунт сменился или компонент исчез.
    const controller = new AbortController();
    setStatus("loading");

    api
      .listExpenses(accountId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return; // запоздалый ответ игнорируем
        setExpenses(data);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(error instanceof ApiError ? error.message : "Failed to load expenses.");
        setStatus("error");
      });

    return () => controller.abort();
  }, [accountId, reloadCount]);

  // Ошибку не ловим: форма сама покажет её у полей и сохранит введённые данные.
  async function create(input: ExpenseInput) {
    const created = await api.createExpense(accountId, input);
    setExpenses((prev) => sortExpenses([...prev, created])); // новая строка без перезагрузки
  }

  async function remove(expense: Expense) {
    if (!expenses.some((e) => e.id === expense.id)) return; // строка уже удаляется

    // Optimistic update: убираем строку сразу, не дожидаясь ответа API.
    setExpenses((prev) => prev.filter((e) => e.id !== expense.id));
    setDeleteError(null);
    try {
      await api.deleteExpense(accountId, expense.id);
    } catch (error) {
      // Откат: возвращаем строку, сортировка ставит её на прежнее место.
      setExpenses((prev) => sortExpenses([...prev.filter((e) => e.id !== expense.id), expense]));
      const message = error instanceof ApiError ? error.message : "Failed to delete the expense.";
      setDeleteError(`Could not delete "${expense.vendor}": ${message}`);
    }
  }

  function reload() {
    setLoadError(null);
    setReloadCount((count) => count + 1);
  }

  return { expenses, status, loadError, deleteError, create, remove, reload };
}
