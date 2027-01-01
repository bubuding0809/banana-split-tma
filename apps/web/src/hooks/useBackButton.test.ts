import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
import { backButton } from "@/test/telegramSdk";
import { useBackButton } from "./useBackButton";

it("mounts the button for a page that opens before the layout did", () => {
  backButton.isMounted.mockReturnValueOnce(false);
  renderHook(() => useBackButton(() => {}));
  expect(backButton.mount).toHaveBeenCalledBefore(backButton.show);
});
