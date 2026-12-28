import { getRouteApi } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Camera } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@repo/ui/components/button";
import { Skeleton } from "@repo/ui/components/skeleton";
import { preloadBanana } from "@repo/wrapped/Banana";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { useBottomButton } from "@/hooks/useBottomButton";
import { useLeaveToChat } from "@/hooks/useLeaveToChat";
import { trpc } from "@/utils/trpc";
import SnapshotCard from "./SnapshotCard";
import { EmptySection, SNAPSHOT_TITLES } from "./SnapshotParts";

const routeApi = getRouteApi("/_tma/chat/$chatId_/snapshots");

const SnapshotPage = ({ chatId }: { chatId: number }) => {
  const navigate = routeApi.useNavigate();
  const leaveToChat = useLeaveToChat(chatId);
  const snapshotsQuery = trpc.snapshot.getByChat.useQuery({ chatId });
  const snapshots = snapshotsQuery.data;
  const isEmpty = snapshots?.length === 0;

  useBackButton(() => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    leaveToChat({ selectedTab: "transaction" });
  });
  // For the one that is taken from here.
  useEffect(() => preloadBanana("sparkly-eyes"), []);

  const params = { chatId: String(chatId) };
  const handleCreate = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    navigate({
      to: "/chat/$chatId/create-snapshot",
      params,
      search: { title: SNAPSHOT_TITLES.create },
    });
  };
  useBottomButton("main", {
    text: "Take a snapshot",
    visible: Boolean(snapshots) && !isEmpty,
    onClick: handleCreate,
  });

  return (
    <TelegramScreen>
      {snapshotsQuery.isError ? (
        <EmptySection
          media="😵‍💫"
          title="Could not load your snapshots"
          description="Check your connection and try again."
        >
          <Button onClick={() => snapshotsQuery.refetch()}>Try again</Button>
        </EmptySection>
      ) : isEmpty ? (
        <EmptySection
          media="📸"
          title="No snapshots yet"
          description="Put a trip, a month or a party together, and see what it cost you and what the money went to."
        >
          <Button onClick={handleCreate}>
            <Camera className="size-5" />
            Take your first one
          </Button>
        </EmptySection>
      ) : snapshots ? (
        snapshots.map((snapshot) => (
          <SnapshotCard
            key={snapshot.id}
            snapshot={snapshot}
            onOpen={() =>
              navigate({
                to: "/chat/$chatId/snapshots/$snapshotId",
                params: { ...params, snapshotId: snapshot.id },
                search: { title: SNAPSHOT_TITLES.details },
              })
            }
          />
        ))
      ) : (
        Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            aria-busy
            className="bg-card rounded-card mx-(--page-x) mb-3 p-4"
          >
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-4 w-28" />
            <Skeleton className="mt-4 h-5 w-32" />
            <Skeleton className="mt-3.5 h-2.5 w-full" />
          </div>
        ))
      )}
    </TelegramScreen>
  );
};

export default SnapshotPage;
