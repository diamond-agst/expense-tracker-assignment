"use client";

import { Button, Empty, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { CSSProperties } from "react";
import { formatUsd } from "@/lib/format";
import type { Expense } from "@/lib/types";

type Props = { expenses: Expense[]; onDelete: (expense: Expense) => void };

// Заголовок колонки виден только скринридерам.
const visuallyHidden: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
};

export function ExpenseTable({ expenses, onDelete }: Props) {
  if (expenses.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="No expenses yet. Add the first one using the form."
      />
    );
  }

  const columns: ColumnsType<Expense> = [
    { title: "Date", dataIndex: "date", width: 120 },
    { title: "Vendor", dataIndex: "vendor" },
    {
      title: "Amount (USD)",
      dataIndex: "amount",
      align: "right",
      render: (amount: string) => <Typography.Text strong>{formatUsd(amount)}</Typography.Text>,
    },
    {
      title: "Note",
      dataIndex: "note",
      render: (note: string | null) => <Typography.Text type="secondary">{note}</Typography.Text>,
    },
    {
      title: <span style={visuallyHidden}>Actions</span>,
      key: "actions",
      align: "right",
      render: (_, expense) => (
        <Button
          size="small"
          danger
          aria-label={`Delete ${expense.vendor} expense from ${expense.date}`}
          onClick={() => onDelete(expense)}
        >
          Delete
        </Button>
      ),
    },
  ];

  // scroll.x: на узком экране таблица прокручивается сама, страница — нет.
  return (
    <Table
      rowKey="id"
      columns={columns}
      dataSource={expenses}
      pagination={false}
      size="middle"
      scroll={{ x: "max-content" }}
    />
  );
}
