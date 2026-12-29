import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { trpcMock } from "@/test/trpcMock";
import AskForNumber from "../Chat/AskForNumber";
import PayNowRow from "./PayNowRow";

const contact = vi.hoisted(() => ({
  requestContactInfo: vi.fn(),
  isLoading: false,
  isSupported: true,
}));
const mocks = vi.hoisted(() => ({ save: vi.fn(), navigate: vi.fn() }));
vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));
vi.mock("@/hooks", () => ({ useRequestContact: () => contact }));
vi.mock("@/hooks/useSaveSettings", () => ({
  useSaveUser: () => ({ mutate: mocks.save }),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("@repo/wrapped/Banana", () => ({ default: () => null }));

beforeEach(() => {
  trpcMock.queries["user.getUser"] = {
    phoneNumber: null,
    phoneNumberRequested: false,
  };
  contact.isSupported = true;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  trpcMock.reset();
});
const tap = (name: string) =>
  act(async () => fireEvent.click(screen.getByRole("button", { name })));

describe("PayNowRow", () => {
  it("saves a shared number", async () => {
    contact.requestContactInfo.mockResolvedValue("+6580000000");
    render(<PayNowRow />);
    await tap("Get paid by PayNow");
    expect(mocks.save.mock.calls[0]![0]).toEqual({
      userId: 1,
      phoneNumber: "+6580000000",
      phoneNumberRequested: true,
    });
    expect(screen.getByText("Friends can scan to pay")).toBeTruthy();
  });

  it("stays when they do not share it", async () => {
    contact.requestContactInfo.mockResolvedValue(null);
    render(<PayNowRow />);
    await tap("Get paid by PayNow");
    expect(mocks.save).not.toHaveBeenCalled();
    expect(screen.getByText("Get paid by PayNow")).toBeTruthy();
  });

  it("closes for good", async () => {
    render(<PayNowRow />);
    await tap("Dismiss");
    expect(mocks.save.mock.calls[0]![0]).toEqual({
      userId: 1,
      phoneNumberRequested: true,
    });
    expect(screen.queryByText("Get paid by PayNow")).toBeNull();
  });

  it("comes back only when a friend asked", () => {
    trpcMock.queries["user.getUser"] = {
      phoneNumber: null,
      phoneNumberRequested: true,
    };
    const { rerender } = render(<PayNowRow />);
    expect(screen.queryByText("Get paid by PayNow")).toBeNull();
    rerender(<PayNowRow wasAsked />);
    expect(screen.getByText("Get paid by PayNow")).toBeTruthy();
  });

  it("is not there for people with a number", () => {
    trpcMock.queries["user.getUser"] = { phoneNumber: "+6580000000" };
    render(<PayNowRow wasAsked />);
    expect(screen.queryByText("Get paid by PayNow")).toBeNull();
  });

  it("leads to the settings when Telegram cannot share a number", async () => {
    contact.isSupported = false;
    render(<PayNowRow wasAsked />);
    await tap("Get paid by PayNow");
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/chat/$chatId/settings/account",
      params: { chatId: "1" },
    });
  });
});

describe("AskForNumber", () => {
  const show = () =>
    render(
      <SnackbarProvider>
        <AskForNumber userId={2} chatId={-1} firstName="Jamie" />
      </SnackbarProvider>
    );

  it("asks", async () => {
    trpcMock.queries["user.getNumberAsk"] = "can";
    // The answer that is saved for the button is not part of this mock.
    const ask = vi.fn(() => new Promise(() => {}));
    trpcMock.mutations["user.askForNumber"] = ask;
    show();
    await tap("Ask");
    expect(ask).toHaveBeenCalledWith({ userId: 2, chatId: -1 });
  });

  it("says that it did", () => {
    trpcMock.queries["user.getNumberAsk"] = "asked";
    show();
    expect(screen.getByText("Jamie will see it")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("is not there when they can't be asked", () => {
    trpcMock.queries["user.getNumberAsk"] = "no";
    show();
    expect(screen.queryByText("No PayNow yet")).toBeNull();
  });
});
