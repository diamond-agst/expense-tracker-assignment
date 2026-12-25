"use client";

import { Button, Table, Text } from "@mantine/core";
import { formatUsd } from "@/lib/format";
import type { Expense } from "@/lib/types";

type Props = { expenses: Expense[]; onDelete: (id: number) => void };

export function ExpenseTable({ expenses, onDelete }: Props) {
  if (expenses.length === 0) {
    return <Text c="dimmed">No expenses yet. Add the first one using the form.</Text>;
  }
  return (
    <Table striped withTableBorder>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Date</Table.Th>
          <Table.Th>Vendor</Table.Th>
          <Table.Th ta="right">Amount (USD)</Table.Th>
          <Table.Th>Note</Table.Th>
          <Table.Th>
            <span className="sr-only">Actions</span>
          </Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {expenses.map((expense) => (
          <Table.Tr key={expense.id}>
            <Table.Td>{expense.date}</Table.Td>
            <Table.Td>{expense.vendor}</Table.Td>
            <Table.Td ta="right">{formatUsd(expense.amount)}</Table.Td>
            <Table.Td>{expense.note}</Table.Td>
            <Table.Td>
              <Button
                size="compact-sm"
                color="red"
                variant="light"
                aria-label={`Delete ${expense.vendor} expense from ${expense.date}`}
                onClick={() => onDelete(expense.id)}
              >
                Delete
              </Button>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
