import { type ReactNode, Suspense, lazy, useEffect, useState } from "react";
import { initData, useSignal } from "@telegram-apps/sdk-react";
import LoadErrorScreen from "@/components/telegram/LoadErrorScreen";
import GroupLoadingScreen from "@/components/telegram/GroupLoadingScreen";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import { trpc } from "@/utils/trpc";

// Most people never see it, and it brings its own fonts.
const Door = lazy(() => import("./Door"));

const Loading = () =>
  /^\/chat\/-\d+$/.test(location.pathname) ? (
    <GroupLoadingScreen />
  ) : (
    <LoadingScreen>Preparing bananas</LoadingScreen>
  );

/**
 * Every page is behind this. It opens for people the bot can message, and for
 * everybody else there is Banana at the door. Afterwards they are where their
 * link was going.
 */
const Gate = ({
  children,
  hasOwnColors,
}: {
  children: ReactNode;
  /** The page colors Telegram's bars by itself. */
  hasOwnColors?: boolean;
}) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const { status, error, data, refetch, isFetching } =
    trpc.user.getUser.useQuery({ userId }, { enabled: !!userId });
  const enter = trpc.user.enter.useMutation();
  const [checked, setChecked] = useState(false);
  const [atDoor, setAtDoor] = useState(false);

  const code = error?.data?.code;
  const isExpired = error?.data?.initDataExpired;
  // WebView lifecycle: Telegram can pause/restart the WebView during launch
  // (drag, rotate, swipe-to-close partials), dropping in-flight requests
  // between the CORS preflight and the actual GET. When visibility returns,
  // auto-refetch any failed user query so the user doesn't have to tap Try
  // again themselves in the common case.
  useEffect(() => {
    // Expired initData won't recover via refetch — only a fresh WebView
    // launch can mint new initData.
    if (status !== "error" || code === "NOT_FOUND" || isExpired) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void refetch();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [status, code, isExpired, refetch]);

  // With data from before, a failed check changes nothing, unless the server
  // says so or nothing can be saved anymore.
  const isKnown = Boolean(data) && code !== "NOT_FOUND" && !isExpired;
  // An API from before this does not say, and then nobody is sent away.
  const canMessage =
    isKnown &&
    data !== undefined &&
    data.botCanMessage !== false &&
    data.botCanMessage !== null;
  // Others can add people who never opened the app. An API from before this
  // does not say that either.
  const isNew = data ? data.welcomedAt === null : true;
  const isIn = canMessage && !isNew;
  const isClosed = (isKnown && !isIn) || code === "NOT_FOUND";

  // They were here before, and it is not known. The server can find out
  // without a message, so only the others are asked.
  const isUnsure =
    isKnown && !isNew && data?.botCanMessage === null && !checked;
  const { mutateAsync: find } = enter;
  useEffect(() => {
    if (!isUnsure) return;
    let gone = false;
    void find()
      .then(async ({ canMessage }) => {
        if (canMessage) await refetch();
      })
      .catch(() => {})
      .then(() => gone || setChecked(true));
    return () => {
      gone = true;
    };
  }, [isUnsure, find, refetch]);

  if (isClosed && !isUnsure && !atDoor) setAtDoor(true);

  if (!atDoor) {
    if (status === "pending" || isUnsure) return <Loading />;
    if (!isIn)
      return (
        <LoadErrorScreen
          error={error}
          retrying={isFetching}
          onRetry={() => void refetch()}
        />
      );
  }
  return (
    <>
      {/* Already there while the door is still closed, so it has loaded. */}
      {isIn && (
        <div className="contents" inert={atDoor}>
          {children}
        </div>
      )}
      {atDoor && (
        <Suspense fallback={<Loading />}>
          <Door
            isNew={isNew}
            isAllowed={canMessage}
            isIn={isIn}
            hasOwnColors={hasOwnColors}
            onEnter={async () => (await find()).canMessage}
            onCheck={async () => (await refetch()).status === "success"}
            onLeft={() => setAtDoor(false)}
          />
        </Suspense>
      )}
    </>
  );
};

export default Gate;
