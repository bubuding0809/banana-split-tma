import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import PageActions from "./PageActions";

afterEach(() => cleanup());

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, search }: any) => (
    <a data-to={to} data-title={search?.title}>
      {children}
    </a>
  ),
}));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { impactOccurred: vi.fn() },
}));

describe("PageActions", () => {
  it("renders Pay (left) and Expense (right, primary) links", () => {
    const { container } = render(
      <PageActions chatId={-100} selectedTab="balance" canPay />
    );
    const pay = screen.getByText("Pay").closest("a")!;
    const add = screen.getByText("Expense").closest("a")!;
    expect(add.getAttribute("data-to")).toBe("/chat/$chatId/add-expense");
    expect(pay.getAttribute("data-to")).toBe("/chat/$chatId/record-payment");
    expect(pay.getAttribute("data-title")).toBe("💸 Record payment");

    // Primary action sits on the right, per Telegram's bottom-bar convention.
    const links = Array.from(container.querySelectorAll("a"));
    expect(links.map((l) => l.textContent)).toEqual(["Pay", "Expense"]);
  });

  it("has no Pay on your own page", () => {
    render(<PageActions chatId={1} selectedTab="balance" />);
    expect(screen.queryByText("Pay")).toBeNull();
    expect(screen.getByText("Add expense")).toBeTruthy();
  });
});
