import { Navigate, createFileRoute } from "@tanstack/react-router";
import { initData, useLaunchParams, useSignal } from "@telegram-apps/sdk-react";
import { ADD_NUMBER_PARAM } from "@dko/trpc/src/utils/counterpartyDeepLink";
import { NEW_HOME_PARAM } from "@dko/trpc/src/utils/newHomeParam";
import GroupLoadingScreen from "@/components/telegram/GroupLoadingScreen";
import { opensGroup } from "@/firstPaint/launch";
import useStartParams from "@/hooks/useStartParams";

export const Route = createFileRoute("/_tma/home")({
  component: TmaIndexRoute,
});

function TmaIndexRoute() {
  const tmaStartParams = useStartParams();
  const { startParam } = useLaunchParams();
  const userId = useSignal(initData.user)?.id;
  const { chat_id, chat_type } = tmaStartParams ?? {};

  const chatId = chat_id ?? 0;
  const chatType = chat_type ?? "p";

  // The button under the bot's "your Wrapped is ready" message
  if (/^wrapped\d*$/.test(startParam ?? ""))
    return <Navigate to="/wrapped" search={{ title: "" }} />;

  // The button under the bot's "Claude is connected" message
  if (startParam === "apps" && userId)
    return (
      <Navigate
        to="/chat/$chatId/settings/apps"
        params={{ chatId: String(userId) }}
      />
    );

  // The button under the bot's New Year reminder
  if (/^square\d*$/.test(startParam ?? ""))
    return (
      <Navigate to="/chat" search={{ title: "", selectedTab: "groups" }} />
    );

  // The button under the bot's "wants to pay you" message
  if (startParam === ADD_NUMBER_PARAM)
    return <Navigate to="/chat" search={{ title: "", addNumber: true }} />;

  // The button under the bot's message about the new home screen
  if (startParam === NEW_HOME_PARAM)
    return <Navigate to="/chat" search={{ title: "", tour: true }} />;

  // Only redirect to the /chat/$chatId route if it is a group chat and currently on /_tma/chat
  if (chatType !== "p") {
    return (
      <>
        {opensGroup(startParam) && <GroupLoadingScreen />}
        <Navigate
          to="/chat/$chatId"
          params={{ chatId: chatId.toString() }}
          search={{
            title: "",
          }}
        />
      </>
    );
  }

  return <Navigate to="/chat" search={{ title: "" }} />;
}
