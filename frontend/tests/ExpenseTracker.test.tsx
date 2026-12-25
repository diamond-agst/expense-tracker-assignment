import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExpenseTracker } from "@/components/ExpenseTracker";
import { deferred, exp, jsonResponse, mockFetch, renderWithAntd } from "./helpers";

// Лёгкая замена next/navigation: адрес хранится в переменной, как history в браузере.
let search = "";
const push = vi.fn((url: string) => {
  search = url.split("?")[1] ?? "";
});
const replace = vi.fn((url: string) => {
  search = url.split("?")[1] ?? "";
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => new URLSearchParams(search),
}));

const accounts = [
  { id: 1, name: "Oak Street LLC" },
  { id: 2, name: "Riverside Homes LLC" },
];

function backend() {
  return mockFetch((url, init) => {
    if (url === "/api/accounts") return Promise.resolve(jsonResponse(accounts));
    const id = (init.headers as Record<string, string>)["X-Account-Id"];
    return Promise.resolve(
      jsonResponse(id === "1" ? [exp(1, 1, "Acme Plumbing")] : [exp(4, 2, "SafeHome")]),
    );
  });
}

describe("ExpenseTracker URL handling", () => {
  beforeEach(() => {
    search = "";
    push.mockClear();
    replace.mockClear();
  });

  it("opens the account from the URL", async () => {
    search = "account=2";
    backend();
    renderWithAntd(<ExpenseTracker />);
    expect(await screen.findByText("SafeHome")).toBeInTheDocument();
    expect(screen.queryByText("Acme Plumbing")).not.toBeInTheDocument();
    // antd Select показывает выбранный аккаунт рядом с combobox.
    expect(screen.getByLabelText("Account").closest(".ant-select")).toHaveTextContent(
      "Riverside Homes LLC",
    );
  });

  it("redirects to the first account when no account is in the URL", async () => {
    backend();
    renderWithAntd(<ExpenseTracker />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/?account=1"));
  });

  it("shows a clear message for a non-existent account and loads no expenses", async () => {
    search = "account=99";
    const fetchMock = backend();
    renderWithAntd(<ExpenseTracker />);
    expect(await screen.findByText("Account not found")).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/expenses")).toHaveLength(0);
  });

  it("treats a non-numeric account as not found", async () => {
    search = "account=abc";
    backend();
    renderWithAntd(<ExpenseTracker />);
    expect(await screen.findByText("Account not found")).toBeInTheDocument();
  });

  it("writes the selected account to the URL via history push", async () => {
    search = "account=1";
    backend();
    const user = userEvent.setup();
    renderWithAntd(<ExpenseTracker />);
    await screen.findByText("Acme Plumbing");
    // antd Select: открыть список и кликнуть по пункту (у пункта title = название аккаунта).
    await user.click(screen.getByLabelText("Account"));
    await user.click(await screen.findByTitle("Riverside Homes LLC"));
    expect(push).toHaveBeenCalledWith("/?account=2");
  });

  it("never shows rows of the previous account after switching", async () => {
    search = "account=1";
    mockFetch((url, init) => {
      if (url === "/api/accounts") return Promise.resolve(jsonResponse(accounts));
      const id = (init.headers as Record<string, string>)["X-Account-Id"];
      // Аккаунт 2 отвечает долго: в это время на экране не должно быть строк аккаунта 1.
      return id === "1" ? Promise.resolve(jsonResponse([exp(1, 1, "Acme Plumbing")])) : new Promise(() => {});
    });
    const view = renderWithAntd(<ExpenseTracker />);
    await screen.findByText("Acme Plumbing");

    search = "account=2"; // пользователь переключил аккаунт
    view.rerender(<ExpenseTracker />);
    expect(screen.queryByText("Acme Plumbing")).not.toBeInTheDocument();
    expect(await screen.findByText(/Loading expenses/)).toBeInTheDocument();
  });

  it("does not add a late created expense of the previous account to the new one", async () => {
    search = "account=1";
    const lateCreate = deferred<Response>();
    const fetchMock = mockFetch((url, init) => {
      if (url === "/api/accounts") return Promise.resolve(jsonResponse(accounts));
      if (init.method === "POST") return lateCreate.promise;
      const id = (init.headers as Record<string, string>)["X-Account-Id"];
      return Promise.resolve(
        jsonResponse(id === "1" ? [exp(1, 1, "Acme Plumbing")] : [exp(4, 2, "SafeHome")]),
      );
    });
    const user = userEvent.setup();
    const view = renderWithAntd(<ExpenseTracker />);
    await screen.findByText("Acme Plumbing");

    await user.type(screen.getByLabelText(/date/i), "2026-12-10");
    await user.type(screen.getByLabelText(/vendor/i), "Late vendor");
    await user.type(screen.getByLabelText(/amount/i), "5");
    await user.click(screen.getByRole("button", { name: /add expense/i }));

    search = "account=2"; // переключились, пока POST для аккаунта 1 ещё в пути
    view.rerender(<ExpenseTracker />);
    await screen.findByText("SafeHome");

    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
    lateCreate.resolve(jsonResponse(exp(9, 1, "Late vendor", "2026-12-10"), 201));
    // Ждём, не появится ли строка (findByText опрашивает DOM до таймаута).
    await screen.findByText("Late vendor", {}, { timeout: 300 }).catch(() => null);
    expect(screen.queryByText("Late vendor")).not.toBeInTheDocument();
  });

  it("shows an error state with retry when expenses fail to load", async () => {
    search = "account=1";
    mockFetch((url) =>
      Promise.resolve(
        url === "/api/accounts" ? jsonResponse(accounts) : jsonResponse({ detail: "db down" }, 500),
      ),
    );
    renderWithAntd(<ExpenseTracker />);
    expect(await screen.findByText("Could not load expenses")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    search = "account=1";
    mockFetch((url) =>
      Promise.resolve(jsonResponse(url === "/api/accounts" ? accounts : [])),
    );
    renderWithAntd(<ExpenseTracker />);
    expect(await screen.findByText(/No expenses yet/)).toBeInTheDocument();
  });
});
