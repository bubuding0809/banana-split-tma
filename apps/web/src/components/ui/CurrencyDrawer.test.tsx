import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CurrencyDrawer from "./CurrencyDrawer";

const currency = (code: string) => ({
  code,
  name: `${code} name`,
  flagEmoji: "",
  countryCode: "xx",
});

const queries = vi.hoisted(() => ({
  supported: vi.fn(),
  withBalance: vi.fn(),
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    currency: {
      getSupportedCurrencies: { useQuery: queries.supported },
      getCurrenciesWithBalance: { useQuery: queries.withBalance },
    },
  },
}));
vi.mock("@/components/telegram/TelegramDrawer", async () => {
  const { Drawer, DrawerContent } = await import("@repo/ui/components/drawer");
  return {
    default: ({ children }: { children: React.ReactNode }) => (
      <Drawer open>
        <DrawerContent>{children}</DrawerContent>
      </Drawer>
    ),
  };
});
const button = vi.hoisted(() => () => ({
  isVisible: () => true,
  setParams: { ifAvailable: vi.fn() },
}));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { notificationOccurred: vi.fn(), impactOccurred: vi.fn() },
  mainButton: button(),
  secondaryButton: button(),
}));

const sections = () =>
  screen.getAllByRole("heading").map((heading) => [
    heading.textContent,
    within(heading.parentElement!)
      .getAllByRole("radio")
      .map((radio) => radio.closest("label")?.textContent),
  ]);

describe("CurrencyDrawer", () => {
  afterEach(cleanup);

  it("lists each currency once, under the first section that has it", async () => {
    queries.supported.mockReturnValue({
      data: ["EUR", "JPY", "SGD", "USD"].map(currency),
    });
    queries.withBalance.mockReturnValue({
      data: ["SGD", "JPY"].map((code) => ({ currency: currency(code) })),
    });
    render(
      <CurrencyDrawer
        open
        onOpenChange={vi.fn()}
        onCurrencySelect={vi.fn()}
        userId={1}
        chatId={2}
      />
    );
    await screen.findAllByRole("radio");
    expect(sections()).toEqual([
      ["Featured Currencies", ["USD nameUSD", "SGD nameSGD"]],
      ["Recently used currencies", ["JPY nameJPY"]],
      ["Other currencies", ["EUR nameEUR"]],
    ]);
  });
});
