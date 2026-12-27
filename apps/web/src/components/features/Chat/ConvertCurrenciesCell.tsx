import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowLeftRight } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Cell,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { trpc } from "@/utils/trpc";
import ConvertCurrenciesDrawer, {
  type ConversionHandlers,
} from "./ConvertCurrenciesDrawer";

interface Props extends ConversionHandlers {
  chatId: number;
}

export default function ConvertCurrenciesCell({ chatId, ...handlers }: Props) {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const [open, setOpen] = useState(false);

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
        .map(({ currency }) => currency)
        .sort(
          (a, b) =>
            Number(a.code === baseCurrency) - Number(b.code === baseCurrency)
        ),
    [withBalance, baseCurrency]
  );

  if (!userId || !baseCurrency) return null;

  return (
    <>
      {currencies.length > 0 && (
        // Stays in reach above a long list, which fades out under it.
        <Section className="bg-background after:from-background after:bg-linear-to-b sticky top-0 z-10 mb-2 pb-1 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-4 after:to-transparent">
          <SectionContent>
            <Cell
              render={
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => {
                    hapticFeedback.impactOccurred.ifAvailable("light");
                    setOpen(true);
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
          </SectionContent>
        </Section>
      )}
      {/* Stays when nothing is left to convert, to finish what it shows. */}
      <ConvertCurrenciesDrawer
        chatId={chatId}
        open={open}
        onOpenChange={setOpen}
        baseCurrency={baseCurrency}
        currencies={currencies.map(({ code }) => code)}
        {...handlers}
      />
    </>
  );
}
