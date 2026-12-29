import { createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import EditChatCategoryPage from "@/components/features/Settings/EditChatCategoryPage";

const searchSchema = z.object({
  title: z.string().optional(),
  /** The ID of one that could not be saved. */
  retry: z.string().uuid().optional().catch(undefined),
});

export const Route = createFileRoute(
  "/_tma/chat/$chatId_/settings/categories/new"
)({
  component: RouteComponent,
  validateSearch: zodValidator(searchSchema),
});

function RouteComponent() {
  const { chatId } = Route.useParams();
  const { retry } = Route.useSearch();
  return (
    <EditChatCategoryPage key={retry} chatId={Number(chatId)} retry={retry} />
  );
}
