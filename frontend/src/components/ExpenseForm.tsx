"use client";

import { Alert, Button, Stack, TextInput } from "@mantine/core";
import { FormEvent, useRef, useState } from "react";
import type { CreateResult } from "@/hooks/useExpenses";
import type { ExpenseInput } from "@/lib/types";

type Props = { onCreate: (input: ExpenseInput) => Promise<CreateResult> };

type Fields = { date: string; vendor: string; amount: string; note: string };
const EMPTY: Fields = { date: "", vendor: "", amount: "", note: "" };

export function ExpenseForm({ onCreate }: Props) {
  const [values, setValues] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false); // state обновляется асинхронно, ref блокирует двойной клик сразу

  function setField(name: keyof Fields, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      const { [name]: _removed, ...rest } = prev;
      return rest;
    });
  }

  // Ошибки браузерной валидации показываем рядом с полем, а не во всплывающем пузыре.
  function handleInvalid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.target as HTMLInputElement;
    setErrors((prev) => ({ ...prev, [input.name]: input.validationMessage }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    if (values.vendor.trim() === "") {
      setErrors({ vendor: "Vendor must not be empty." });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setErrors({});
    const result = await onCreate({
      date: values.date,
      vendor: values.vendor.trim(),
      amount: values.amount,
      note: values.note.trim() === "" ? null : values.note.trim(),
    });
    submittingRef.current = false;
    setSubmitting(false);

    if (result.ok) {
      setValues(EMPTY); // успех: форма очищается
    } else {
      // Ошибка: значения остаются, показываем сообщения у полей.
      const { fieldErrors, message } = result.error;
      setErrors(Object.keys(fieldErrors).length > 0 ? fieldErrors : { form: message });
    }
  }

  return (
    <form onSubmit={handleSubmit} onInvalidCapture={handleInvalid} aria-label="Add expense">
      <Stack gap="sm">
        {errors.form && (
          <Alert color="red" role="alert">
            {errors.form}
          </Alert>
        )}
        <TextInput
          label="Date"
          name="date"
          type="date"
          required
          value={values.date}
          onChange={(e) => setField("date", e.currentTarget.value)}
          error={errors.date}
        />
        <TextInput
          label="Vendor"
          name="vendor"
          required
          maxLength={255}
          value={values.vendor}
          onChange={(e) => setField("vendor", e.currentTarget.value)}
          error={errors.vendor}
        />
        <TextInput
          label="Amount (USD)"
          name="amount"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          required
          value={values.amount}
          onChange={(e) => setField("amount", e.currentTarget.value)}
          error={errors.amount}
        />
        <TextInput
          label="Note"
          name="note"
          maxLength={1000}
          value={values.note}
          onChange={(e) => setField("note", e.currentTarget.value)}
          error={errors.note}
        />
        <Button type="submit" loading={submitting}>
          Add expense
        </Button>
      </Stack>
    </form>
  );
}
