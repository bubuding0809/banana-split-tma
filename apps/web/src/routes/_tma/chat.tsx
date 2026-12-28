import { useEffect } from "react";
import NewUserPage from "@/components/features/Chat/NewUserPage";
import RequestPhoneNumberPage from "@/components/features/User/RequestPhoneNumberPage";
import LoadErrorScreen from "@/components/telegram/LoadErrorScreen";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import { useStartParams } from "@/hooks";
import { trpc } from "@/utils/trpc";
import { Outlet, createFileRoute } from "@tanstack/react-router";
import { initData, useSignal } from "@telegram-apps/sdk-react";

export const Route = createFileRoute("/_tma/chat")({
  component: ChatIndexRoute,
});

function ChatIndexRoute() {
  const { chat_id } = useStartParams() ?? {};
  const tUserData = useSignal(initData.user);

  const chatId = chat_id ?? 0;
  const userId = tUserData?.id ?? 0;

  const {
    status: getUserDataStatus,
    error: getUserDataError,
    data: userData,
    refetch: refetchUser,
    isFetching: isRefetchingUser,
  } = trpc.user.getUser.useQuery(
    {
      userId,
    },
    {
      enabled: !!userId,
    }
  );

  trpc.chat.getChat.usePrefetchQuery({
    chatId,
  });

  // WebView lifecycle: Telegram can pause/restart the WebView during launch
  // (drag, rotate, swipe-to-close partials), dropping in-flight requests
  // between the CORS preflight and the actual GET. When visibility returns,
  // auto-refetch any failed user query so the user doesn't have to tap Try
  // again themselves in the common case.
  useEffect(() => {
    if (getUserDataStatus !== "error") return;
    if (getUserDataError?.data?.code === "NOT_FOUND") return;
    // Expired initData won't recover via refetch — only a fresh WebView
    // launch can mint new initData. Skip the listener so we don't waste a
    // silent round-trip on every visibility flip while the user reads the
    // "session expired" message.
    if (getUserDataError?.data?.initDataExpired) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refetchUser();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [
    getUserDataStatus,
    getUserDataError?.data?.code,
    getUserDataError?.data?.initDataExpired,
    refetchUser,
  ]);

  if (getUserDataStatus === "pending")
    return <LoadingScreen>Preparing bananas</LoadingScreen>;

  if (getUserDataStatus === "success") {
    // Others can add people who never started the bot, and people can block it.
    // An API from before this does not say, and then nobody is sent away.
    const { botCanMessage } = userData;
    if (botCanMessage === false || botCanMessage === null)
      return <NewUserPage returning={userData.phoneNumberRequested} />;

    // Check if user has phoneNumber populated and hasn't been asked before
    if (!userData.phoneNumber && !userData.phoneNumberRequested) {
      return <RequestPhoneNumberPage />;
    }

    return <Outlet />;
  }

  // User is not yet registered
  if (getUserDataError?.data?.code === "NOT_FOUND") return <NewUserPage />;

  return (
    <LoadErrorScreen
      error={getUserDataError}
      retrying={isRefetchingUser}
      onRetry={() => void refetchUser()}
    />
  );
}
