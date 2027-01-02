import { formOptions } from "@tanstack/react-form";
import { formatDateKey } from "@utils/date";
import { expenseFormSchema } from "./AddExpenseForm.type";

import type { SplitModeType } from "./AddExpenseForm.type";

export const formOpts = formOptions({
  defaultValues: {
    amount: "",
    description: "",
    date: formatDateKey(new Date()),
    payee: "",
    currency: "SGD",
    splitMode: "EQUAL" as SplitModeType,
    participants: [] as string[],
    categoryId: null as string | null,
    /** Who chose the category, or chose to have none. Never saved. */
    categoryBy: null as "app" | "user" | null,
    customSplits: [] as { userId: string; amount: string }[],
    recurrence: { preset: "NONE" } as
      | { preset: "NONE" }
      | {
          preset: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY" | "CUSTOM";
          customFrequency: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
          customInterval: number;
          weekdays: ("SUN" | "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT")[];
          endDate?: string;
        },
  },
  validators: {
    onChange: expenseFormSchema,
  },
});
