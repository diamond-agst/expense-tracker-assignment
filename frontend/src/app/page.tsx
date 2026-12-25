import { Suspense } from "react";
import { ExpenseTracker } from "@/components/ExpenseTracker";

export default function Page() {
  // useSearchParams требует Suspense при статической сборке.
  return (
    <Suspense>
      <ExpenseTracker />
    </Suspense>
  );
}
