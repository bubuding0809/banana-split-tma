import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { mainButton, secondaryButton } from "@/test/telegramSdk";
import { trpcMock } from "@/test/trpcMock";
import RequestPhoneNumberPage from "../features/User/RequestPhoneNumberPage";
import LoadErrorScreen from "./LoadErrorScreen";

const contact = vi.hoisted(() => ({
  requestContactInfo: vi.fn(),
  isLoading: false,
  error: null as string | null,
  isSupported: true,
}));
vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));
vi.mock("@/hooks", () => ({ useRequestContact: () => contact }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  trpcMock.reset();
  mainButton.reset();
  secondaryButton.reset();
});

describe("LoadErrorScreen", () => {
  const show = (data?: object) => {
    const retry = vi.fn();
    render(
      <LoadErrorScreen error={{ data }} retrying={false} onRetry={retry} />
    );
    return retry;
  };

  it("offers a retry when the server never answered", () => {
    const retry = show();
    expect(screen.getByText("🌐 Connection hiccup")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("shows the reference to report", () => {
    show({ code: "INTERNAL_SERVER_ERROR", requestId: "req-1" });
    expect(screen.getByText("Reference: req-1")).toBeDefined();
  });

  it("does not offer a retry that cannot work", () => {
    show({ code: "UNAUTHORIZED", initDataExpired: true });
    expect(screen.getByText("⏳ Session expired")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("RequestPhoneNumberPage", () => {
  const show = () =>
    render(
      <SnackbarProvider>
        <RequestPhoneNumberPage />
      </SnackbarProvider>
    );
  beforeEach(() => {
    Object.assign(contact, { error: null, isSupported: true });
  });

  it("saves a shared number", async () => {
    const update = trpcMock.onMutation("user.updateUser");
    contact.requestContactInfo.mockResolvedValue("+6580000000");
    show();
    await act(async () => mainButton.tap());
    expect(update).toHaveBeenCalledWith({
      userId: 1,
      phoneNumber: "+6580000000",
      phoneNumberRequested: true,
    });
  });

  it("saves nothing when the user declines", async () => {
    const update = trpcMock.onMutation("user.updateUser");
    contact.requestContactInfo.mockResolvedValue(null);
    show();
    await act(async () => mainButton.tap());
    expect(update).not.toHaveBeenCalled();
  });

  it("skips", async () => {
    const update = trpcMock.onMutation("user.updateUser");
    show();
    await act(async () => secondaryButton.tap());
    expect(update).toHaveBeenCalledWith({
      userId: 1,
      phoneNumber: undefined,
      phoneNumberRequested: true,
    });
  });

  it("only continues when Telegram cannot share a number", () => {
    contact.isSupported = false;
    show();
    expect(mainButton.params.text).toBe("Continue");
    expect(secondaryButton.params.isVisible).toBe(false);
  });

  it("says when saving fails", async () => {
    trpcMock.mutations["user.updateUser"] = () => {
      throw new Error("offline");
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    show();
    await act(async () => secondaryButton.tap());
    expect(await screen.findByText("Could not save that")).toBeDefined();
  });
});
