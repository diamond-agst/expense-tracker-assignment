import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExpenseForm } from "@/components/ExpenseForm";
import { ApiError } from "@/lib/api";
import { deferred, renderWithAntd } from "./helpers";

async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/date/i), "2026-12-10");
  await user.type(screen.getByLabelText(/vendor/i), "Home Depot");
  await user.type(screen.getByLabelText(/amount/i), "25.50");
  await user.type(screen.getByLabelText(/note/i), "paint");
}

describe("ExpenseForm", () => {
  it("shows browser validation errors next to the field", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn();
    renderWithAntd(<ExpenseForm onCreate={onCreate} />);

    await user.click(screen.getByRole("button", { name: /add expense/i }));

    expect(onCreate).not.toHaveBeenCalled();
    const vendor = screen.getByLabelText(/vendor/i);
    expect(vendor).toHaveAccessibleDescription(/.+/); // сообщение привязано к полю
    expect(vendor).toBeInvalid();
  });

  it("rejects a whitespace-only vendor", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn();
    renderWithAntd(<ExpenseForm onCreate={onCreate} />);
    await fillForm(user);
    await user.clear(screen.getByLabelText(/vendor/i));
    await user.type(screen.getByLabelText(/vendor/i), "   ");
    await user.click(screen.getByRole("button", { name: /add expense/i }));

    expect(onCreate).not.toHaveBeenCalled();
    expect(screen.getByText("Vendor must not be empty.")).toBeInTheDocument();
  });

  it("keeps the entered data and shows API 422 errors next to fields", async () => {
    const user = userEvent.setup();
    const onCreate = vi
      .fn()
      .mockRejectedValue(new ApiError(422, "fix", { amount: "Input should be greater than 0" }));
    renderWithAntd(<ExpenseForm onCreate={onCreate} />);
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: /add expense/i }));

    expect(await screen.findByText("Input should be greater than 0")).toBeInTheDocument();
    expect(screen.getByLabelText(/vendor/i)).toHaveValue("Home Depot");
    expect(screen.getByLabelText(/amount/i)).toHaveValue(25.5);
    expect(screen.getByLabelText(/note/i)).toHaveValue("paint");
  });

  it("clears the form after a successful submit", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    renderWithAntd(<ExpenseForm onCreate={onCreate} />);
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: /add expense/i }));

    await waitFor(() => expect(screen.getByLabelText(/vendor/i)).toHaveValue(""));
    expect(onCreate).toHaveBeenCalledWith({
      date: "2026-12-10",
      vendor: "Home Depot",
      amount: "25.50",
      note: "paint",
    });
  });

  it("does not create two expenses on double click", async () => {
    const user = userEvent.setup();
    const pending = deferred<void>();
    const onCreate = vi.fn().mockReturnValue(pending.promise);
    renderWithAntd(<ExpenseForm onCreate={onCreate} />);
    await fillForm(user);

    await user.dblClick(screen.getByRole("button", { name: /add expense/i }));
    pending.resolve();

    await waitFor(() => expect(screen.getByLabelText(/vendor/i)).toHaveValue(""));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("does not create two expenses when the form is submitted twice (e.g. Enter pressed twice)", async () => {
    const user = userEvent.setup();
    const pending = deferred<void>();
    const onCreate = vi.fn().mockReturnValue(pending.promise);
    renderWithAntd(<ExpenseForm onCreate={onCreate} />);
    await fillForm(user);

    const form = screen.getByRole("form", { name: /add expense/i });
    fireEvent.submit(form);
    fireEvent.submit(form); // кнопка тут не участвует — защищает только submittingRef
    pending.resolve();

    await waitFor(() => expect(screen.getByLabelText(/vendor/i)).toHaveValue(""));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("can be filled and submitted with the keyboard only", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    renderWithAntd(<ExpenseForm onCreate={onCreate} />);

    await user.tab(); // Date
    await user.keyboard("2026-12-10");
    await user.tab(); // Vendor
    await user.keyboard("Acme");
    await user.tab(); // Amount
    await user.keyboard("5");
    await user.keyboard("{Enter}");

    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
  });
});
