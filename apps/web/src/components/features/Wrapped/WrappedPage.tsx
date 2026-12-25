import { useNavigate } from "@tanstack/react-router";
import {
  hapticFeedback,
  miniApp,
  themeParams,
  useSignal,
  viewport,
} from "@telegram-apps/sdk-react";
import { useEffect } from "react";
import { type Wrapped, WrappedDeck } from "@repo/wrapped";
import { TelegramScreen } from "@repo/ui/telegram";
import LoadErrorScreen from "@/components/telegram/LoadErrorScreen";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import MessageScreen from "@/components/telegram/MessageScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { cn } from "@/utils/cn";
import { trpc } from "@/utils/trpc";
import FeatureSlide from "./FeatureSlide";
import NextGroupSlide from "./NextGroupSlide";
import ReceiptSlide from "./ReceiptSlide";
import SquareSlide from "./SquareSlide";

/** Telegram then draws the clock and its own buttons in a color that suits. */
const paintTelegram = (color: `#${string}`) => {
  if (
    miniApp.setHeaderColor.isAvailable() &&
    miniApp.setHeaderColor.supports.rgb()
  )
    miniApp.setHeaderColor(color);
  miniApp.setBackgroundColor.ifAvailable(color);
  miniApp.setBottomBarColor.ifAvailable(color);
};

const Story = ({ data }: { data: Wrapped }) => {
  const isFullscreen = useSignal(viewport.isFullscreen);
  const themeColor = useSignal(themeParams.secondaryBackgroundColor);

  // Here by the time they are through the facts. Without it, no such screens.
  const { data: news } = trpc.wrapped.getNews.useQuery(undefined, {
    staleTime: Infinity,
  });

  // Only on the way out. Between slides it would flash.
  useEffect(
    () => () => {
      if (themeColor) paintTelegram(themeColor);
    },
    [themeColor]
  );

  return (
    // For the colors of the balances and of the drawers they open.
    <TelegramScreen>
      <WrappedDeck
        data={data}
        actions={[
          { id: "square", tone: "green", content: <SquareSlide data={data} /> },
          ...(news?.ideas ?? []).map((feature) => ({
            id: feature,
            tone: "cream" as const,
            content: (
              <FeatureSlide
                data={data}
                feature={feature}
                chatId={news?.chatId ?? 0}
              />
            ),
          })),
          {
            id: "next-group",
            tone: "banana",
            content: <NextGroupSlide data={data} />,
          },
        ]}
        receipt={<ReceiptSlide data={data} />}
        onColor={paintTelegram}
        onStep={() => hapticFeedback.selectionChanged.ifAvailable()}
        className={cn(
          "fixed inset-0 z-30 pb-[max(24px,env(safe-area-inset-bottom))]",
          isFullscreen ? "pt-26" : "pt-4"
        )}
      />
    </TelegramScreen>
  );
};

const WrappedPage = () => {
  const navigate = useNavigate();
  const { data, error, status, isFetching, refetch } =
    trpc.wrapped.getMyWrapped.useQuery(undefined, { staleTime: Infinity });

  useBackButton(() => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    void navigate({ to: "/chat" });
  });

  if (status === "error")
    return (
      <LoadErrorScreen
        error={error}
        retrying={isFetching}
        onRetry={() => void refetch()}
      />
    );
  if (status === "pending")
    return <LoadingScreen>Peeling your year...</LoadingScreen>;
  if (!data.wrapped)
    return (
      <MessageScreen
        sticker="bananaShrug"
        title={`A quiet ${data.year}`}
        description="There is too little in it to look back on."
      />
    );
  return <Story data={data.wrapped} />;
};

export default WrappedPage;
