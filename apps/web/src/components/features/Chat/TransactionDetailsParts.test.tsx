import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trpcMock } from "@/test/trpcMock";
import {
  DetailsSummary,
  HalvesCard,
  PersonHalf,
  SplitList,
  StakeHalf,
} from "./TransactionDetailsParts";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const ME = 1;
const rows = () =>
  [...document.querySelectorAll('[data-slot="cell"]')].map(
    (row) => row.textContent
  );

describe("transaction details parts", () => {
  beforeEach(() => {
    trpcMock.queries["telegram.getChatMember"] = {
      user: { first_name: "Alex" },
    };
  });
  afterEach(() => {
    cleanup();
    trpcMock.reset();
  });

  it("names the split, then the people in the order given", () => {
    render(
      <SplitList
        chatId={100}
        mode="EQUAL"
        people={[
          { userId: ME, amount: "$20.00" },
          { userId: 2, amount: "$40.00" },
        ]}
      />
    );
    expect(rows()).toEqual([
      "Split equally2 people",
      expect.stringMatching(/You\$20\.00$/),
      expect.stringMatching(/Alex\$40\.00$/),
    ]);
  });

  it("counts one person, and shows no amount it was not given", () => {
    render(<SplitList chatId={100} mode="SHARES" people={[{ userId: ME }]} />);
    expect(rows()).toEqual([
      "Split by shares1 person",
      expect.stringMatching(/You$/),
    ]);
  });

  it("calls you You, and waits for the name of someone else", () => {
    trpcMock.reset();
    render(
      <HalvesCard>
        <PersonHalf label="Paid by" chatId={100} userId={ME} />
        <PersonHalf label="Owed to" chatId={100} userId={2} />
      </HalvesCard>
    );
    expect(screen.getByText("Paid by")).toBeTruthy();
    expect(screen.getByText("You")).toBeTruthy();
    expect(document.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(1);
    expect(document.body.textContent).not.toContain("User 2");
  });

  it("makes a long amount smaller, so that it stays on one line", () => {
    const amount = (text: string) => {
      render(
        <DetailsSummary picture={null} title="" amount={text} caption="" />
      );
      return screen.getByText(text).className;
    };
    expect(amount("SGD 1,234.56")).toContain("text-hero");
    expect(amount("IDR 128,450,000.00")).toContain("text-title");
  });

  it("breaks a long share after the currency, not inside the number", () => {
    const stake = { label: "Your share", amount: 64225000 } as const;
    render(<StakeHalf stake={stake} currency="IDR" />);
    // A normal space. The one from the formatter does not break.
    expect(screen.getByText("IDR 64,225,000.00").textContent).toBe(
      "IDR 64,225,000.00"
    );
  });
});
