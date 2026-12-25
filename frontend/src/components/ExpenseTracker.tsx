"use client";

import { Alert, Button, Flex, Layout, Select, Spin, Typography } from "antd";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Account } from "@/lib/types";
import { AccountExpenses } from "./AccountExpenses";

export function ExpenseTracker() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = useState<Account[] | null>(null); // null = ещё грузятся
  const [accountsError, setAccountsError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0); // +1 = загрузить аккаунты заново

  useEffect(() => {
    setAccountsError(false);
    api
      .listAccounts()
      .then(setAccounts)
      .catch(() => setAccountsError(true));
  }, [reloadCount]);

  // Выбранный аккаунт берём только из адреса (?account=), поэтому работают F5 и «Назад».
  const accountParam = searchParams.get("account");
  const selected = accounts?.find((account) => String(account.id) === accountParam) ?? null;
  const accountNotFound = accounts !== null && accountParam !== null && selected === null;

  // Нет параметра — открываем первый аккаунт (replace, чтобы «Назад» не зацикливался).
  useEffect(() => {
    if (accounts && accounts.length > 0 && accountParam === null) {
      router.replace(`/?account=${accounts[0].id}`);
    }
  }, [accounts, accountParam, router]);

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Layout.Content style={{ width: "100%", maxWidth: 1200, margin: "0 auto", padding: "24px 16px" }}>
        <Flex vertical gap="large">
          <Flex justify="space-between" align="flex-end" wrap gap="middle">
            <Typography.Title level={1} style={{ margin: 0 }}>
              Expense Tracker
            </Typography.Title>

            {accounts && (
              <Flex vertical gap={4} style={{ width: "100%", maxWidth: 320 }}>
                <label htmlFor="account-select">Account</label>
                <Select
                  id="account-select"
                  value={selected ? String(selected.id) : undefined}
                  placeholder="Select an account"
                  // push добавляет запись в историю — кнопка «Назад» вернёт прошлый аккаунт.
                  onChange={(value: string) => router.push(`/?account=${value}`)}
                  options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
                />
              </Flex>
            )}
          </Flex>

          {accountsError && (
            <Alert
              type="error"
              showIcon
              title="Could not load accounts"
              action={<Button onClick={() => setReloadCount((n) => n + 1)}>Retry</Button>}
            />
          )}
          {!accounts && !accountsError && (
            <Flex justify="center" role="status" aria-label="Loading accounts">
              <Spin />
            </Flex>
          )}

          {accountNotFound && (
            <Alert
              type="error"
              showIcon
              title="Account not found"
              description={`There is no account with id "${accountParam}". Choose an account from the list.`}
            />
          )}

          {/* key: при смене аккаунта блок создаётся заново, данные прошлого аккаунта не видны. */}
          {selected && <AccountExpenses key={selected.id} account={selected} />}
        </Flex>
      </Layout.Content>
    </Layout>
  );
}
