import { useEffect, useMemo } from "react";
import {
  hapticFeedback,
  mainButton,
  secondaryButton,
} from "@telegram-apps/sdk-react";
import {
  Cell,
  CellAction,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { trpc } from "@/utils/trpc";
import CurrencyFlag from "./CurrencyFlag";

interface CurrencyOption {
  code: string;
  name: string;
  flagEmoji: string;
  countryCode: string;
}

interface CurrencyDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedCurrency?: string;
  onCurrencySelect: (currencyCode: string) => void;
  /** Currency codes to show at the top. */
  featuredCurrencies?: string[];
  /** Needs `userId` and `chatId`. */
  showRecentlyUsed?: boolean;
  maxRecentlyUsed?: number;
  userId?: number;
  chatId?: number;
  showOthers?: boolean;
  footerMessage?: string;
}

const DEFAULT_FEATURED = ["USD", "SGD"];

/** `CurrencySelectionModal` for pages that use @repo/ui. */
const CurrencyDrawer = ({
  open,
  onOpenChange,
  selectedCurrency,
  onCurrencySelect,
  featuredCurrencies = DEFAULT_FEATURED,
  showRecentlyUsed = true,
  showOthers = true,
  maxRecentlyUsed = 6,
  userId,
  chatId,
  footerMessage = `That’s all the currencies we support for now!`,
}: CurrencyDrawerProps) => {
  const { data: supportedCurrencies, isLoading } =
    trpc.currency.getSupportedCurrencies.useQuery({});

  const { data: currenciesWithBalance } =
    trpc.currency.getCurrenciesWithBalance.useQuery(
      { userId: userId!, chatId: chatId! },
      { enabled: showRecentlyUsed && !!userId && !!chatId }
    );

  const { featured, recentlyUsed, others } = useMemo(() => {
    const supported: CurrencyOption[] = supportedCurrencies ?? [];
    const byCode = new Map(supported.map((c) => [c.code, c]));

    const featured = featuredCurrencies.flatMap(
      (code) => byCode.get(code) ?? []
    );
    const recentlyUsed: CurrencyOption[] =
      showRecentlyUsed && supportedCurrencies
        ? (currenciesWithBalance ?? [])
            .slice(0, maxRecentlyUsed)
            .filter(
              ({ currency }) => !featuredCurrencies.includes(currency.code)
            )
            .map(({ currency }) => ({
              code: currency.code,
              name: currency.name,
              flagEmoji: currency.flagEmoji,
              countryCode: byCode.get(currency.code)?.countryCode || "XX",
            }))
        : [];
    const usedCodes = new Set([
      ...featuredCurrencies,
      ...recentlyUsed.map((c) => c.code),
    ]);
    return {
      featured,
      recentlyUsed,
      others: supported.filter((c) => !usedCodes.has(c.code)),
    };
  }, [
    supportedCurrencies,
    featuredCurrencies,
    showRecentlyUsed,
    currenciesWithBalance,
    maxRecentlyUsed,
  ]);

  // Telegram draws its native buttons over the drawer. Hide them while it is
  // open, so nobody taps "Next" to confirm a currency, then restore them.
  useEffect(() => {
    if (!open) return;
    const prevMainVisible = mainButton.isVisible();
    const prevSecondaryVisible = secondaryButton.isVisible();
    mainButton.setParams.ifAvailable({ isVisible: false });
    secondaryButton.setParams.ifAvailable({ isVisible: false });
    return () => {
      mainButton.setParams.ifAvailable({ isVisible: prevMainVisible });
      secondaryButton.setParams.ifAvailable({
        isVisible: prevSecondaryVisible,
      });
    };
  }, [open]);

  const handleCurrencySelect = (currencyCode: string) => {
    onCurrencySelect(currencyCode);
    onOpenChange(false);
    hapticFeedback.notificationOccurred("success");
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) hapticFeedback.impactOccurred("light");
        onOpenChange(next);
      }}
      title="Choose Currency"
    >
      <DrawerBody>
        <RadioGroup
          aria-label="Currency"
          value={selectedCurrency ?? ""}
          onValueChange={(code) => handleCurrencySelect(String(code))}
        >
          <CurrencySection title="Featured Currencies" currencies={featured} />
          <CurrencySection
            title="Recently used currencies"
            currencies={recentlyUsed}
          />
          {showOthers && (
            <CurrencySection
              title={
                featured.length > 0 || recentlyUsed.length > 0
                  ? "Other currencies"
                  : undefined
              }
              currencies={others}
            />
          )}
        </RadioGroup>

        {isLoading && (
          <Section>
            <SectionContent>
              <Cell>
                <CellContent>
                  <CellTitle>Loading currencies...</CellTitle>
                </CellContent>
              </Cell>
            </SectionContent>
          </Section>
        )}

        <p className="text-caption text-section-label mx-8 mb-3 text-center">
          {footerMessage}
        </p>
      </DrawerBody>
    </TelegramDrawer>
  );
};

interface CurrencySectionProps {
  title?: string;
  currencies: CurrencyOption[];
}

const CurrencySection = ({ title, currencies }: CurrencySectionProps) =>
  currencies.length > 0 && (
    <Section>
      {title && <SectionHeader>{title}</SectionHeader>}
      <SectionContent>
        {currencies.map(({ code, name, flagEmoji, countryCode }) => (
          <Cell key={code} render={<label />}>
            <CellMedia variant="avatar">
              <CurrencyFlag countryCode={countryCode} flagEmoji={flagEmoji} />
            </CellMedia>
            <CellContent>
              <CellTitle>{name}</CellTitle>
              <CellDescription>{code}</CellDescription>
            </CellContent>
            <CellAction>
              <RadioGroupItem value={code} />
            </CellAction>
          </Cell>
        ))}
      </SectionContent>
    </Section>
  );

export default CurrencyDrawer;
