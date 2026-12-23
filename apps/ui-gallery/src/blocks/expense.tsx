import {
  CategoryPicker,
  CurrencyPicker,
  RecurrencePicker,
} from "./expense-drawers";
import { AddExpense, EditExpense } from "./expense-form";
import { RecordPayment } from "./expense-payment";
import {
  EditRecurring,
  RecurringDetails,
  RecurringList,
} from "./expense-recurring";
import type { Area } from "./shell";

export const area: Area = {
  title: "Expenses and payments",
  screens: [
    {
      id: "add-expense",
      title: "Add expense",
      source: "Expense/AddExpensePage.tsx",
      Component: AddExpense,
    },
    {
      id: "edit-expense",
      title: "Edit expense",
      source: "Expense/EditExpensePage.tsx",
      Component: EditExpense,
    },
    {
      id: "record-payment",
      title: "Record payment",
      source: "Payment/RecordPaymentPage.tsx",
      Component: RecordPayment,
    },
    {
      id: "recurring",
      title: "Recurring expenses",
      source: "Expense/RecurringTemplatesList.tsx",
      Component: RecurringList,
    },
    {
      id: "edit-recurring",
      title: "Edit schedule",
      source: "Expense/EditRecurringSchedulePage.tsx",
      Component: EditRecurring,
    },
  ],
  drawers: [
    {
      id: "recurring-details",
      title: "Recurring",
      source: "Expense/RecurringExpenseDetailsModal.tsx",
      Component: RecurringDetails,
    },
    {
      id: "recurrence-picker",
      title: "Repeat",
      source: "Expense/RecurrencePickerSheet.tsx",
      Component: RecurrencePicker,
    },
    {
      id: "category-picker",
      title: "Pick a category",
      source: "Category/CategoryPickerSheet.tsx",
      Component: CategoryPicker,
    },
    {
      id: "currency-picker",
      title: "Choose Currency",
      source: "../ui/CurrencySelectionModal.tsx",
      Component: CurrencyPicker,
    },
  ],
};
