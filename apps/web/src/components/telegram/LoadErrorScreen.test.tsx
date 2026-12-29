import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import LoadErrorScreen from "./LoadErrorScreen";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));

afterEach(cleanup);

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
