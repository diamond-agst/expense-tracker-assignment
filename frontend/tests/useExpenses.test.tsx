import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useExpenses } from "@/hooks/useExpenses";
import { deferred, exp, jsonResponse, mockFetch } from "./helpers";

describe("useExpenses", () => {
  it("never shows data of the previous account when responses arrive out of order", async () => {
    const slowAccount1 = deferred<Response>();
    const fastAccount2 = deferred<Response>();
    mockFetch((_url, init) => {
      const id = (init.headers as Record<string, string>)["X-Account-Id"];
      return id === "1" ? slowAccount1.promise : fastAccount2.promise;
    });

    const { result, rerender } = renderHook(({ id }) => useExpenses(id), {
      initialProps: { id: 1 },
    });
    rerender({ id: 2 }); // пользователь быстро переключился на аккаунт 2

    fastAccount2.resolve(jsonResponse([exp(4, 2, "Account2 vendor")]));
    await waitFor(() => expect(result.current.state?.status).toBe("ready"));
    expect(result.current.state?.expenses.map((e) => e.vendor)).toEqual(["Account2 vendor"]);

    // Ответ для аккаунта 1 приходит ПОЗЖЕ — он не должен попасть на экран.
    await act(async () => {
      slowAccount1.resolve(jsonResponse([exp(1, 1, "Account1 vendor")]));
    });
    expect(result.current.state?.expenses.map((e) => e.vendor)).toEqual(["Account2 vendor"]);
  });

  it("aborts the request of the previous account", async () => {
    const signals: AbortSignal[] = [];
    mockFetch((_url, init) => {
      signals.push(init.signal as AbortSignal);
      return new Promise(() => {});
    });
    const { rerender } = renderHook(({ id }) => useExpenses(id), { initialProps: { id: 1 } });
    rerender({ id: 2 });
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
  });

  it("shows loading (not old rows) right after switching account", async () => {
    mockFetch((_url, init) => {
      const id = (init.headers as Record<string, string>)["X-Account-Id"];
      return id === "1" ? Promise.resolve(jsonResponse([exp(1, 1, "A1")])) : new Promise(() => {});
    });
    const { result, rerender } = renderHook(({ id }) => useExpenses(id), {
      initialProps: { id: 1 },
    });
    await waitFor(() => expect(result.current.state?.status).toBe("ready"));
    rerender({ id: 2 });
    expect(result.current.state?.status).toBe("loading");
    expect(result.current.state?.expenses).toEqual([]);
  });

  it("removes a row immediately and restores it in place when DELETE fails", async () => {
    const deleteResponse = deferred<Response>();
    const rows = [exp(3, 1, "C", "2026-11-15"), exp(2, 1, "B", "2026-11-10"), exp(1, 1, "A")];
    mockFetch((_url, init) =>
      init.method === "DELETE" ? deleteResponse.promise : Promise.resolve(jsonResponse(rows)),
    );
    const { result } = renderHook(() => useExpenses(1));
    await waitFor(() => expect(result.current.state?.status).toBe("ready"));

    let removal!: Promise<void>;
    act(() => {
      removal = result.current.remove(2);
    });
    // API ещё не ответил, а строки «B» уже нет.
    expect(result.current.state?.expenses.map((e) => e.vendor)).toEqual(["C", "A"]);

    await act(async () => {
      deleteResponse.resolve(jsonResponse({ detail: "boom" }, 500));
      await removal;
    });
    expect(result.current.state?.expenses.map((e) => e.vendor)).toEqual(["C", "B", "A"]);
    expect(result.current.state?.actionError).toContain("boom");
  });

  it("keeps the row removed when DELETE succeeds", async () => {
    mockFetch((_url, init) =>
      Promise.resolve(
        init.method === "DELETE" ? jsonResponse(null, 204) : jsonResponse([exp(1, 1, "A")]),
      ),
    );
    const { result } = renderHook(() => useExpenses(1));
    await waitFor(() => expect(result.current.state?.status).toBe("ready"));
    await act(async () => {
      await result.current.remove(1);
    });
    expect(result.current.state?.expenses).toEqual([]);
    expect(result.current.state?.actionError).toBeNull();
  });
});
