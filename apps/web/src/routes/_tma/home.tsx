import { Navigate, createFileRoute } from "@tanstack/react-router";
import { useLaunchParams } from "@telegram-apps/sdk-react";
import useStartParams from "@/hooks/useStartParams";

export const Route = createFileRoute("/_tma/home")({
  component: TmaIndexRoute,
});

function TmaIndexRoute() {
  const tmaStartParams = useStartParams();
  const { startParam } = useLaunchParams();
  const { chat_id, chat_type } = tmaStartParams ?? {};

  const chatId = chat_id ?? 0;
  const chatType = chat_type ?? "p";

  // The button under the bot's "your Wrapped is ready" message
  if (/^wrapped\d*$/.test(startParam ?? ""))
    return <Navigate to="/wrapped" search={{ title: "" }} />;

  // The button under the bot's New Year reminder
  if (/^square\d*$/.test(startParam ?? ""))
    return (
      <Navigate to="/chat" search={{ title: "", selectedTab: "groups" }} />
    );

  // Only redirect to the /chat/$chatId route if it is a group chat and currently on /_tma/chat
  if (chatType !== "p") {
    return (
      <Navigate
        to="/chat/$chatId"
        params={{ chatId: chatId.toString() }}
        search={{
          title: "",
        }}
      />
    );
  }

  return <Navigate to="/chat" search={{ title: "" }} />;
}
