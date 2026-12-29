import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Door from "./Door";

const mocks = vi.hoisted(() => ({
  requestWriteAccess: vi.fn(),
  openTelegramLink: vi.fn(),
}));
vi.mock("@telegram-apps/sdk-react", async () => ({
  ...(await import("@/test/telegramSdk")),
  ...mocks,
}));
vi.mock("@/utils/paintTelegram", () => ({ paintTelegram: vi.fn() }));
vi.mock("./leave", () => ({ leave: async () => {} }));
vi.mock("@repo/wrapped/Banana", () => ({
  default: ({ name }: { name: string }) => <i data-testid={name} />,
  preloadBanana: vi.fn(),
}));

const on = { onEnter: vi.fn(), onCheck: vi.fn(), onLeft: vi.fn() };
const props = { isNew: true, isAllowed: false, isIn: false, ...on };
const tap = async (name: string) => {
  await act(async () => fireEvent.click(screen.getByRole("button", { name })));
  // For the words to change.
  await act(() => vi.advanceTimersByTimeAsync(200));
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("VITE_TELEGRAM_BOT_DEEP_LINK", "https://t.me/testbot");
  on.onEnter.mockReset().mockResolvedValue(true);
  on.onCheck.mockReset().mockResolvedValue(true);
  on.onLeft.mockReset();
  mocks.requestWriteAccess.mockReset().mockResolvedValue("allowed");
  mocks.openTelegramLink.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("Door", () => {
  it("says hello, asks, and lets them in", async () => {
    const { rerender } = render(<Door {...props} />);
    expect(screen.getByText("I am Banana!")).toBeTruthy();
    await tap("Hi Banana!");
    expect(mocks.requestWriteAccess).not.toHaveBeenCalled();
    await tap("Allow");
    expect(on.onEnter).toHaveBeenCalledOnce();
    expect(screen.getByText("Robin")).toBeTruthy();
    expect(screen.queryByText(/You’re in/)).toBeNull();

    rerender(<Door {...props} isNew={false} isAllowed isIn />);
    expect(screen.getByText(/You’re in/)).toBeTruthy();
    expect(on.onLeft).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(on.onLeft).toHaveBeenCalledOnce();
  });

  it("can be tapped away once they are in", async () => {
    render(<Door {...props} isIn />);
    await act(async () => fireEvent.click(screen.getByText(/You’re in/)));
    expect(on.onLeft).toHaveBeenCalledOnce();
  });

  it("asks again, sadder, as long as they say no", async () => {
    mocks.requestWriteAccess.mockResolvedValue("cancelled");
    render(<Door {...props} isNew={false} />);
    await tap("Allow");
    expect(screen.getByText("Please let me interact with you?")).toBeTruthy();
    expect(screen.getByTestId("peeling-mask-off")).toBeTruthy();
    for (let i = 0; i < 2; i++) {
      await tap("Try again");
      expect(screen.getByText("Pretty, pretty please?")).toBeTruthy();
    }
    expect(mocks.requestWriteAccess).toHaveBeenCalledTimes(3);
    expect(on.onEnter).not.toHaveBeenCalled();
  });

  it("does not ask when the bot can message them already", async () => {
    render(<Door {...props} isAllowed />);
    await tap("Hi Banana!");
    expect(mocks.requestWriteAccess).not.toHaveBeenCalled();
    expect(on.onEnter).toHaveBeenCalledOnce();
  });

  it("goes by the chat when there is no popup, and looks for them", async () => {
    mocks.requestWriteAccess.mockRejectedValue(new Error("Not supported"));
    render(<Door {...props} isNew={false} />);
    await tap("Allow");
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(on.onCheck).not.toHaveBeenCalled();
    await tap("Open the chat");
    expect(mocks.openTelegramLink).toHaveBeenCalledWith(
      "https://t.me/testbot?start=register"
    );
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(on.onCheck).toHaveBeenCalled();
  });

  it("goes by the chat when the welcome does not arrive", async () => {
    on.onEnter.mockResolvedValue(false);
    render(<Door {...props} isNew={false} />);
    await tap("Allow");
    expect(screen.getByText("Say hi in the chat to get in")).toBeTruthy();
  });

  it("only tries the server again when that failed", async () => {
    on.onEnter.mockRejectedValueOnce(new Error("offline"));
    render(<Door {...props} isNew={false} />);
    await tap("Allow");
    expect(screen.getByText("That didn’t go through")).toBeTruthy();
    await tap("Try again");
    expect(on.onEnter).toHaveBeenCalledTimes(2);
    expect(mocks.requestWriteAccess).toHaveBeenCalledOnce();
  });
});
