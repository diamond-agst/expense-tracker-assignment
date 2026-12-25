"use client";

import { Alert, Button, Form, Input } from "antd";
import { FormEvent, ReactNode, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import type { ExpenseInput } from "@/lib/types";

type Props = { onCreate: (input: ExpenseInput) => Promise<void> };

type Fields = { date: string; vendor: string; amount: string; note: string };
const EMPTY: Fields = { date: "", vendor: "", amount: "", note: "" };

export function ExpenseForm({ onCreate }: Props) {
  const [values, setValues] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false); // state обновляется асинхронно, ref блокирует двойной клик сразу

  function setField(name: keyof Fields, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined })); // пользователь исправляет поле — убираем ошибку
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
    try {
      await onCreate({
        date: values.date,
        vendor: values.vendor.trim(),
        amount: values.amount,
        note: values.note.trim() === "" ? null : values.note.trim(),
      });
      setValues(EMPTY); // успех: форма очищается
    } catch (error) {
      // Ошибка: значения остаются, сообщения показываем у полей (422) или над формой.
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors);
      } else {
        setErrors({ form: error instanceof ApiError ? error.message : "Failed to save the expense." });
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // Общие props поля: id для <label>, ошибка привязана к input через aria-describedby.
  function fieldProps(name: keyof Fields) {
    return {
      id: `expense-${name}`,
      name,
      value: values[name],
      onChange: (e: { currentTarget: { value: string } }) => setField(name, e.currentTarget.value),
      status: errors[name] ? ("error" as const) : undefined,
      "aria-invalid": errors[name] ? true : undefined,
      "aria-describedby": errors[name] ? `expense-${name}-error` : undefined,
    };
  }

  return (
    <form onSubmit={handleSubmit} onInvalidCapture={handleInvalid} aria-label="Add expense">
      {/* component={false}: Form даёт только вертикальную раскладку, отправкой управляет наш <form>. */}
      <Form layout="vertical" component={false}>
        {errors.form && (
          <Alert type="error" showIcon title={errors.form} style={{ marginBottom: 16 }} />
        )}
        <Field name="date" label="Date" required error={errors.date}>
          <Input type="date" required {...fieldProps("date")} />
        </Field>
        <Field name="vendor" label="Vendor" required error={errors.vendor}>
          <Input maxLength={255} required placeholder="e.g. Home Depot" {...fieldProps("vendor")} />
        </Field>
        <Field name="amount" label="Amount (USD)" required error={errors.amount}>
          <Input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            required
            prefix="$"
            placeholder="0.00"
            {...fieldProps("amount")}
          />
        </Field>
        <Field name="note" label="Note" error={errors.note}>
          <Input maxLength={1000} placeholder="Optional" {...fieldProps("note")} />
        </Field>
        <Button type="primary" htmlType="submit" loading={submitting} block>
          Add expense
        </Button>
      </Form>
    </form>
  );
}

type FieldProps = {
  name: keyof Fields;
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
};

function Field({ name, label, required, error, children }: FieldProps) {
  return (
    <Form.Item
      label={label}
      htmlFor={`expense-${name}`}
      required={required}
      validateStatus={error ? "error" : undefined}
      help={error && <span id={`expense-${name}-error`}>{error}</span>}
    >
      {children}
    </Form.Item>
  );
}
