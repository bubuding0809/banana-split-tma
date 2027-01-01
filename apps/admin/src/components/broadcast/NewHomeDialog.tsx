import { trpcReact } from "@/utils/trpc";
import { ListedMessageDialog } from "./ListedMessageDialog";

/** Shows who the message about the new home screen would go to. */
export function NewHomeDialog({ onClose }: { onClose: () => void }) {
  const { data, error, isFetching, refetch } =
    trpcReact.admin.newHomeList.useQuery(undefined, {
      staleTime: 0,
      gcTime: 0,
      refetchOnWindowFocus: false,
    });
  const { mutateAsync } = trpcReact.admin.newHomeSend.useMutation();

  return (
    <ListedMessageDialog
      title="New home screen"
      summary={
        data &&
        `${data.people.length} of ${data.total} people can get it. The rest blocked the bot, never started it, or are in no group.`
      }
      error={error?.message}
      text={data?.text}
      button={data?.button}
      people={data?.people}
      isFetching={isFetching}
      canRepeat
      send={(userIds, again) => mutateAsync({ userIds, again })}
      refetch={refetch}
      onClose={onClose}
    />
  );
}
