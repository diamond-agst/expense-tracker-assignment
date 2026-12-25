import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExpenseTracker } from "@/components/ExpenseTracker";
import { exp, jsonResponse, mockFetch, renderWithMantine } from "./helpers";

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
    renderWithMantine(<ExpenseTracker />);
    expect(await screen.findByText("SafeHome")).toBeInTheDocument();
    expect(screen.queryByText("Acme Plumbing")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Account")).toHaveValue("2");
  });

  it("redirects to the first account when no account is in the URL", async () => {
    backend();
    renderWithMantine(<ExpenseTracker />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/?account=1"));
  });

  it("shows a clear message for a non-existent account and loads no expenses", async () => {
    search = "account=99";
    const fetchMock = backend();
    renderWithMantine(<ExpenseTracker />);
    expect(await screen.findByText("Account not found")).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/expenses")).toHaveLength(0);
  });

  it("treats a non-numeric account as not found", async () => {
    search = "account=abc";
    backend();
    renderWithMantine(<ExpenseTracker />);
    expect(await screen.findByText("Account not found")).toBeInTheDocument();
  });

  it("writes the selected account to the URL via history push", async () => {
    search = "account=1";
    backend();
    const user = userEvent.setup();
    renderWithMantine(<ExpenseTracker />);
    await screen.findByText("Acme Plumbing");
    await user.selectOptions(screen.getByLabelText("Account"), "2");
    expect(push).toHaveBeenCalledWith("/?account=2");
  });

  it("shows an error state with retry when expenses fail to load", async () => {
    search = "account=1";
    mockFetch((url) =>
      Promise.resolve(
        url === "/api/accounts" ? jsonResponse(accounts) : jsonResponse({ detail: "db down" }, 500),
      ),
    );
    renderWithMantine(<ExpenseTracker />);
    expect(await screen.findByText("Could not load expenses")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    search = "account=1";
    mockFetch((url) =>
      Promise.resolve(jsonResponse(url === "/api/accounts" ? accounts : [])),
    );
    renderWithMantine(<ExpenseTracker />);
    expect(await screen.findByText(/No expenses yet/)).toBeInTheDocument();
  });
});
