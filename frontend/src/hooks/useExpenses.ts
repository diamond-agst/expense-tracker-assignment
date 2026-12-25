"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { sortExpenses } from "@/lib/format";
import type { Expense, ExpenseInput } from "@/lib/types";

type State = {
  accountId: number; // для какого аккаунта получены эти данные
  status: "loading" | "ready" | "error";
  expenses: Expense[];
  error: string | null;
  actionError: string | null; // ошибка удаления
};

const loadingFor = (accountId: number): State => ({
  accountId,
  status: "loading",
  expenses: [],
  error: null,
  actionError: null,
});

export type CreateResult = { ok: true } | { ok: false; error: ApiError };

export function useExpenses(accountId: number | null) {
  const [state, setState] = useState<State | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (accountId === null) return;
    // AbortController отменяет запрос предыдущего аккаунта, если пользователь уже переключился.
    const controller = new AbortController();
    setState(loadingFor(accountId));

    api
      .listExpenses(accountId, controller.signal)
      .then((expenses) => {
        if (controller.signal.aborted) return; // поздний ответ чужого аккаунта игнорируем
        setState({ ...loadingFor(accountId), status: "ready", expenses });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof ApiError ? error.message : "Failed to load expenses.";
        setState({ ...loadingFor(accountId), status: "error", error: message });
      });

    return () => controller.abort();
  }, [accountId, reloadKey]);

  // Вторая защита: данные показываем, только если они принадлежат выбранному аккаунту.
  const current: State | null =
    accountId === null ? null : state?.accountId === accountId ? state : loadingFor(accountId);

  const create = useCallback(
    async (input: ExpenseInput): Promise<CreateResult> => {
      if (accountId === null) throw new Error("No account selected");
      try {
        const created = await api.createExpense(accountId, input);
        setState((prev) =>
          prev && prev.accountId === accountId
            ? { ...prev, expenses: sortExpenses([...prev.expenses, created]) }
            : prev,
        );
        return { ok: true };
      } catch (error) {
        const apiError =
          error instanceof ApiError ? error : new ApiError(0, "Failed to save the expense.");
        return { ok: false, error: apiError };
      }
    },
    [accountId],
  );

  const remove = useCallback(
    async (id: number) => {
      const before = stateRef.current;
      if (accountId === null || !before || before.accountId !== accountId) return;
      const removed = before.expenses.find((e) => e.id === id);
      if (!removed) return;

      // Optimistic: строка исчезает сразу.
      setState({ ...before, expenses: before.expenses.filter((e) => e.id !== id), actionError: null });
      try {
        await api.deleteExpense(accountId, id);
      } catch (error) {
        const message = error instanceof ApiError ? error.message : "Failed to delete the expense.";
        // Rollback: возвращаем строку на место (порядок восстанавливает сортировка).
        setState((prev) =>
          prev && prev.accountId === accountId && !prev.expenses.some((e) => e.id === id)
            ? {
                ...prev,
                expenses: sortExpenses([...prev.expenses, removed]),
                actionError: `Could not delete "${removed.vendor}": ${message}`,
              }
            : prev,
        );
      }
    },
    [accountId],
  );

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { state: current, create, remove, reload };
}
