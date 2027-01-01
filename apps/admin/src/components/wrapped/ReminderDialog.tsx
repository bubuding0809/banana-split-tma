import { trpcReact } from "@/utils/trpc";
import { ListedMessageDialog } from "../broadcast/ListedMessageDialog";

/** Shows who the New Year reminder would go to. */
export function ReminderDialog({ onClose }: { onClose: () => void }) {
  const { data, error, isFetching, refetch } =
    trpcReact.admin.wrapReminderList.useQuery(undefined, {
      // Always as things are now, because people settle up.
      staleTime: 0,
      gcTime: 0,
      refetchOnWindowFocus: false,
    });
  const { mutateAsync } = trpcReact.admin.wrapReminderSend.useMutation();
  const count = data?.people.length;

  return (
    <ListedMessageDialog
      title={`New Year reminder ${data?.year ?? ""}`}
      summary={
        data &&
        `${count === 1 ? "1 person has" : `${count} people have`} open balances right now.`
      }
      error={error?.message}
      text={data?.text}
      people={data?.people}
      isFetching={isFetching}
      closed={data?.canSend ? undefined : "Can only be sent in January."}
      send={(userIds) => mutateAsync({ userIds })}
      refetch={refetch}
      onClose={onClose}
    />
  );
}
