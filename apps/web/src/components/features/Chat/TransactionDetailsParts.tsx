import { hapticFeedback } from "@telegram-apps/sdk-react";
import { type ReactNode, useState } from "react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { cn } from "@repo/ui/lib/utils";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useMemberName } from "@/hooks/useMemberName";
import { trpc } from "@/utils/trpc";

/** Parts shared by the expense, payment and transfer details. */

export const StatusPill = ({
  variant = "muted",
  children,
}: {
  variant?: "muted" | "destructive" | "success";
  children: ReactNode;
}) => (
  <div className="mx-4 mb-[18px] flex justify-center">
    <Badge variant={variant} size="lg">
      {children}
    </Badge>
  </div>
);

export const TextSection = ({
  title,
  children,
}: {
  title: string;
  children: string;
}) => (
  <Section>
    <SectionHeader>{title}</SectionHeader>
    <SectionContent>
      <Cell>
        <CellContent>
          <CellTitle wrap>{children}</CellTitle>
        </CellContent>
      </Cell>
    </SectionContent>
  </Section>
);

export const InfoCell = ({
  icon,
  title,
  value,
  muted = false,
}: {
  /** `null` keeps the space, to line up with a row above. */
  icon?: ReactNode;
  title: string;
  value: string;
  muted?: boolean;
}) => (
  <Cell>
    {icon !== undefined && (
      <CellMedia className="text-primary">{icon}</CellMedia>
    )}
    <CellContent>
      <CellTitle className={cn(muted && "text-muted-foreground")}>
        {title}
      </CellTitle>
    </CellContent>
    <CellAction className="text-right">{value}</CellAction>
  </Cell>
);

export const Total = ({
  children,
  label = "Total",
}: {
  children: ReactNode;
  label?: string;
}) => (
  <CellAside>
    <span className="font-semibold">{children}</span>
    <span className="text-caption text-muted-foreground">{label}</span>
  </CellAside>
);

export const MemberAmountCell = ({
  chatId,
  userId,
  amount,
  className,
}: {
  chatId: number;
  userId: number;
  amount: string;
  /** For the amount. */
  className?: string;
}) => {
  const { isYou, name, loading } = useMemberName(chatId, userId);
  return (
    <Cell>
      <CellMedia>
        <MemberAvatar userId={userId} size={30} />
      </CellMedia>
      <CellContent>
        <CellTitle className={cn(isYou && "text-primary font-semibold")}>
          {loading ? <Skeleton className="w-28" /> : name}
        </CellTitle>
      </CellContent>
      <CellAside>
        <span className={cn("font-semibold", className)}>{amount}</span>
      </CellAside>
    </Cell>
  );
};

/** Marks everything that depends on one chat's transactions as out of date. */
export const useInvalidateChatBalances = (chatId: number) => {
  const utils = trpc.useUtils();
  return () => {
    utils.currency.getCurrenciesWithBalance.invalidate();
    utils.chat.getDebtorsMultiCurrency.invalidate({ chatId });
    utils.chat.getCreditorsMultiCurrency.invalidate({ chatId });
    utils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId });
    utils.chat.getBulkChatDebts.invalidate();
    utils.expenseShare.getMyBalancesAcrossChats.invalidate();
  };
};

interface DeleteTransactionButtonProps {
  title: string;
  description?: string;
  done: string;
  failed: string;
  pending: boolean;
  onDelete: () => Promise<unknown>;
  onDeleted: () => void;
}

export const DeleteTransactionButton = ({
  title,
  description = "You can't undo this action.",
  done,
  failed,
  pending,
  onDelete,
  onDeleted,
}: DeleteTransactionButtonProps) => {
  const { show } = useSnackbar();
  const [asking, setAsking] = useState(false);

  const handleConfirm = async () => {
    try {
      await onDelete();
      hapticFeedback.notificationOccurred.ifAvailable("success");
      show({ title: done });
      onDeleted();
    } catch (error) {
      console.error(failed, error);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: failed });
    }
  };

  return (
    <>
      <Button
        variant="destructive-secondary"
        loading={pending}
        onClick={() => {
          hapticFeedback.impactOccurred.ifAvailable("medium");
          setAsking(true);
        }}
      >
        Delete
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={title}
        description={description}
        action="Delete"
        destructive
        onConfirm={handleConfirm}
      />
    </>
  );
};
