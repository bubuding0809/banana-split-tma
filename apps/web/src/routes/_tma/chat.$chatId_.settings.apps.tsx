import { createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import ConnectedAppsSubPage from "@/components/features/Settings/ConnectedAppsSubPage";

const searchSchema = z.object({
  guide: z.literal("claude").optional().catch(undefined),
});

export const Route = createFileRoute("/_tma/chat/$chatId_/settings/apps")({
  validateSearch: zodValidator(searchSchema),
  component: RouteComponent,
});

function RouteComponent() {
  const { chatId } = Route.useParams();
  const { guide } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ConnectedAppsSubPage
      chatId={Number(chatId)}
      guideOpen={guide === "claude"}
      onGuideOpenChange={(open) =>
        navigate({
          search: (prev) => ({ ...prev, guide: open ? "claude" : undefined }),
          replace: true,
        })
      }
    />
  );
}
