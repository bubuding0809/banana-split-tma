import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Check } from "lucide-react";
import {
  Cell,
  CellAction,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import CurrencyFlag from "@/components/ui/CurrencyFlag";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";

interface CurrencySubPageProps {
  chatId: number;
}

export default function CurrencySubPage({ chatId }: CurrencySubPageProps) {
  const navigate = useNavigate();
  const trpcUtils = trpc.useUtils();

  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { data: currencies, status } =
    trpc.currency.getSupportedCurrencies.useQuery({});

  const updateChat = trpc.chat.updateChat.useMutation({
    onMutate: ({ baseCurrency }) => {
      trpcUtils.chat.getChat.setData({ chatId }, (prev) =>
        prev
          ? { ...prev, baseCurrency: baseCurrency ?? prev.baseCurrency }
          : prev
      );
    },
    onSuccess: () => trpcUtils.chat.getChat.invalidate({ chatId }),
  });

  useBackButton(() => {
    hapticFeedback.notificationOccurred("success");
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
    });
  });

  const select = (code: string) => {
    if (chat?.baseCurrency === code) return;
    hapticFeedback.notificationOccurred("success");
    updateChat.mutate({ chatId, baseCurrency: code });
  };

  const all = currencies ?? [];
  const selected = all.find((c) => c.code === chat?.baseCurrency);
  const others = all.filter((c) => c.code !== chat?.baseCurrency);

  return (
    <TelegramScreen className="pb-8">
      <Section>
        <SectionHeader>Selected</SectionHeader>
        <SectionContent>
          {status === "pending" || !selected ? (
            <SkeletonRow />
          ) : (
            <CurrencyRow currency={selected} selected />
          )}
        </SectionContent>
      </Section>

      <Section>
        <SectionHeader>All currencies</SectionHeader>
        <SectionContent>
          {status === "pending"
            ? Array.from({ length: 8 }, (_, i) => (
                <SkeletonRow key={`skeleton-${i}`} />
              ))
            : others.map((c) => (
                <CurrencyRow
                  key={c.code}
                  currency={c}
                  onClick={() => select(c.code)}
                />
              ))}
        </SectionContent>
        <SectionFooter>
          Used as the base currency for splits in this chat.
        </SectionFooter>
      </Section>
    </TelegramScreen>
  );
}

const ROW_CLASS = "min-h-[58px] py-[9px]";
const FLAG_SIZE = 30;

interface CurrencyRowProps {
  currency: {
    code: string;
    name: string;
    symbol: string;
    flagEmoji: string;
    countryCode: string;
  };
  selected?: boolean;
  onClick?: () => void;
}

function CurrencyRow({
  currency,
  selected = false,
  onClick,
}: CurrencyRowProps) {
  return (
    <Cell
      className={ROW_CLASS}
      render={onClick && <button type="button" onClick={onClick} />}
    >
      <CellMedia>
        <CurrencyFlag
          countryCode={currency.countryCode}
          flagEmoji={currency.flagEmoji}
          size={FLAG_SIZE}
        />
      </CellMedia>
      <CellContent>
        <CellTitle>{currency.name}</CellTitle>
        <CellDescription>
          {`${currency.code} · ${currency.symbol ?? ""}`}
        </CellDescription>
      </CellContent>
      {selected && (
        <CellAction className="text-primary">
          <Check
            role="img"
            aria-label="Selected"
            className="size-[22px]"
            strokeWidth={2.4}
          />
        </CellAction>
      )}
    </Cell>
  );
}

function SkeletonRow() {
  return (
    <Cell className={ROW_CLASS}>
      <CellMedia>
        <Skeleton className="size-[30px] rounded-full" />
      </CellMedia>
      <CellContent className="gap-2">
        <Skeleton className="w-36" />
        <Skeleton className="w-16" />
      </CellContent>
    </Cell>
  );
}
