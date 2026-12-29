import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Check, QrCode } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { trpc } from "@/utils/trpc";

interface AskForNumberProps {
  userId: number;
  /** Without one, for what is owed in all groups. */
  chatId?: number;
  firstName: string;
}

/** Where the QR code would be: has the bot ask for a number, once. */
const AskForNumber = ({ userId, chatId, firstName }: AskForNumberProps) => {
  const { show } = useSnackbar();
  const utils = trpc.useUtils();
  const { data: status } = trpc.user.getNumberAsk.useQuery({ userId });
  const ask = trpc.user.askForNumber.useMutation({
    onSuccess: () => {
      hapticFeedback.notificationOccurred.ifAvailable("success");
      utils.user.getNumberAsk.setData({ userId }, "asked");
    },
    onError: () => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: `Couldn't ask ${firstName}. Please try again later.` });
      void utils.user.getNumberAsk.invalidate({ userId });
    },
  });

  if (!status || status === "no") return null;
  const isAsked = status === "asked";

  return (
    <Section>
      <SectionContent>
        <Cell>
          <CellMedia className="text-muted-foreground">
            <QrCode strokeWidth={1.8} />
          </CellMedia>
          <CellContent>
            <CellTitle>No PayNow yet</CellTitle>
            <CellCaption role={isAsked ? "status" : undefined}>
              {isAsked ? `${firstName} will see it` : `Ask ${firstName} for it`}
            </CellCaption>
          </CellContent>
          <CellAction>
            {isAsked ? (
              <span className="text-muted-foreground starting:opacity-0 flex items-center gap-1 transition-opacity duration-300">
                Asked <Check aria-hidden className="text-success size-5" />
              </span>
            ) : (
              <Button
                size="sm"
                loading={ask.isPending}
                onClick={() => ask.mutate({ userId, chatId })}
              >
                Ask
              </Button>
            )}
          </CellAction>
        </Cell>
      </SectionContent>
    </Section>
  );
};

export default AskForNumber;
