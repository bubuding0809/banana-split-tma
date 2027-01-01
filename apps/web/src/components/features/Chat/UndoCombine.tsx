import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Undo2 } from "lucide-react";
import {
  Cell,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Spinner } from "@repo/ui/components/spinner";
import { trpc } from "@/utils/trpc";
import { BalanceOption } from "./BalanceChips";

/** Gets everything again that combining debts, or undoing that, changes. */
export const useRefreshCombined = () => {
  const utils = trpc.useUtils();
  return () => {
    void utils.debtTransfer.invalidate();
    void utils.currency.getCurrenciesWithBalance.invalidate();
    void utils.chat.getBulkChatDebts.invalidate();
    void utils.chat.getDebtorsMultiCurrency.invalidate();
    void utils.chat.getCreditorsMultiCurrency.invalidate();
    void utils.chat.getSimplifiedDebtsMultiCurrency.invalidate();
    void utils.expenseShare.getEligibleTransferTargets.invalidate();
    void utils.expenseShare.getMyBalancesAcrossChats.invalidate();
    void utils.expenseShare.getMyCounterpartyBalances.invalidate();
  };
};

/** Takes back all that was combined in one go, or says why it can't. */
export const useUndoCombine = (onUndone: () => void) => {
  const { show } = useSnackbar();
  const utils = trpc.useUtils();
  return trpc.debtTransfer.undoCombine.useMutation({
    onSuccess: () => {
      hapticFeedback.notificationOccurred.ifAvailable("success");
      onUndone();
    },
    onError: (error) => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: error.message || "Failed to undo" });
      void utils.debtTransfer.invalidate();
    },
  });
};

interface UndoCombineProps {
  /** Left out for the last one, which shows for a day while it can be undone. */
  batchId?: string;
  onUndone?: () => void;
  /** For in `BalanceChips`, instead of a row of its own. */
  asChip?: boolean;
}

/** A row to undo combined debts later. Only who combined them gets it. */
const UndoCombine = ({ batchId, onUndone, asChip }: UndoCombineProps) => {
  const refresh = useRefreshCombined();
  const { data } = trpc.debtTransfer.getCombined.useQuery({ batchId });
  const { show } = useSnackbar();
  const undo = useUndoCombine(() => {
    show({ title: "All undone" });
    refresh();
    onUndone?.();
  });

  if (!data || (!batchId && !data.canUndo)) return null;
  const caption = data.canUndo
    ? data.count === 1
      ? "The transfer that you combined"
      : `The ${data.count} transfers that you combined`
    : "Balances changed since";
  const start = () => undo.mutate({ batchId: data.batchId });
  if (asChip)
    return (
      <BalanceOption
        color="purple"
        icon={<Undo2 />}
        title="Combined"
        caption={caption}
        action="Undo"
        busy={undo.isPending}
        onSelect={start}
        chip={{ name: "Combined", done: true }}
      />
    );
  return (
    <Section>
      <SectionContent>
        <Cell
          render={
            <button
              type="button"
              disabled={!data.canUndo || undo.isPending}
              onClick={() => {
                hapticFeedback.impactOccurred.ifAvailable("light");
                start();
              }}
            />
          }
        >
          <CellMedia className="text-primary">
            {undo.isPending ? <Spinner /> : <Undo2 className="size-6" />}
          </CellMedia>
          <CellContent>
            <CellTitle className="text-primary">Undo all</CellTitle>
            <CellCaption>{caption}</CellCaption>
          </CellContent>
        </Cell>
      </SectionContent>
    </Section>
  );
};

export default UndoCombine;
