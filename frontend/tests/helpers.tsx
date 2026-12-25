import { render } from "@testing-library/react";
import { ConfigProvider } from "antd";
import type { ReactElement, ReactNode } from "react";
import { vi } from "vitest";
import { theme } from "@/lib/theme";

// wrapper (а не обёртка вокруг ui), чтобы rerender() не пересоздавал всё дерево.
export function renderWithAntd(ui: ReactElement) {
  return render(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <ConfigProvider theme={theme}>{children}</ConfigProvider>
    ),
  });
}

/** Промис, который завершаем вручную: так тест управляет порядком ответов. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function mockFetch(handler: (url: string, init: RequestInit) => Promise<Response>) {
  const fn = vi.fn((url: string, init: RequestInit = {}) => handler(url, init));
  vi.stubGlobal("fetch", fn);
  return fn;
}

export const exp = (id: number, accountId: number, vendor: string, date = "2026-11-01") => ({
  id,
  account_id: accountId,
  date,
  vendor,
  amount: "10.00",
  note: null,
});
