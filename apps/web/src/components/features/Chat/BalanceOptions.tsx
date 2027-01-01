import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import {
  ArrowLeftRight,
  ChevronsUpDown,
  SlidersHorizontal,
  WandSparkles,
} from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Badge } from "@repo/ui/components/badge";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Switch } from "@repo/ui/components/switch";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { trpc } from "@/utils/trpc";
import ConvertCurrenciesDrawer, {
  type ConversionHandlers,
} from "./ConvertCurrenciesDrawer";
import SimplifyDebtsDrawer from "./SimplifyDebtsDrawer";

/** More codes than this do not fit next to the other pill. */
const MAX_CODES = 2;

const OptionPill = ({
  color,
  icon,
  children,
}: {
  color: IconTileColor;
  icon: ReactNode;
  children: ReactNode;
}) => (
  <Badge
    variant="muted"
    size="label"
    className="h-7 gap-[5px] rounded-full py-0 pl-1 pr-[9px] max-[385px]:gap-1 max-[385px]:pr-1.5 max-[385px]:text-[12px]"
  >
    <IconTile color={color} className="size-5 rounded-full [&>svg]:size-3">
      {icon}
    </IconTile>
    {children}
  </Badge>
);

interface BalanceOptionsProps extends ConversionHandlers {
  chatId: number;
  isSimplified: boolean;
}

/** How the group's balances are shown: simplified, and in which currencies. */
const BalanceOptions = ({
  chatId,
  isSimplified,
  ...handlers
}: BalanceOptionsProps) => {
  // * Hooks =======================================================================================
  const userId = useSignal(initData.user)?.id ?? 0;
  const { show } = useSnackbar();
  const [open, setOpen] = useState<
    "options" | "simplify" | "undo" | "convert" | null
  >(null);
  const closes = (isOpen: boolean) => !isOpen && setOpen(null);

  // * Queries =====================================================================================
  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { data: withBalance } = trpc.currency.getCurrenciesWithBalance.useQuery(
    { userId, chatId },
    { enabled: !!userId }
  );
  const baseCurrency = chat?.baseCurrency;
  // The usual currency goes last: mostly the others are converted into it.
  const currencies = useMemo(
    () =>
      (withBalance ?? [])
        .map(({ currency }) => currency.code)
        .sort(
          (a, b) => Number(a === baseCurrency) - Number(b === baseCurrency)
        ),
    [withBalance, baseCurrency]
  );

  // * Mutations ===================================================================================
  const utils = trpc.useUtils();
  const updateChat = trpc.chat.updateChat.useMutation({
    onMutate: ({ debtSimplificationEnabled }) => {
      if (debtSimplificationEnabled === undefined) return;
      void utils.chat.getChat.cancel({ chatId });
      utils.chat.getChat.setData(
        { chatId },
        (chat) => chat && { ...chat, debtSimplificationEnabled }
      );
    },
    onSettled: () => utils.chat.getChat.invalidate({ chatId }),
    onError: (error) => {
      console.error("Error updating chat debt simplification", error.message);
      show({
        title:
          "Something went wrong updating debt simplification, please try again later.",
      });
    },
  });
  const toggleSimplified = () => {
    updateChat.mutate({ chatId, debtSimplificationEnabled: !isSimplified });
    hapticFeedback.notificationOccurred.ifAvailable("success");
  };

  if (!userId || !baseCurrency) return null;

  const more = currencies.length - MAX_CODES;
  const codes =
    currencies.slice(0, MAX_CODES).join(", ") + (more > 0 ? ` +${more}` : "");

  return (
    <>
      {/* Stays in reach above a long list, which fades out under it. */}
      <Section className="bg-background after:from-background after:bg-linear-to-b sticky top-0 z-10 mb-2 pb-1 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-4 after:to-transparent">
        <SectionContent>
          <Cell
            render={
              <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`Balance options: ${isSimplified ? "simplified" : "not simplified"}${currencies.length > 0 ? `, ${currencies.join(", ")}` : ""}`}
                onClick={() => {
                  hapticFeedback.impactOccurred.ifAvailable("light");
                  setOpen("options");
                }}
              />
            }
          >
            <CellMedia className="max-[385px]:w-10">
              <IconTile color="gray">
                <SlidersHorizontal />
              </IconTile>
            </CellMedia>
            <CellContent className="-my-1 flex-row gap-[5px] max-[385px]:gap-[3px]">
              <OptionPill
                color={isSimplified ? "blue" : "gray"}
                icon={<WandSparkles strokeWidth={2.4} />}
              >
                {isSimplified ? "Simplified" : "Not simplified"}
              </OptionPill>
              {codes && (
                <OptionPill
                  color="cyan"
                  icon={<ArrowLeftRight strokeWidth={2.4} />}
                >
                  {codes}
                </OptionPill>
              )}
            </CellContent>
            <CellAction className="max-[385px]:ml-1.5">
              <ChevronsUpDown className="size-[18px]" />
            </CellAction>
          </Cell>
        </SectionContent>
      </Section>

      <TelegramDrawer
        open={open === "options"}
        onOpenChange={closes}
        title="Balance options"
      >
        <DrawerBody>
          <Section>
            <SectionContent>
              <Cell render={<label />}>
                <CellMedia>
                  <IconTile color="blue">
                    <WandSparkles />
                  </IconTile>
                </CellMedia>
                <CellContent>
                  <CellTitle>Simplify debts</CellTitle>
                  <CellCaption>Combine debts to simplify payments</CellCaption>
                </CellContent>
                <CellAction>
                  <Switch
                    aria-label="Simplify debts"
                    checked={isSimplified}
                    onCheckedChange={() =>
                      setOpen(isSimplified ? "undo" : "simplify")
                    }
                  />
                </CellAction>
              </Cell>
              {currencies.length > 0 && (
                <Cell
                  render={
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        hapticFeedback.impactOccurred.ifAvailable("light");
                        setOpen("convert");
                      }}
                    />
                  }
                >
                  <CellMedia>
                    <IconTile color="green">
                      <ArrowLeftRight />
                    </IconTile>
                  </CellMedia>
                  <CellContent>
                    <CellTitle>Convert currencies</CellTitle>
                  </CellContent>
                  <CellChevron />
                </Cell>
              )}
            </SectionContent>
          </Section>
        </DrawerBody>
      </TelegramDrawer>

      <SimplifyDebtsDrawer
        open={open === "simplify"}
        onOpenChange={closes}
        onConfirm={toggleSimplified}
      />
      <ConfirmDialog
        open={open === "undo"}
        onOpenChange={closes}
        title="⚠️ Disable debt simplification?"
        description="Reverting to individual debts might complicate the group's balances, make sure to have consulted with the group before proceeding."
        action="OK"
        onConfirm={toggleSimplified}
      />
      {/* Stays when nothing is left to convert, to finish what it shows. */}
      <ConvertCurrenciesDrawer
        chatId={chatId}
        open={open === "convert"}
        onOpenChange={closes}
        baseCurrency={baseCurrency}
        currencies={currencies}
        {...handlers}
      />
    </>
  );
};

export default BalanceOptions;
