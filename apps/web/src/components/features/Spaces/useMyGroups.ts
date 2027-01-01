import type { RouterOutputs } from "@dko/trpc";
import { trpc } from "@/utils/trpc";

export type MyGroup =
  RouterOutputs["expenseShare"]["getMyGroups"]["groups"][number];

export const isOpen = ({ owe, owed }: MyGroup) => owe > 0 || owed > 0;

/** The biggest amount first, and then where the last expense was. */
export const inOrder = (groups: MyGroup[]) =>
  [...groups].sort(
    (a, b) =>
      Math.abs(b.net) - Math.abs(a.net) ||
      Number(isOpen(b)) - Number(isOpen(a)) ||
      (b.lastExpenseAt?.getTime() ?? 0) - (a.lastExpenseAt?.getTime() ?? 0)
  );

/** Every group you are in. `queryClient` reloads it after each change. */
export const useMyGroups = () =>
  trpc.expenseShare.getMyGroups.useQuery(undefined, {
    select: (data) => ({ ...data, groups: inOrder(data.groups) }),
  });
