import { act, cleanup, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBackButton } from "@/hooks/useBackButton";
import { useBottomButton } from "@/hooks/useBottomButton";
import * as sdk from "@/test/telegramSdk";
import TelegramDrawer from "./TelegramDrawer";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));

const leave = vi.fn();
const next = vi.fn();
const Page = ({ initial = true }: { initial?: boolean }) => {
  const [open, setOpen] = useState(initial);
  useBackButton(leave);
  useBottomButton("main", { text: "Next", onClick: next });
  return (
    <TelegramDrawer open={open} onOpenChange={setOpen} title="Rename">
      Body {String(open)}
    </TelegramDrawer>
  );
};

describe("TelegramDrawer", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    cleanup();
    expect(sdk.backButton.isVisible()).toBe(false);
    expect(sdk.mainButton.isVisible()).toBe(false);
  });

  it("closes on Back first, and leaves the page on the next Back", async () => {
    render(<Page />);
    expect(sdk.backButton.show).toHaveBeenCalledTimes(1);
    act(() => sdk.backButton.tap());
    expect(leave).not.toHaveBeenCalled();
    act(() => sdk.backButton.tap());
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it("hides Telegram's own buttons while open", () => {
    render(<Page />);
    expect(sdk.mainButton.isVisible()).toBe(false);
    act(() => sdk.backButton.tap());
    expect(sdk.mainButton.params).toMatchObject({
      text: "Next",
      isVisible: true,
    });
    act(() => sdk.mainButton.tap());
    expect(next).toHaveBeenCalledOnce();
  });

  it("stops Telegram's swipe to close only while open", () => {
    render(<Page />);
    expect(
      sdk.swipeBehavior.disableVertical.ifAvailable
    ).toHaveBeenCalledOnce();
    expect(sdk.swipeBehavior.enableVertical.ifAvailable).not.toHaveBeenCalled();
    act(() => sdk.backButton.tap());
    expect(sdk.swipeBehavior.enableVertical.ifAvailable).toHaveBeenCalledOnce();
  });

  it("does nothing while closed", () => {
    render(<Page initial={false} />);
    expect(
      sdk.swipeBehavior.disableVertical.ifAvailable
    ).not.toHaveBeenCalled();
    expect(screen.queryByText("Rename")).toBeNull();
  });

  it("hides the Back button when the page goes away", () => {
    const { unmount } = render(<Page />);
    unmount();
    expect(sdk.backButton.hide.ifAvailable).toHaveBeenCalledTimes(1);
  });
});
