import { useNavigate } from "@tanstack/react-router";
import {
  hapticFeedback,
  initData,
  miniApp,
  openTelegramLink,
  themeParams,
  useSignal,
  viewport,
} from "@telegram-apps/sdk-react";
import type { inferRouterOutputs } from "@trpc/server";
import { useEffect, useMemo, useState } from "react";
import type { AppRouter } from "@dko/trpc";
import { useSnackbar } from "@repo/ui/components/snackbar";
import {
  type NewFeature,
  Note,
  storyOf,
  type Wrapped,
  WrappedDeck,
} from "@repo/wrapped";
import { TelegramScreen } from "@repo/ui/telegram";
import LoadErrorScreen from "@/components/telegram/LoadErrorScreen";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import MessageScreen from "@/components/telegram/MessageScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { cn } from "@/utils/cn";
import { trpc } from "@/utils/trpc";
import { SNAPSHOT_TITLES } from "../Snapshot/SnapshotParts";
import { useConnectClaude } from "../Settings/useConnectClaude";
import FeatureFilm from "./FeatureFilm";
import FeatureSheet from "./FeatureSheet";
import SquareNotes from "./SquareNotes";
import { saveOpened } from "./opened";
import { useWrappedCounts } from "./useWrappedCounts";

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

/** Also in what the bot says about itself on Telegram. */
const SUPPORT_CHAT = "https://t.me/BananaSplitzSupport";

const link = (import.meta.env.VITE_TELEGRAM_BOT_DEEP_LINK ?? "")
  .replace("https://", "")
  .replace(/\?.*$/, "");

type Feature =
  inferRouterOutputs<AppRouter>["wrapped"]["getNews"]["ideas"][number];
const NO_IDEAS: Feature[] = [];

const Story = ({ data }: { data: Wrapped }) => {
  const navigate = useNavigate();
  const { show } = useSnackbar();
  const isFullscreen = useSignal(viewport.isFullscreen);
  const themeColor = useSignal(themeParams.secondaryBackgroundColor);
  const userId = useSignal(initData.user)?.id ?? 0;

  // Here by the time they are through the facts. Without it, no such screens.
  const { data: news, isPending: newsPending } = trpc.wrapped.getNews.useQuery(
    undefined,
    {
      staleTime: Infinity,
    }
  );
  const ideas = news?.ideas ?? NO_IDEAS;
  const story = useMemo(
    () => (newsPending ? undefined : storyOf(data, ideas)),
    [newsPending, data, ideas]
  );
  const { onScene, onShare } = useWrappedCounts(data.year, story);
  // As they are now, not of the year.
  const { data: me } = trpc.user.getUser.useQuery(
    { userId },
    { enabled: userId > 0 }
  );
  const balances = trpc.expenseShare.getMyCounterpartyBalances.useQuery(
    { baseCurrency: me?.baseCurrency },
    { enabled: !!me }
  );

  // Here and not on the card, because the bot's message opens it too.
  useEffect(() => saveOpened(data.year), [data.year]);

  // Only on the way out. Between slides it would flash.
  useEffect(
    () => () => {
      if (themeColor) paintTelegram(themeColor);
    },
    [themeColor]
  );

  const [feature, setFeature] = useState<NewFeature | null>(null);
  const [connecting, setConnecting] = useState(false);
  const claude = useConnectClaude(connecting, setConnecting);
  const showFeature = (picked: NewFeature) => {
    tap();
    setFeature(picked);
  };
  const canConnect = Boolean(claude.sheet) && !claude.hasClaude;
  const connectClaude = () => {
    tap();
    setFeature(null);
    setConnecting(true);
  };

  const tap = () => hapticFeedback.impactOccurred.ifAvailable("light");
  /** Where to try a feature. */
  const chatId = news?.chatId ?? userId;
  const addExpense = (chat: number) =>
    void navigate({
      to: "/chat/$chatId/add-expense",
      params: { chatId: String(chat) },
      search: { title: "+ Add expense" },
    });

  const share = async (picture: File) => {
    tap();
    onShare();
    try {
      await navigator.share({ files: [picture] });
    } catch (error) {
      // Closing the share sheet also ends up here.
      if (error instanceof DOMException && error.name === "AbortError") return;
      show({ title: "Couldn't share it. Please try again." });
    }
  };

  return (
    // For the colors of the drawers that the balances open.
    <TelegramScreen>
      <WrappedDeck
        data={data}
        ideas={ideas}
        link={link}
        isSquare={balances.data?.counterparties.length === 0}
        notes={
          balances.data ? (
            <SquareNotes
              balances={balances.data}
              onChange={() => void balances.refetch()}
            />
          ) : (
            balances.isError && (
              <Note
                index={0}
                text="Your balances"
                amount="did not load"
                action="Retry"
                onClick={() => void balances.refetch()}
              />
            )
          )
        }
        actions={{
          logFirst: () => {
            tap();
            addExpense(userId);
          },
          addToGroup: () => {
            tap();
            openTelegramLink(
              `${import.meta.env.VITE_TELEGRAM_BOT_DEEP_LINK}?startgroup=true`
            );
          },
          openSupport: () => {
            tap();
            openTelegramLink(SUPPORT_CHAT);
          },
          showFeature,
          tryIdea: (idea) => {
            if (idea === "claude")
              return canConnect ? connectClaude() : showFeature(idea);
            tap();
            if (idea === "recurring") addExpense(chatId);
            else
              void navigate({
                to: "/chat/$chatId/create-snapshot",
                params: { chatId: String(chatId) },
                search: { title: SNAPSHOT_TITLES.create },
              });
          },
          share: (picture) => void share(picture),
          renderDemo: (demo) => <FeatureFilm feature={demo} />,
        }}
        onColor={paintTelegram}
        onScene={onScene}
        onStep={() => hapticFeedback.selectionChanged.ifAvailable()}
        className={cn(
          "fixed inset-0 z-30 pb-[env(safe-area-inset-bottom)]",
          isFullscreen ? "pt-26" : "pt-4"
        )}
      />
      <FeatureSheet
        feature={feature}
        onClose={() => setFeature(null)}
        onConnectClaude={canConnect ? connectClaude : undefined}
      />
      {claude.sheet}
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
