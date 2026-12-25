"use client";

import { Alert, Button, Container, Group, Loader, NativeSelect, Stack, Title } from "@mantine/core";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useExpenses } from "@/hooks/useExpenses";
import { api } from "@/lib/api";
import type { Account } from "@/lib/types";
import { ExpenseForm } from "./ExpenseForm";
import { ExpenseTable } from "./ExpenseTable";

type AccountsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; accounts: Account[] };

export function ExpenseTracker() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [accountsState, setAccountsState] = useState<AccountsState>({ status: "loading" });
  const [accountsReload, setAccountsReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setAccountsState({ status: "loading" });
    api
      .listAccounts(controller.signal)
      .then((accounts) => setAccountsState({ status: "ready", accounts }))
      .catch(() => {
        if (!controller.signal.aborted) setAccountsState({ status: "error" });
      });
    return () => controller.abort();
  }, [accountsReload]);

  const accounts = useMemo(
    () => (accountsState.status === "ready" ? accountsState.accounts : []),
    [accountsState],
  );

  // Единственный источник правды о выбранном аккаунте — параметр ?account= в адресе.
  const rawAccount = searchParams.get("account");
  const requestedId = rawAccount !== null && /^\d+$/.test(rawAccount) ? Number(rawAccount) : null;
  const selected = accounts.find((account) => account.id === requestedId) ?? null;
  const accountNotFound = accountsState.status === "ready" && rawAccount !== null && !selected;

  // Нет параметра — открываем первый аккаунт (replace, чтобы «Назад» не зацикливался).
  useEffect(() => {
    if (accountsState.status === "ready" && rawAccount === null && accounts.length > 0) {
      router.replace(`/?account=${accounts[0].id}`);
    }
  }, [accountsState.status, rawAccount, accounts, router]);

  const { state, create, remove, reload } = useExpenses(selected?.id ?? null);

  return (
    <Container size="md" py="xl">
      <Stack gap="lg">
        <Title order={1}>Expense Tracker</Title>

        {accountsState.status === "loading" && <Loader aria-label="Loading accounts" />}
        {accountsState.status === "error" && (
          <Alert color="red" title="Could not load accounts" role="alert">
            <Button size="xs" onClick={() => setAccountsReload((n) => n + 1)}>
              Retry
            </Button>
          </Alert>
        )}

        {accountsState.status === "ready" && (
          <NativeSelect
            label="Account"
            value={selected?.id ?? ""}
            onChange={(e) => router.push(`/?account=${e.currentTarget.value}`)}
            data={[
              ...(selected ? [] : [{ value: "", label: "Select an account", disabled: true }]),
              ...accounts.map((a) => ({ value: String(a.id), label: a.name })),
            ]}
          />
        )}

        {accountNotFound && (
          <Alert color="red" title="Account not found" role="alert">
            There is no account with id &quot;{rawAccount}&quot;. Choose an account from the list.
          </Alert>
        )}

        {selected && state && (
          <>
            <ExpenseForm onCreate={create} />

            <section aria-label={`Expenses of ${selected.name}`}>
              <Stack gap="sm">
                <Title order={2}>{selected.name}</Title>

                {state.actionError && (
                  <Alert color="red" role="alert">
                    {state.actionError}
                  </Alert>
                )}
                {state.status === "loading" && (
                  <Group role="status">
                    <Loader size="sm" /> Loading expenses…
                  </Group>
                )}
                {state.status === "error" && (
                  <Alert color="red" title="Could not load expenses" role="alert">
                    {state.error}{" "}
                    <Button size="xs" onClick={reload}>
                      Retry
                    </Button>
                  </Alert>
                )}
                {state.status === "ready" && (
                  <ExpenseTable expenses={state.expenses} onDelete={remove} />
                )}
              </Stack>
            </section>
          </>
        )}
      </Stack>
    </Container>
  );
}
