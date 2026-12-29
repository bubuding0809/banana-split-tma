import { createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";

import AddExpensePage from "@components/features/Expense/AddExpensePage";

const searchSchema = z.object({
  prevTab: z.enum(["balance", "transaction"]).catch("balance"),
  currentFormStep: z.number().catch(0),
  membersExpanded: z.boolean().catch(false),
  /** An expense that could not be saved, to try again. */
  retry: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/_tma/chat/$chatId_/add-expense")({
  component: RouteComponent,
  validateSearch: zodValidator(searchSchema),
});

function RouteComponent() {
  const { chatId } = Route.useParams();
  const { retry } = Route.useSearch();
  // Starts over when it is opened from the form of another new expense.
  return <AddExpensePage key={retry} chatId={Number(chatId)} />;
}
