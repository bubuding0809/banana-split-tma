import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import SummaryCard, { computeBalanceTotals } from "./SummaryCard";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("../Snapshot/SnapshotsLink", () => ({ default: () => null }));

// Shows the total at once, without counting up to it.
vi.stubGlobal("matchMedia", () => ({ matches: true }));

afterEach(() => cleanup());

describe("computeBalanceTotals", () => {
  it("splits nets into owe and owed without float drift", () => {
    expect(computeBalanceTotals([-31.81, -2.94, 2408.29, 0.1, 0.2])).toEqual({
      owe: 34.75,
      owed: 2408.59,
      net: 2373.84,
    });
  });

  it("returns zeros for no counterparties", () => {
    expect(computeBalanceTotals([])).toEqual({ owe: 0, owed: 0, net: 0 });
  });
});

const show = (nets?: number[]) =>
  render(
    <SummaryCard
      chatId={1}
      title="All groups"
      totals={nets && computeBalanceTotals(nets)}
      currency="SGD"
      settingsLabel="Open your settings"
      onSettings={() => {}}
    />
  );

describe("SummaryCard", () => {
  it("shows the signed net and both sides", () => {
    show([-34.75, 5073.64]);
    expect(screen.getByTestId("balance-net").textContent).toBe("+5,038.89");
    expect(screen.getByTestId("balance-owe").textContent).toContain("34.75");
    expect(screen.getByTestId("balance-owed").textContent).toContain(
      "5,073.64"
    );
    expect(screen.getByText("SGD")).toBeTruthy();
  });

  it("leaves out the side with nothing on it", () => {
    show([-58.2]);
    expect(screen.getByTestId("balance-net").textContent).toBe("−58.20");
    expect(screen.queryByTestId("balance-owed")).toBeNull();
  });

  it("does not sign a net that rounds to 0.00", () => {
    show([-1, 1.004]);
    expect(screen.getByTestId("balance-net").textContent).toBe("0.00");
  });

  it("says so when all is settled, but not while it loads", () => {
    show();
    expect(screen.queryByText(/All settled/)).toBeNull();
    cleanup();
    show([]);
    expect(screen.getByText(/All settled/)).toBeTruthy();
  });
});
