export type Account = {
  id: number;
  name: string;
};

export type Expense = {
  id: number;
  account_id: number;
  date: string; // YYYY-MM-DD
  vendor: string;
  amount: string; // деньги приходят строкой ("1250.00"), в число не превращаем
  note: string | null;
};

export type ExpenseInput = {
  date: string;
  vendor: string;
  amount: string;
  note: string | null;
};
