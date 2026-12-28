import { hapticFeedback } from "@telegram-apps/sdk-react";
import { type ReactNode, useState } from "react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellContent,
  CellLabel,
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
import type { SplitModeType } from "../Expense/AddExpenseForm.type";
import { SPLIT_LABEL } from "../Expense/splitModes";
import SplitPicture from "../Expense/SplitPicture";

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

interface DetailsSummaryProps {
  picture: ReactNode;
  title: string;
  /** Left out when the picture already shows it. */
  amount?: string;
  /** The smaller facts, like the date. */
  caption: string;
}

/** What it is, and how much. Goes first. */
export const DetailsSummary = ({
  picture,
  title,
  amount,
  caption,
}: DetailsSummaryProps) => (
  <div className="mx-4 mb-5 flex flex-col items-center text-center">
    {picture}
    <h2 className="text-heading wrap-anywhere mt-3 font-semibold">{title}</h2>
    {amount && (
      <p className="text-hero wrap-anywhere font-bold tabular-nums">{amount}</p>
    )}
    <p className="text-callout text-muted-foreground mt-1">{caption}</p>
  </div>
);

/** One or two facts next to each other, with a line in between. */
export const Halves = ({ children }: { children: ReactNode }) => (
  <div className="divide-border grid auto-cols-fr grid-flow-col divide-x py-3">
    {children}
  </div>
);

export const HalvesCard = ({ children }: { children: ReactNode }) => (
  <Section className="mb-3">
    <SectionContent>
      <Halves>{children}</Halves>
    </SectionContent>
  </Section>
);

interface HalfProps {
  label?: string;
  media?: ReactNode;
  children: ReactNode;
}

export const Half = ({ label, media, children }: HalfProps) => (
  <div className="flex min-w-0 items-center gap-2.5 px-4">
    {media}
    <div className="min-w-0 flex-1">
      {label && (
        <div className="text-footnote text-muted-foreground">{label}</div>
      )}
      <div className="wrap-anywhere font-semibold tabular-nums">{children}</div>
    </div>
  </div>
);

interface PersonProps {
  chatId: number;
  userId: number;
}

export const PersonHalf = ({
  label,
  chatId,
  userId,
}: PersonProps & { label: string }) => {
  const { name, loading } = useMemberName(chatId, userId);
  return (
    <Half label={label} media={<MemberAvatar userId={userId} size={36} />}>
      {loading ? (
        <Skeleton className="w-20" />
      ) : (
        <span className="block truncate">{name}</span>
      )}
    </Half>
  );
};

const PersonCell = ({
  chatId,
  userId,
  amount,
}: PersonProps & { amount?: string }) => {
  const { isYou, name, loading } = useMemberName(chatId, userId);
  return (
    <Cell className={cn(isYou && "font-semibold")}>
      <CellMedia>
        <MemberAvatar userId={userId} size={30} />
      </CellMedia>
      <CellContent>
        <CellTitle>{loading ? <Skeleton className="w-28" /> : name}</CellTitle>
      </CellContent>
      {amount && <CellAside>{amount}</CellAside>}
    </Cell>
  );
};

interface SplitListProps {
  chatId: number;
  mode: SplitModeType;
  /** In this order. Without an amount when it is not known. */
  people: { userId: number; amount?: string }[];
}

/** How it was split, then what that makes for each person. */
export const SplitList = ({ chatId, mode, people }: SplitListProps) => (
  <Section className="mb-3">
    <SectionContent>
      <Cell>
        {/* A little larger than the avatars below, on the same middle. */}
        <CellMedia className="[&>svg]:-mx-[3px] [&>svg]:size-9">
          <SplitPicture mode={mode} opens="on-mount" />
        </CellMedia>
        <CellContent>
          <CellTitle className="font-semibold">{SPLIT_LABEL[mode]}</CellTitle>
        </CellContent>
        <CellAction>
          {people.length} {people.length === 1 ? "person" : "people"}
        </CellAction>
      </Cell>
      {people.map(({ userId, amount }) => (
        <PersonCell
          key={userId}
          chatId={chatId}
          userId={userId}
          amount={amount}
        />
      ))}
    </SectionContent>
  </Section>
);

export const NoteCard = ({ children }: { children: string }) => (
  <Section className="mb-3">
    <SectionContent>
      <Cell>
        <CellContent>
          <CellLabel className="text-muted-foreground">Note</CellLabel>
          <CellTitle wrap>{children}</CellTitle>
        </CellContent>
      </Cell>
    </SectionContent>
  </Section>
);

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
