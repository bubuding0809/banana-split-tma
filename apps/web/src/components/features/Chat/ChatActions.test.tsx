import type { ReactNode } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import ChatActions from "./ChatActions";

afterEach(() => cleanup());

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    search,
  }: {
    children?: ReactNode;
    to: string;
    search?: { title?: string };
  }) => (
    <a data-to={to} data-title={search?.title}>
      {children}
    </a>
  ),
}));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { impactOccurred: vi.fn() },
}));

const labels = (container: HTMLElement) =>
  [...container.querySelectorAll("a")].map((link) => link.textContent);

describe("ChatActions", () => {
  it("links to snapshots, payments and the expense form", () => {
    const { container } = render(
      <ChatActions chatId={-100} selectedTab="balance" canPay />
    );
    const link = (name: string) => screen.getByText(name).closest("a")!;
    expect(link("Snapshots").dataset.to).toBe("/chat/$chatId/snapshots");
    expect(link("Pay").dataset.to).toBe("/chat/$chatId/record-payment");
    expect(link("Pay").dataset.title).toBe("💸 Record payment");
    expect(link("Add expense").dataset.to).toBe("/chat/$chatId/add-expense");

    // Primary action sits on the right, per Telegram's bottom-bar convention.
    expect(labels(container)).toEqual(["Snapshots", "Pay", "Add expense"]);
  });

  it("has no Pay in a personal chat", () => {
    const { container } = render(
      <ChatActions chatId={100} selectedTab="balance" />
    );
    expect(labels(container)).toEqual(["Snapshots", "Add expense"]);
  });
});
