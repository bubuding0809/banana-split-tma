import { createFileRoute } from "@tanstack/react-router";
import ConnectedAppsSubPage from "@/components/features/Settings/ConnectedAppsSubPage";

export const Route = createFileRoute("/_tma/chat/$chatId_/settings/apps")({
  component: RouteComponent,
});

function RouteComponent() {
  const { chatId } = Route.useParams();
  return <ConnectedAppsSubPage chatId={Number(chatId)} />;
}
