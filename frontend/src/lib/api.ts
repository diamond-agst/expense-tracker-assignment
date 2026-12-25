import type { Account, Expense, ExpenseInput } from "./types";

/** Ошибка API. Для 422 в fieldErrors лежат сообщения по полям формы. */
export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type RequestOptions = {
  accountId?: number;
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.accountId !== undefined) headers["X-Account-Id"] = String(options.accountId);
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }

  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function toApiError(response: Response): Promise<ApiError> {
  let detail: unknown;
  try {
    detail = (await response.json()).detail;
  } catch {
    detail = undefined;
  }

  if (response.status === 422 && Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const item of detail as { loc: (string | number)[]; msg: string }[]) {
      const field = String(item.loc[item.loc.length - 1]);
      fieldErrors[field] ??= item.msg;
    }
    return new ApiError(422, "Please fix the highlighted fields.", fieldErrors);
  }
  const message = typeof detail === "string" ? detail : `Request failed (${response.status})`;
  return new ApiError(response.status, message);
}

export const api = {
  listAccounts: (signal?: AbortSignal) => request<Account[]>("/api/accounts", { signal }),
  listExpenses: (accountId: number, signal?: AbortSignal) =>
    request<Expense[]>("/api/expenses", { accountId, signal }),
  createExpense: (accountId: number, body: ExpenseInput) =>
    request<Expense>("/api/expenses", { accountId, method: "POST", body }),
  deleteExpense: (accountId: number, id: number) =>
    request<void>(`/api/expenses/${id}`, { accountId, method: "DELETE" }),
};
