"use client";

import { Alert, Button, Card, Col, Flex, Row, Spin } from "antd";
import { useExpenses } from "@/hooks/useExpenses";
import type { Account } from "@/lib/types";
import { ExpenseForm } from "./ExpenseForm";
import { ExpenseTable } from "./ExpenseTable";

/** Форма и список расходов выбранного аккаунта. Рендерится с key={account.id}. */
export function AccountExpenses({ account }: { account: Account }) {
  const { expenses, status, loadError, deleteError, create, remove, reload } = useExpenses(
    account.id,
  );

  // Мобильные: форма над таблицей; от lg — две колонки.
  return (
    <Row gutter={[24, 24]} align="top">
      <Col xs={24} lg={8}>
        <Card title="New expense">
          <ExpenseForm onCreate={create} />
        </Card>
      </Col>
      <Col xs={24} lg={16}>
        <section aria-label={`Expenses of ${account.name}`}>
          <Card title={<h2 style={{ margin: 0, fontSize: "inherit" }}>{account.name}</h2>}>
            <Flex vertical gap="middle">
              {deleteError && <Alert type="error" showIcon title={deleteError} />}

              {status === "loading" && (
                <Flex role="status" gap="small" align="center">
                  <Spin size="small" /> Loading expenses…
                </Flex>
              )}
              {status === "error" && (
                <Alert
                  type="error"
                  showIcon
                  title="Could not load expenses"
                  description={loadError}
                  action={<Button onClick={reload}>Retry</Button>}
                />
              )}
              {status === "ready" && <ExpenseTable expenses={expenses} onDelete={remove} />}
            </Flex>
          </Card>
        </section>
      </Col>
    </Row>
  );
}
