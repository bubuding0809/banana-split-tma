import { Button } from "@repo/ui/components/button";
import MessageScreen from "./MessageScreen";

export interface LoadError {
  data?: {
    code?: string;
    requestId?: string;
    initDataExpired?: boolean;
  } | null;
}

interface LoadErrorScreenProps {
  error: LoadError | null;
  retrying: boolean;
  onRetry: () => void;
}

/** Instead of the whole app, when its first request fails. */
const LoadErrorScreen = ({
  error,
  retrying,
  onRetry,
}: LoadErrorScreenProps) => {
  const { code, requestId, initDataExpired } = error?.data ?? {};
  // Only a fresh launch gets new data from Telegram, so there is no retry.
  if (initDataExpired)
    return (
      <MessageScreen
        sticker="bananaShrug"
        title="⏳ Session expired"
        description="Please close this Mini App and reopen it from the bot."
      />
    );
  return (
    <MessageScreen
      sticker="bananaShrug"
      // Without a code the server never answered: no network, or Telegram
      // paused the page halfway through the request.
      title={code ? "Something went wrong" : "🌐 Connection hiccup"}
      description={
        code
          ? "Please try again later."
          : "Couldn't reach our servers. Tap below to try again."
      }
    >
      {requestId && (
        <p className="text-footnote text-muted-foreground wrap-anywhere mx-8 mb-6 select-text text-center">
          Reference: {requestId}
        </p>
      )}
      <Button loading={retrying} onClick={onRetry}>
        Try again
      </Button>
    </MessageScreen>
  );
};

export default LoadErrorScreen;
