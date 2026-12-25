import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import BalanceSummary, { computeBalanceTotals } from "./BalanceSummary";

afterEach(() => cleanup());

describe("computeBalanceTotals", () => {
  it("splits nets into owe and owed without float drift", () => {
    expect(computeBalanceTotals([-31.81, -2.94, 2408.29, 0.1, 0.2])).toEqual({
      owe: 34.75,
      owed: 2408.59,
      net: 2373.84,
    });
  });

  it("adds up after rounding, as it is shown", () => {
    expect(computeBalanceTotals([-105.13, -10.4348, 520, 102.6087])).toEqual({
      owe: 115.56,
      owed: 622.61,
      net: 507.05,
    });
  });

  it("returns zeros for no counterparties", () => {
    expect(computeBalanceTotals([])).toEqual({ owe: 0, owed: 0, net: 0 });
  });
});

const net = () =>
  screen.getByTestId("balance-net").textContent?.replace(/\s/g, " ");

describe("BalanceSummary", () => {
  it("says in words which way the total goes", () => {
    render(<BalanceSummary nets={[-34.75, 5073.64]} currency="SGD" />);
    expect(screen.getByText("You’re owed overall")).toBeTruthy();
    expect(net()).toBe("SGD 5,038.89");
    cleanup();
    render(<BalanceSummary nets={[-58.2]} currency="USD" />);
    expect(screen.getByText("You owe overall")).toBeTruthy();
    expect(net()).toBe("$58.20");
  });

  it("normalises slice flex-grow so sub-1 totals still fill the track", () => {
    render(<BalanceSummary nets={[-0.3, 0.2]} currency="USD" />);
    const bar = screen.getByRole("img", {
      name: "You owe $0.30, you are owed $0.20",
    });
    expect(
      [...bar.children].map((slice) => (slice as HTMLElement).style.flexGrow)
    ).toEqual(["60", "40"]);
  });

  it("tells even apart from settled", () => {
    render(<BalanceSummary nets={[-1, 1.004]} currency="USD" />);
    expect(screen.getByText("You’re even")).toBeTruthy();
    expect(net()).toBe("$0.00");
    cleanup();
    render(<BalanceSummary nets={[]} currency="USD" />);
    expect(screen.getByText("Your balance")).toBeTruthy();
  });

  it("shows no number when a part of it is missing", () => {
    render(<BalanceSummary nets={[10]} currency="USD" unavailable />);
    expect(screen.queryByTestId("balance-net")).toBeNull();
    expect(screen.getByText(/isn’t available/)).toBeTruthy();
  });
});
